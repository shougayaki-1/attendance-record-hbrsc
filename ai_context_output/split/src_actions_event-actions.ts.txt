"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { calculateGraduationYear } from "@/lib/grade-logic";
import { eventSchema } from "@/lib/schemas";
import { sendNotificationToTeam } from "@/lib/push-notification";
import { format, isBefore } from "date-fns";
import { ja } from "date-fns/locale";
import { z } from "zod";
import { requireManagerRole } from "@/lib/auth-check";

export type ActionResponse = {
    success?: boolean;
    error?: string;
    fieldErrors?: Record<string, string[]>;
    id?: string;
    count?: number;
};

function formatJst(isoString: string, formatStr: string) {
    const date = new Date(isoString);
    const jstDate = new Date(date.getTime() + 9 * 60 * 60 * 1000);
    return format(jstDate, formatStr, { locale: ja });
}

export async function createEvent(formData: FormData): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const teamId = formData.get("teamId") as string;

    if (!(await requireManagerRole(supabase, teamId, user.id))) return { error: "権限がありません" };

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
        targetGroupIds: formData.getAll("targetGroupIds"),
    };

    const gradeOffsets = formData.getAll("gradeOffsets").map(v => parseInt(v as string));
    let targetGradYears: number[] | undefined = undefined;
    if (gradeOffsets.length > 0) {
        targetGradYears = gradeOffsets.map(offset => calculateGraduationYear(offset, fMonth, fDay));
    }

    // お知らせ・イベントフォームの学年選択 (targetGradYears) も同様に変換
    const formGradOffsets = formData.getAll("targetGradYears").map(v => parseInt(v as string));
    if (formGradOffsets.length > 0) {
        // 重複する可能性があるのでマージまたは優先順位を考慮
        // ここではCreateEventFormの実装に合わせて、targetGradYearsを使用
        targetGradYears = formGradOffsets.map(offset => calculateGraduationYear(offset, fMonth, fDay));
    }

    const validatedFields = eventSchema.safeParse({
        ...rawData,
        targetGradYears,
        targetGroupIds: rawData.targetGroupIds
    });

    if (!validatedFields.success) {
        return {
            error: "入力内容に誤りがあります。",
            fieldErrors: validatedFields.error.flatten().fieldErrors as Record<string, string[]>
        };
    }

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
        target_group_ids: validatedFields.data.targetGroupIds || null,
    }).select().single();

    if (error) return { error: "作成に失敗しました: " + error.message };

    if (!validatedFields.data.scheduledAt || new Date(validatedFields.data.scheduledAt) <= new Date()) {
        const dateStr = formatJst(validatedFields.data.startAt, "M/d(E) HH:mm");
        await sendNotificationToTeam(teamId, {
            title: `【${team?.name}】新しい予定`,
            body: `${dateStr} ${validatedFields.data.title}`,
            url: `/events/${insertedEvent.id}`,
            targetGradYears: insertedEvent.target_grad_years,
            targetGroupIds: insertedEvent.target_group_ids,
        });
    }

    revalidatePath(`/teams/${teamId}`);
    revalidatePath(`/events`);
    revalidatePath(`/`);
    return { success: true, id: insertedEvent.id };
}

export async function createRecurringEvents(formData: FormData): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const teamId = formData.get("teamId") as string;

    if (!(await requireManagerRole(supabase, teamId, user.id))) return { error: "権限がありません" };

    const baseValidation = z.object({
        title: z.string().min(1, "タイトルを入力してください").max(100, "タイトルは100文字以内で入力してください"),
        eventType: z.string().max(20, "属性は20文字以内で入力してください"),
        location: z.string().max(100, "場所は100文字以内で入力してください").optional().nullable(),
    });

    const title = formData.get("title") as string;
    const eventType = formData.get("eventType") as string;
    const location = formData.get("location") as string;

    const valResult = baseValidation.safeParse({ title, eventType, location });
    if (!valResult.success) return { error: "入力エラーがあります", fieldErrors: valResult.error.flatten().fieldErrors };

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

    // 学年指定 (gradeOffsets または targetGradYears)
    let gradeOffsets = formData.getAll("gradeOffsets").map(v => parseInt(v as string));
    if (gradeOffsets.length === 0) {
        gradeOffsets = formData.getAll("targetGradYears").map(v => parseInt(v as string));
    }

    const targetGradYears = gradeOffsets.length > 0
        ? gradeOffsets.map(offset => calculateGraduationYear(offset, fMonth, fDay))
        : null;

    const targetGroupIds = formData.getAll("targetGroupIds") as string[] || null;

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
                target_group_ids: targetGroupIds && targetGroupIds.length > 0 ? targetGroupIds : null,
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
        url: `/events`,
        targetGradYears: targetGradYears,
        targetGroupIds: targetGroupIds && targetGroupIds.length > 0 ? targetGroupIds : null
    });

    revalidatePath(`/teams/${teamId}`);
    revalidatePath(`/events`);
    revalidatePath(`/`);
    return { success: true, count: eventsToInsert.length };
}

export async function updateEvent(formData: FormData): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const eventId = formData.get("id") as string;
    const { data: currentEvent, error: fetchError } = await supabase.from("events").select("*, teams(name, id)").eq("id", eventId).single();
    if (fetchError || !currentEvent) return { error: "イベントが見つかりません" };

    if (!(await requireManagerRole(supabase, currentEvent.team_id, user.id))) return { error: "権限がありません" };

    const { data: team } = await supabase.from("teams").select("fiscal_year_start_month, fiscal_year_start_day").eq("id", currentEvent.team_id).single();
    const fMonth = team?.fiscal_year_start_month || 4;
    const fDay = team?.fiscal_year_start_day || 1;

    const rawData = {
        teamId: currentEvent.team_id,
        title: formData.get("title"),
        eventType: formData.get("eventType"),
        location: formData.get("location"),
        locationUrl: formData.get("locationUrl"),
        description: formData.get("description"),
        startAt: formData.get("startAt"),
        endAt: formData.get("endAt"),
        scheduledAt: formData.get("scheduledAt"),
        targetGroupIds: formData.getAll("targetGroupIds"),
    };

    const gradeOffsets = formData.getAll("gradeOffsets").map(v => parseInt(v as string));
    let targetGradYears: number[] | undefined = undefined;
    if (gradeOffsets.length > 0) {
        targetGradYears = gradeOffsets.map(offset => calculateGraduationYear(offset, fMonth, fDay));
    } else {
        // 更新時は空配列が「全員」を意味する場合と「変更なし」を意味する場合があるが、
        // ここではフォームから送信された場合はそれを優先する
        targetGradYears = undefined;
    }

    const validatedFields = eventSchema.safeParse({
        ...rawData,
        targetGradYears,
        targetGroupIds: rawData.targetGroupIds
    });

    if (!validatedFields.success) {
        return {
            error: "入力内容に誤りがあります",
            fieldErrors: validatedFields.error.flatten().fieldErrors as Record<string, string[]>
        };
    }

    const updates = {
        title: validatedFields.data.title,
        event_type: validatedFields.data.eventType,
        location: validatedFields.data.location || null,
        location_url: validatedFields.data.locationUrl || null,
        description: validatedFields.data.description || null,
        start_at: validatedFields.data.startAt,
        end_at: validatedFields.data.endAt || null,
        scheduled_at: validatedFields.data.scheduledAt || null,
        target_grad_years: targetGradYears === undefined ? null : targetGradYears,
        target_group_ids: validatedFields.data.targetGroupIds || null,
    };

    const { error } = await supabase.from("events").update(updates).eq("id", eventId);
    if (error) return { error: "更新に失敗しました" };

    const isTitleChanged = currentEvent.title !== updates.title;
    const isTimeChanged = currentEvent.start_at !== updates.start_at;
    const isLocationChanged = currentEvent.location !== updates.location;

    if ((!updates.scheduled_at || new Date(updates.scheduled_at) <= new Date()) && (isTitleChanged || isTimeChanged || isLocationChanged)) {
        const dateStr = formatJst(updates.start_at, "M/d(E) HH:mm");

        const teamName = Array.isArray(currentEvent.teams)
            ? currentEvent.teams[0]?.name
            : currentEvent.teams?.name;

        await sendNotificationToTeam(currentEvent.team_id, {
            title: `【${teamName}】予定の変更`,
            body: `${dateStr} ${updates.title} に変更されました`,
            url: `/events/${eventId}`,
            targetGradYears: updates.target_grad_years,
            targetGroupIds: updates.target_group_ids
        });
    }

    revalidatePath(`/events/${eventId}`);
    revalidatePath("/events");
    return { success: true };
}

export async function deleteEvent(eventId: string): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const { data: event } = await supabase.from("events").select("team_id").eq("id", eventId).single();
    if (!event) return { error: "イベントが見つかりません" };

    if (!(await requireManagerRole(supabase, event.team_id, user.id))) return { error: "権限がありません" };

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

export async function sendAttendanceReminder(eventId: string): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const { data: event } = await supabase.from("events").select("*, teams(name)").eq("id", eventId).single();
    if (!event) return { error: "イベントが見つかりません" };

    if (!(await requireManagerRole(supabase, event.team_id, user.id))) return { error: "権限がありません" };

    // メンバー取得時にグループ情報も含める
    const { data: members } = await supabase.from("members")
        .select("id, family_id, graduation_year, status, group_members(group_id)")
        .eq("team_id", event.team_id);

    const { data: attendances } = await supabase.from("attendances").select("member_id").eq("event_id", eventId);

    const answeredIds = new Set(attendances?.map(a => a.member_id));

    const targetFamilyIds = Array.from(new Set(
        members?.filter((m: any) => {
            if (answeredIds.has(m.id)) return false;
            if (m.status === 'archived') return false;

            // ターゲット絞り込みロジック
            let isTarget = true;
            if ((event.target_grad_years && event.target_grad_years.length > 0) || (event.target_group_ids && event.target_group_ids.length > 0)) {
                isTarget = false;

                // 学年チェック
                if (event.target_grad_years && event.target_grad_years.length > 0) {
                    if (m.graduation_year && event.target_grad_years.includes(m.graduation_year)) {
                        isTarget = true;
                    }
                }

                // グループチェック
                if (!isTarget && event.target_group_ids && event.target_group_ids.length > 0 && m.group_members) {
                    const myGroups = m.group_members.map((gm: any) => gm.group_id);
                    if (myGroups.some((gid: string) => event.target_group_ids!.includes(gid))) {
                        isTarget = true;
                    }
                }
            }

            return isTarget;
        }).map((m: any) => m.family_id).filter(Boolean)
    )) as string[];

    if (targetFamilyIds.length === 0) return { success: true };

    const { data: targetUsers } = await supabase.from("family_users").select("user_id").in("family_id", targetFamilyIds);
    const userIds = targetUsers?.map(u => u.user_id) || [];
    const { data: subs } = await supabase.from("push_subscriptions").select("*").in("user_id", userIds);

    if (!subs || subs.length === 0) return { error: "通知を許可している未回答者がいません" };

    const webpush = (await import('web-push')).default;
    webpush.setVapidDetails('mailto:example@yourdomain.com', process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);

    const dateStr = formatJst(event.start_at, "M/d(E)");

    const teamName = Array.isArray(event.teams)
        ? event.teams[0]?.name
        : (event.teams as any)?.name;

    const payload = {
        title: `【回答のお願い】${teamName}`,
        body: `${dateStr} の出欠回答がまだです。`,
        url: `/events/${eventId}`
    };

    await Promise.all(subs.map(s => webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth_key } }, JSON.stringify(payload)).catch(() => null)));
    return { success: true };
}