"use server";

import { createClient } from "@/utils/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { calculateGraduationYear } from "@/lib/grade-logic";
import { format } from "date-fns";
import { ja } from "date-fns/locale";
import { z } from "zod";
import { requireManagerRole } from "@/lib/auth-check";
import { isGasEmailEnabled } from "@/lib/mail-utils"; // 未使用のgetTargetEmailsを削除
import { sendToGas, MailMessage } from "@/actions/gas-actions";
import { Database, Json } from "@/types/supabase"; // Json型を追加インポート
import { AttachmentFile } from "@/types/app";
import { safeParseTeam } from "@/lib/type-guards";
import { env } from "@/env";
import crypto from "crypto";
import { ApiError } from "@/server/api-errors";
import { createEventForUser, deleteEventForUser, updateEventForUser } from "@/server/event-service";

export type ActionResponse = {
    success?: boolean;
    error?: string;
    fieldErrors?: Record<string, string[]>;
    id?: string;
    count?: number;
};

function createAdminClient() {
    return createSupabaseClient<Database>(
        env.NEXT_PUBLIC_SUPABASE_URL,
        env.SUPABASE_SERVICE_ROLE_KEY,
        {
            auth: {
                autoRefreshToken: false,
                persistSession: false
            }
        }
    );
}

function parseCoord(value: FormDataEntryValue | null): number | null {
    if (value === null || value === "") return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
}

function formatJst(isoString: string, formatStr: string) {
    const date = new Date(isoString);
    const jstDate = new Date(date.getTime() + 9 * 60 * 60 * 1000);
    return format(jstDate, formatStr, { locale: ja });
}

export async function createEvent(formData: FormData): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const teamId = String(formData.get("teamId"));
    const { data: teamRaw } = await supabase.from("teams").select("*").eq("id", teamId).single();
    const team = safeParseTeam(teamRaw);
    if (!team) return { error: "チーム情報の取得に失敗しました" };

    const gradeOffsets = formData.getAll("gradeOffsets").map(Number);
    const targetGradYears = gradeOffsets.length
        ? gradeOffsets.map(offset => calculateGraduationYear(
            offset,
            team.fiscal_year_start_month || 4,
            team.fiscal_year_start_day || 1
        ))
        : undefined;

    try {
        const result = await createEventForUser(user.id, {
            teamId,
            title: formData.get("title"),
            eventType: formData.get("eventType"),
            location: formData.get("location"),
            locationUrl: formData.get("locationUrl"),
            locationAddress: formData.get("locationAddress"),
            locationLatitude: parseCoord(formData.get("locationLatitude")),
            locationLongitude: parseCoord(formData.get("locationLongitude")),
            description: formData.get("description"),
            startAt: formData.get("startAt"),
            endAt: formData.get("endAt"),
            scheduledAt: formData.get("scheduledAt"),
            targetGradYears,
            targetGroupIds: formData.getAll("targetGroupIds"),
            responseDeadline: formData.get("responseDeadline"),
            allowLateAnswer: formData.get("allowLateAnswer") === "true",
            attachments: formData.get("attachments"),
        });
        revalidatePath(`/teams/${teamId}`);
        revalidatePath("/events");
        revalidatePath("/");
        return { success: true, id: result.id };
    } catch (error) {
        if (error instanceof ApiError) return { error: error.message, fieldErrors: error.fieldErrors };
        return { error: "イベントの作成に失敗しました" };
    }
}

export async function createRecurringEvents(formData: FormData): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const teamId = formData.get("teamId") as string;
    if (!(await requireManagerRole(supabase, teamId, user.id))) return { error: "権限がありません" };

    const baseValidation = z.object({
        title: z.string().min(1).max(100),
        eventType: z.string().max(20),
        location: z.string().max(100).optional().nullable(),
    });

    const title = formData.get("title") as string;
    const eventType = formData.get("eventType") as string;
    const location = formData.get("location") as string;

    const valResult = baseValidation.safeParse({ title, eventType, location });
    if (!valResult.success) return { error: "入力エラーがあります", fieldErrors: valResult.error.flatten().fieldErrors };

    const { data: teamRaw } = await supabase.from("teams").select("*").eq("id", teamId).single();
    const team = safeParseTeam(teamRaw);
    if (!team) return { error: "チーム情報の取得に失敗しました" };

    const fMonth = team.fiscal_year_start_month || 4;
    const fDay = team.fiscal_year_start_day || 1;

    const locationUrl = formData.get("locationUrl") as string;
    const locationAddress = formData.get("locationAddress") as string;
    const locationLatitude = parseCoord(formData.get("locationLatitude"));
    const locationLongitude = parseCoord(formData.get("locationLongitude"));
    const description = formData.get("description") as string;
    const anchorDateStr = formData.get("anchorDate") as string;
    const anchorEndDateStr = formData.get("anchorEndDate") as string;

    const responseDeadlineStr = formData.get("responseDeadline") as string;
    const allowLateAnswer = formData.get("allowLateAnswer") === "true";
    const attachmentsStr = formData.get("attachments") as string;
    let attachmentsJson: AttachmentFile[] = [];
    if (attachmentsStr) {
        try { attachmentsJson = JSON.parse(attachmentsStr); } catch { /* ignore */ }
    }

    if (!anchorDateStr) return { error: "日時情報が不正です" };

    const startDate = new Date(formData.get("repeatStartDate") as string);
    const endDate = new Date(formData.get("repeatEndDate") as string);
    const selectedDays = formData.getAll("repeatDays").map(Number);

    if (selectedDays.length === 0) return { error: "曜日を1つ以上選択してください" };
    if (new Date(endDate) < new Date(startDate)) return { error: "終了日は開始日以降にしてください" };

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

    let deadlineOffset = 0;
    let hasDeadline = false;
    if (responseDeadlineStr) {
        hasDeadline = true;
        deadlineOffset = new Date(responseDeadlineStr).getTime() - anchorDate.getTime();
    }

    const currentDate = startDate;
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

            let newDeadline = null;
            if (hasDeadline) {
                newDeadline = new Date(newStart.getTime() + deadlineOffset);
            }

            eventsToInsert.push({
                team_id: teamId,
                title,
                event_type: eventType,
                location: location || null,
                location_url: locationUrl || null,
                location_address: locationAddress || null,
                location_latitude: locationLatitude,
                location_longitude: locationLongitude,
                description: description || null,
                start_at: newStart.toISOString(),
                end_at: newEnd ? newEnd.toISOString() : null,
                target_grad_years: targetGradYears,
                target_group_ids: targetGroupIds && targetGroupIds.length > 0 ? targetGroupIds : null,
                response_deadline: newDeadline ? newDeadline.toISOString() : null,
                allow_late_answer: allowLateAnswer,
                // ★修正: any排除
                attachments: attachmentsJson as unknown as Json[]
            });
        }
        currentDate.setUTCDate(currentDate.getUTCDate() + 1);
        loopCount++;
    }

    if (eventsToInsert.length === 0) return { error: "指定された期間と曜日に該当する日がありません" };

    const { error } = await supabase.from("events").insert(eventsToInsert);
    if (error) return { error: "一括作成中にエラーが発生しました" };

    revalidatePath(`/teams/${teamId}`);
    revalidatePath(`/events`);
    revalidatePath(`/`);
    return { success: true, count: eventsToInsert.length };
}

export async function updateEvent(formData: FormData): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const eventId = String(formData.get("id"));
    const { data: current } = await supabase.from("events").select("team_id, teams(*)").eq("id", eventId).single();
    if (!current) return { error: "イベントが見つかりません" };
    const teamRaw = Array.isArray(current.teams) ? current.teams[0] : current.teams;
    const team = safeParseTeam(teamRaw);
    const gradeOffsets = formData.getAll("gradeOffsets").map(Number);
    const targetGradYears = gradeOffsets.length
        ? gradeOffsets.map(offset => calculateGraduationYear(
            offset,
            team?.fiscal_year_start_month || 4,
            team?.fiscal_year_start_day || 1
        ))
        : undefined;

    try {
        await updateEventForUser(user.id, eventId, {
            title: formData.get("title"),
            eventType: formData.get("eventType"),
            location: formData.get("location"),
            locationUrl: formData.get("locationUrl"),
            locationAddress: formData.get("locationAddress"),
            locationLatitude: parseCoord(formData.get("locationLatitude")),
            locationLongitude: parseCoord(formData.get("locationLongitude")),
            description: formData.get("description"),
            startAt: formData.get("startAt"),
            endAt: formData.get("endAt"),
            scheduledAt: formData.get("scheduledAt"),
            targetGradYears,
            targetGroupIds: formData.getAll("targetGroupIds"),
            responseDeadline: formData.get("responseDeadline"),
            allowLateAnswer: formData.get("allowLateAnswer") === "true",
            attachments: formData.get("attachments"),
        });
        revalidatePath(`/events/${eventId}`);
        revalidatePath("/events");
        return { success: true };
    } catch (error) {
        if (error instanceof ApiError) return { error: error.message, fieldErrors: error.fieldErrors };
        return { error: "イベントの更新に失敗しました" };
    }
}

export async function deleteEvent(eventId: string): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };
    try {
        await deleteEventForUser(user.id, eventId);
        revalidatePath("/events");
        revalidatePath("/");
        return { success: true };
    } catch (error) {
        if (error instanceof ApiError) return { error: error.message };
        return { error: "イベントの削除に失敗しました" };
    }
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

    const { data: eventRaw } = await supabase.from("events").select("*, teams(*)").eq("id", eventId).single();
    if (!eventRaw) return { error: "イベントが見つかりません" };

    if (!(await requireManagerRole(supabase, eventRaw.team_id, user.id))) return { error: "権限がありません" };

    const teamRaw = Array.isArray(eventRaw.teams) ? eventRaw.teams[0] : eventRaw.teams;
    const team = safeParseTeam(teamRaw);

    const { data: membersRaw } = await supabase.from("members")
        .select("id, family_id, graduation_year, status, group_members(group_id), email, name")
        .eq("team_id", eventRaw.team_id);

    const { data: attendances } = await supabase.from("attendances").select("member_id, status").eq("event_id", eventId);
    const answeredIds = new Set(attendances?.filter(a => a.status !== 'undecided').map(a => a.member_id));

    // 未回答メンバーを特定
    const targetMembers = membersRaw?.filter((m) => {
        if (answeredIds.has(m.id)) return false; 
        if (m.status === 'archived') return false; 

        let isTarget = true;
        const targetGradYears = eventRaw.target_grad_years;
        const targetGroupIds = eventRaw.target_group_ids;

        if ((targetGradYears && targetGradYears.length > 0) || (targetGroupIds && targetGroupIds.length > 0)) {
            isTarget = false;
            
            // 学年チェック
            if (targetGradYears && targetGradYears.length > 0 && m.graduation_year !== null) {
                if (targetGradYears.includes(m.graduation_year)) isTarget = true;
            }
            
            // グループチェック
            if (!isTarget && targetGroupIds && targetGroupIds.length > 0 && m.group_members) {
                 const groupMembers = m.group_members as { group_id: string }[];
                 if (groupMembers.some(gm => targetGroupIds.includes(gm.group_id))) {
                     isTarget = true;
                 }
            }
        }
        return isTarget;
    }) || [];

    if (targetMembers.length === 0) return { error: "未回答のメンバーがいません" };

    // Push通知用のアカウント特定
    const targetFamilyIds = Array.from(new Set(targetMembers.map(m => m.family_id).filter((id): id is string => id !== null)));
    const { data: targetUsers } = await supabase.from("family_users").select("user_id").in("family_id", targetFamilyIds);
    const userIds = targetUsers?.map(u => u.user_id) || [];
    const { data: subs } = await supabase.from("push_subscriptions").select("*").in("user_id", userIds);

    let pushCount = 0;
    let mailCount = 0;

    // 1. Push通知の送信
    if (subs && subs.length > 0) {
        try {
            const webpush = (await import('web-push')).default;
            webpush.setVapidDetails('mailto:app.admin@hbrsc.org', env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);

            const dateStr = formatJst(eventRaw.start_at, "M/d(E)");
            const teamName = team?.abbreviation || team?.name || "チーム";

            const payload = {
                title: `【回答のお願い】${teamName}`,
                body: `${dateStr} の出欠回答がまだです。`,
                url: `/events/${eventId}`
            };

            const results = await Promise.allSettled(subs.map(s => webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth_key } }, JSON.stringify(payload))));
            pushCount = results.filter(r => r.status === 'fulfilled').length;
        } catch (e) {
            console.error("Push Error:", e);
        }
    }

    // 2. メール通知 (GAS経由) でリマインドを送る
    if (await isGasEmailEnabled(eventRaw.team_id)) {
        const supabaseAdmin = createAdminClient();
        const baseUrl = env.NEXT_PUBLIC_BASE_URL;
        const messages: MailMessage[] = [];
        const dateStr = formatJst(eventRaw.start_at, "M/d(E) HH:mm");
        const subjectPrefix = team?.abbreviation ? `【${team.abbreviation}】` : `【${team?.name || 'チーム'}】`;
        const senderNameStr = team?.abbreviation ? `[${team.abbreviation}] 出欠アプリ` : `[${team?.name || 'チーム'}] 出欠アプリ`;

        for (const member of targetMembers) {
            let targetEmail: string | null = member.email || null;
            
            if (!targetEmail && member.family_id) {
                const { data: familyUsers } = await supabaseAdmin.from("family_users").select("user_id").eq("family_id", member.family_id);
                if (familyUsers && familyUsers.length > 0) {
                    const { data: profiles } = await supabaseAdmin.from("profiles").select("email").in("id", familyUsers.map(u => u.user_id)).not("email", "is", null).limit(1);
                    
                    // ★修正部分: 配列のインデックスアクセスをオプショナルチェイニングで安全に行う
                    const firstProfile = profiles?.[0];
                    if (firstProfile?.email) {
                        targetEmail = firstProfile.email;
                    }
                }
                
                if (!targetEmail) {
                    const { data: family } = await supabaseAdmin.from("families").select("additional_emails").eq("id", member.family_id).single();
                    const additionalEmails = family?.additional_emails;
                    
                    // ★修正部分: 配列のインデックスアクセスを安全に行う
                    if (Array.isArray(additionalEmails)) {
                        const firstEmail = additionalEmails[0];
                        if (firstEmail && typeof firstEmail === 'string' && firstEmail.length > 0) {
                            targetEmail = firstEmail;
                        }
                    }
                }
            }

            if (!targetEmail) continue;

            const rawToken = crypto.randomBytes(32).toString('hex');
            const tokenHash = crypto.createHmac('sha256', env.TOKEN_SECRET).update(rawToken).digest('hex');
            
            const expiresAt = new Date();
            expiresAt.setFullYear(expiresAt.getFullYear() + 1);

            await supabaseAdmin.from("attendance_tokens").insert({
                token_hash: tokenHash,
                event_id: eventRaw.id,
                member_id: member.id,
                team_id: eventRaw.team_id,
                expires_at: expiresAt.toISOString()
            });

            const magicLink = `${baseUrl}/public/events/auth?t=${rawToken}`;
            const mailBody = 
                `${member.name} 様の出欠回答が確認できておりません。\n` +
                `お手数ですが、以下のリンクより回答をお願いいたします。\n\n` +
                `■ ${eventRaw.title}\n` +
                `日時: ${dateStr}\n\n` +
                `▼ 出欠の回答はこちら (ログイン不要)\n` +
                `${magicLink}\n\n` +
                `--------------------------------\n` +
                `Attendance App System`;

            messages.push({
                recipient: targetEmail,
                subject: `${subjectPrefix} 出欠回答のお願い: ${eventRaw.title}`,
                body: mailBody,
                senderName: senderNameStr,
            });
        }

        if (messages.length > 0) {
            await sendToGas(messages);
            mailCount = messages.length;
        }
    }

    if (pushCount === 0 && mailCount === 0) {
        return { error: "通知可能な未回答メンバーがいません（メールアドレス未登録・Push未設定）" };
    }

    return { success: true };
}
