"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { calculateGraduationYear } from "@/lib/grade-logic";
import { eventSchema } from "@/lib/schemas";
import { sendNotificationToTeam } from "@/lib/push-notification";
import { format, addDays, isBefore, setHours, setMinutes } from "date-fns";
import { ja } from "date-fns/locale";
import { z } from "zod";

// ヘルパー: UTCの日時文字列をJSTのDateオブジェクトとしてフォーマット用に変換
function formatJst(isoString: string, formatStr: string) {
    const date = new Date(isoString);
    // サーバー時刻(UTC)に9時間を足して、見た目上の時間をJSTに合わせる
    const jstDate = new Date(date.getTime() + 9 * 60 * 60 * 1000);
    return format(jstDate, formatStr, { locale: ja });
}

// ヘルパー: 管理権限チェック (Owner, Admin, Manager)
async function checkManagerRole(supabase: any, teamId: string, userId: string) {
    const { data: team } = await supabase.from("teams").select("owner_id").eq("id", teamId).single();
    if (team?.owner_id === userId) return true;

    const { data: admin } = await supabase.from("team_admins")
        .select("role")
        .eq("team_id", teamId)
        .eq("user_id", userId)
        .single();

    return admin && ['admin', 'manager'].includes(admin.role);
}

// --- 単発イベント作成 ---
export async function createEvent(formData: FormData): Promise<{ success?: boolean; error?: string; id?: string }> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const teamId = formData.get("teamId") as string;

    // 権限チェック
    if (!(await checkManagerRole(supabase, teamId, user.id))) return { error: "権限がありません" };

    const { data: team } = await supabase.from("teams").select("*").eq("id", teamId).single();
    const fMonth = team?.fiscal_year_start_month || 4;
    const fDay = team?.fiscal_year_start_day || 1;

    const rawData = {
        teamId: teamId,
        title: formData.get("title"),
        eventType: formData.get("eventType"),
        location: formData.get("location"),
        locationUrl: formData.get("locationUrl"),
        description: formData.get("description"),
        startAt: formData.get("startAt"),
        endAt: formData.get("endAt"),
        scheduledAt: formData.get("scheduledAt"),
    };

    const gradeOffsets = formData.getAll("gradeOffsets").map(v => parseInt(v as string));
    let targetGradYears: number[] | undefined = undefined;
    if (gradeOffsets.length > 0) {
        targetGradYears = gradeOffsets.map(offset => calculateGraduationYear(offset, fMonth, fDay));
    }

    const validatedFields = eventSchema.safeParse({ ...rawData, targetGradYears });
    if (!validatedFields.success) return { error: validatedFields.error.issues[0].message };

    const { data: insertedEvent, error } = await supabase.from("events").insert({
        team_id: validatedFields.data.teamId,
        title: validatedFields.data.title,
        event_type: validatedFields.data.eventType,
        start_at: validatedFields.data.startAt,
        end_at: validatedFields.data.endAt || null,
        location: validatedFields.data.location || null,
        location_url: validatedFields.data.locationUrl || null,
        description: validatedFields.data.description || null,
        scheduled_at: validatedFields.data.scheduledAt || null,
        target_grad_years: validatedFields.data.targetGradYears || null,
    }).select().single();

    if (error) return { error: "作成に失敗しました" };

    // 予約投稿でなければプッシュ通知を送信
    if (!validatedFields.data.scheduledAt || new Date(validatedFields.data.scheduledAt) <= new Date()) {
        const dateStr = formatJst(validatedFields.data.startAt, "M/d(E) HH:mm");
        await sendNotificationToTeam(teamId, {
            title: `【${team?.name}】新しい予定`,
            body: `${dateStr} ${validatedFields.data.title}`,
            url: `/events/${insertedEvent.id}`
        });
    }

    revalidatePath(`/teams/${teamId}`);
    revalidatePath(`/events`);
    revalidatePath(`/`);
    return { success: true, id: insertedEvent.id };
}

// --- 繰り返しイベントの一括作成 ---
export async function createRecurringEvents(formData: FormData): Promise<{ success?: boolean; error?: string; count?: number }> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const teamId = formData.get("teamId") as string;

    // 権限チェック
    if (!(await checkManagerRole(supabase, teamId, user.id))) return { error: "権限がありません" };

    // バリデーション (簡易)
    const baseValidation = z.object({
        title: z.string().min(1, "タイトルを入力してください").max(100, "タイトルは100文字以内で入力してください"),
        eventType: z.string().max(20, "属性は20文字以内で入力してください"),
        location: z.string().max(100, "場所は100文字以内で入力してください").optional().nullable(),
    });

    const title = formData.get("title") as string;
    const eventType = formData.get("eventType") as string;
    const location = formData.get("location") as string;

    const valResult = baseValidation.safeParse({ title, eventType, location });
    if (!valResult.success) return { error: valResult.error.issues[0].message };

    const { data: team } = await supabase.from("teams").select("*").eq("id", teamId).single();
    const fMonth = team?.fiscal_year_start_month || 4;
    const fDay = team?.fiscal_year_start_day || 1;

    const locationUrl = formData.get("locationUrl") as string;
    const description = formData.get("description") as string;

    const anchorDateStr = formData.get("anchorDate") as string;
    const anchorEndDateStr = formData.get("anchorEndDate") as string;

    if (!anchorDateStr) return { error: "日時情報が不正です" };

    const startDate = new Date(formData.get("repeatStartDate") as string);
    const endDate = new Date(formData.get("repeatEndDate") as string);
    const selectedDays = formData.getAll("repeatDays").map(Number);

    if (selectedDays.length === 0) return { error: "曜日を1つ以上選択してください" };
    if (isBefore(endDate, startDate)) return { error: "終了日は開始日以降にしてください" };

    const gradeOffsets = formData.getAll("gradeOffsets").map(v => parseInt(v as string));
    const targetGradYears = gradeOffsets.length > 0
        ? gradeOffsets.map(offset => calculateGraduationYear(offset, fMonth, fDay))
        : null;

    const eventsToInsert = [];

    const anchorDate = new Date(anchorDateStr);
    const anchorUTCHours = anchorDate.getUTCHours();
    const anchorUTCMinutes = anchorDate.getUTCMinutes();

    let duration = 0;
    if (anchorEndDateStr) {
        duration = new Date(anchorEndDateStr).getTime() - anchorDate.getTime();
    }

    let currentDate = startDate;
    let loopCount = 0;

    while (currentDate <= endDate && eventsToInsert.length < 60 && loopCount < 365) {
        if (selectedDays.includes(currentDate.getUTCDay())) {

            const newStart = new Date(Date.UTC(
                currentDate.getUTCFullYear(),
                currentDate.getUTCMonth(),
                currentDate.getUTCDate(),
                anchorUTCHours,
                anchorUTCMinutes
            ));

            let newEnd = null;
            if (anchorEndDateStr) {
                newEnd = new Date(newStart.getTime() + duration);
            }

            eventsToInsert.push({
                team_id: teamId,
                title,
                event_type: eventType,
                location: location || null,
                location_url: locationUrl || null,
                description: description || null,
                start_at: newStart.toISOString(),
                end_at: newEnd ? newEnd.toISOString() : null,
                target_grad_years: targetGradYears,
            });
        }
        currentDate.setUTCDate(currentDate.getUTCDate() + 1);
        loopCount++;
    }

    if (eventsToInsert.length === 0) return { error: "指定された期間と曜日に該当する日がありません" };

    const { error } = await supabase.from("events").insert(eventsToInsert);
    if (error) return { error: "一括作成中にエラーが発生しました" };

    await sendNotificationToTeam(teamId, {
        title: `【${team?.name}】予定の一括追加`,
        body: `${eventsToInsert.length}件の予定（${title}）が追加されました`,
        url: `/events`
    });

    revalidatePath(`/teams/${teamId}`);
    revalidatePath(`/events`);
    revalidatePath(`/`);
    return { success: true, count: eventsToInsert.length };
}

// --- 更新・削除・他 ---
export async function updateEvent(formData: FormData): Promise<{ success?: boolean; error?: string }> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const eventId = formData.get("id") as string;

    const { data: currentEvent, error: fetchError } = await supabase.from("events").select("*, teams(name, id)").eq("id", eventId).single();
    if (fetchError || !currentEvent) return { error: "イベントが見つかりません" };

    // 権限チェック
    if (!(await checkManagerRole(supabase, currentEvent.team_id, user.id))) return { error: "権限がありません" };

    const updates = {
        title: formData.get("title") as string,
        event_type: formData.get("eventType") as string,
        location: formData.get("location") as string,
        location_url: formData.get("locationUrl") as string,
        description: formData.get("description") as string,
        start_at: formData.get("startAt") as string,
        end_at: (formData.get("endAt") as string) || null,
        scheduled_at: (formData.get("scheduledAt") as string) || null,
        target_grad_years: null as number[] | null,
    };

    const gradeOffsets = formData.getAll("gradeOffsets").map(v => parseInt(v as string));
    if (gradeOffsets.length > 0) {
        const { data: team } = await supabase.from("teams").select("fiscal_year_start_month, fiscal_year_start_day").eq("id", currentEvent.team_id).single();
        updates.target_grad_years = gradeOffsets.map(offset => calculateGraduationYear(offset, team?.fiscal_year_start_month || 4, team?.fiscal_year_start_day || 1));
    }

    const { error } = await supabase.from("events").update(updates).eq("id", eventId);
    if (error) return { error: "更新に失敗しました" };

    // ★修正: タイトル、日時、場所のいずれかが変更された場合に通知
    const isTitleChanged = currentEvent.title !== updates.title;
    const isTimeChanged = currentEvent.start_at !== updates.start_at;
    const isLocationChanged = currentEvent.location !== updates.location;

    if ((!updates.scheduled_at || new Date(updates.scheduled_at) <= new Date()) && (isTitleChanged || isTimeChanged || isLocationChanged)) {
        const dateStr = formatJst(updates.start_at, "M/d(E) HH:mm");
        await sendNotificationToTeam(currentEvent.team_id, {
            title: `【${(currentEvent.teams as any).name}】予定の変更`,
            body: `${dateStr} ${updates.title} に変更されました`,
            url: `/events/${eventId}`
        });
    }

    revalidatePath(`/events/${eventId}`);
    revalidatePath("/events");
    return { success: true };
}

export async function deleteEvent(eventId: string): Promise<{ success?: boolean; error?: string }> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const { data: event } = await supabase.from("events").select("team_id").eq("id", eventId).single();
    if (!event) return { error: "イベントが見つかりません" };

    // 権限チェック
    if (!(await checkManagerRole(supabase, event.team_id, user.id))) return { error: "権限がありません" };

    // 関連データ削除 (FK制約回避)
    await supabase.from("attendances").delete().eq("event_id", eventId);

    const { error } = await supabase.from("events").delete().eq("id", eventId);
    if (error) return { error: "削除に失敗しました" };

    revalidatePath("/events");
    revalidatePath("/");
    return { success: true };
}

export async function toggleVerification(attendanceId: string, currentStatus: boolean) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from("attendances").update({ is_verified: !currentStatus }).eq("id", attendanceId);
    revalidatePath("/events/[id]", "page");
}

export async function sendAttendanceReminder(eventId: string): Promise<{ success?: boolean; error?: string }> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const { data: event } = await supabase.from("events").select("*, teams(name)").eq("id", eventId).single();
    if (!event) return { error: "イベントが見つかりません" };

    // 権限チェック
    if (!(await checkManagerRole(supabase, event.team_id, user.id))) return { error: "権限がありません" };

    const { data: members } = await supabase.from("members").select("id, family_id, graduation_year, status").eq("team_id", event.team_id);
    const { data: attendances } = await supabase.from("attendances").select("member_id").eq("event_id", eventId);

    const answeredIds = new Set(attendances?.map(a => a.member_id));

    // 対象者フィルタリング (アーカイブ除外 & 学年指定考慮)
    const targetFamilyIds = Array.from(new Set(
        members?.filter(m => {
            if (answeredIds.has(m.id)) return false;
            if (m.status === 'archived') return false;

            if (event.target_grad_years && event.target_grad_years.length > 0) {
                if (!m.graduation_year) return false;
                if (!event.target_grad_years.includes(m.graduation_year)) return false;
            }
            return true;
        })
            .map(m => m.family_id)
            .filter(Boolean)
    )) as string[];

    if (targetFamilyIds.length === 0) return { success: true };

    const { data: targetUsers } = await supabase.from("family_users").select("user_id").in("family_id", targetFamilyIds);
    const userIds = targetUsers?.map(u => u.user_id) || [];
    const { data: subs } = await supabase.from("push_subscriptions").select("*").in("user_id", userIds);

    if (!subs || subs.length === 0) return { error: "通知を許可している未回答者がいません" };

    const webpush = (await import('web-push')).default;
    webpush.setVapidDetails('mailto:example@yourdomain.com', process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);

    const dateStr = formatJst(event.start_at, "M/d(E)");
    const payload = {
        title: `【回答のお願い】${event.teams.name}`,
        body: `${dateStr} の出欠回答がまだです。`,
        url: `/events/${eventId}`
    };

    await Promise.all(subs.map(s => webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth_key } }, JSON.stringify(payload)).catch(() => null)));
    return { success: true };
}