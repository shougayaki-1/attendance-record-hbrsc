"use server";

import { createClient } from "@/utils/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { calculateGraduationYear } from "@/lib/grade-logic";
import { eventSchema } from "@/lib/schemas";
import { sendNotificationToTeam } from "@/lib/push-notification";
import { format, isBefore } from "date-fns";
import { ja } from "date-fns/locale";
import { z } from "zod";
import { requireManagerRole } from "@/lib/auth-check";
import { getTargetEmails, isGasEmailEnabled } from "@/lib/mail-utils";
import { sendToGas, MailMessage } from "@/actions/gas-actions";
import { Database } from "@/types/supabase";
import { AttachmentFile, Team, EventWithMyAttendance } from "@/types/app";

export type ActionResponse = {
    success?: boolean;
    error?: string;
    fieldErrors?: Record<string, string[]>;
    id?: string;
    count?: number;
};

// 型変換用
type MemberWithGroups = Database['public']['Tables']['members']['Row'] & {
    group_members: { group_id: string }[] | null;
};

function createAdminClient() {
    return createSupabaseClient<Database>(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
        {
            auth: {
                autoRefreshToken: false,
                persistSession: false
            }
        }
    );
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

    const teamId = formData.get("teamId") as string;

    if (!(await requireManagerRole(supabase, teamId, user.id))) return { error: "権限がありません" };

    // ★修正: ownerEmailの取得を削除し、元のシンプルなクエリに戻しました
    const { data: teamRaw } = await supabase.from("teams").select("*").eq("id", teamId).single();
    // 型キャスト
    const team = teamRaw as unknown as Team;

    const fMonth = team?.fiscal_year_start_month || 4;
    const fDay = team?.fiscal_year_start_day || 1;

    // フォームデータの取得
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
        // ★追加フィールド
        responseDeadline: formData.get("responseDeadline"),
        allowLateAnswer: formData.get("allowLateAnswer") === "true",
        attachments: formData.get("attachments"), // JSON文字列
    };

    const gradeOffsets = formData.getAll("gradeOffsets").map(v => parseInt(v as string));
    let targetGradYears: number[] | undefined = undefined;
    if (gradeOffsets.length > 0) {
        targetGradYears = gradeOffsets.map(offset => calculateGraduationYear(offset, fMonth, fDay));
    }

    // バリデーション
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

    const data = validatedFields.data;

    // 添付ファイルのJSONパース
    let attachmentsJson: AttachmentFile[] = [];
    if (data.attachments) {
        try {
            attachmentsJson = JSON.parse(data.attachments);
        } catch (e) {
            console.error("JSON Parse Error", e);
        }
    }

    // DB保存
    const { data: insertedEvent, error } = await supabase.from("events").insert({
        team_id: data.teamId,
        title: data.title,
        event_type: data.eventType,
        start_at: data.startAt,
        end_at: data.endAt || null,
        location: data.location || null,
        location_url: data.locationUrl || null,
        description: data.description || null,
        scheduled_at: data.scheduledAt || null,
        target_grad_years: data.targetGradYears || null,
        target_group_ids: data.targetGroupIds || null,
        // ★追加カラム
        response_deadline: data.responseDeadline || null,
        allow_late_answer: data.allowLateAnswer || false,
        attachments: attachmentsJson as any, // jsonb[] にキャスト
    }).select().single();

    if (error) return { error: "作成に失敗しました: " + error.message };

    // --- Notification & Token Logic ---
    if (!data.scheduledAt || new Date(data.scheduledAt) <= new Date()) {
        const dateStr = formatJst(data.startAt, "M/d(E) HH:mm");

        // 1. Push Notification
        await sendNotificationToTeam(teamId, {
            title: `【${team?.abbreviation || team?.name}】新しい予定`, // 略称を使用
            body: `${dateStr} ${data.title}`,
            url: `/events/${insertedEvent.id}`,
            targetGradYears: insertedEvent.target_grad_years,
            targetGroupIds: insertedEvent.target_group_ids,
        });

        // 2. Token & Email
        try {
            const emails = await getTargetEmails(teamId, {
                targetGradYears: insertedEvent.target_grad_years,
                targetGroupIds: insertedEvent.target_group_ids
            });

            if (emails.length > 0) {
                const messages: MailMessage[] = [];
                const supabaseAdmin = createAdminClient();
                const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://attendance-app.com';
                const isGasEnabled = await isGasEmailEnabled(teamId);

                for (const email of emails) {
                    let token = crypto.randomUUID();
                    const { data: exist } = await supabaseAdmin
                        .from("attendance_tokens")
                        .select("token")
                        .eq("event_id", insertedEvent.id)
                        .eq("email", email)
                        .maybeSingle();

                    if (exist) {
                        token = exist.token;
                    } else {
                        await supabaseAdmin.from("attendance_tokens").insert({
                            event_id: insertedEvent.id,
                            email: email,
                            token: token
                        });
                    }

                    if (isGasEnabled) {
                        const magicLink = `${baseUrl}/public/events/${token}`;
                        let mailBody =
                            `${team?.name || "チーム"} からのお知らせ\n\n` +
                            `■ ${data.title}\n` +
                            `日時: ${dateStr}\n` +
                            `場所: ${data.location || "未定"}\n\n`;

                        // 添付ファイルリンクの追記
                        if (attachmentsJson.length > 0) {
                            mailBody += `【添付ファイル】\n`;
                            attachmentsJson.forEach((f, idx) => {
                                mailBody += `・${f.name}: ${f.webViewLink}\n`;
                            });
                            mailBody += `\n`;
                        }

                        mailBody +=
                            `▼ 出欠の回答・確認はこちら（ログイン不要）\n` +
                            `${magicLink}\n\n` +
                            `※このリンクから、あなたのお子様の出欠を回答・変更できます。\n` +
                            `--------------------------------\n` +
                            `Attendance App System`;

                        // 件名に略称を使用
                        const subjectPrefix = team?.abbreviation ? `【${team.abbreviation}】` : `【${team?.name}】`;

                        // 差出人名
                        const senderNameStr = team?.abbreviation
                            ? `[${team.abbreviation}] 出欠アプリ`
                            : `[${team?.name}] 出欠アプリ`;

                        messages.push({
                            recipient: email,
                            subject: `${subjectPrefix} ${data.title}`,
                            body: mailBody,
                            senderName: senderNameStr,
                            // ★修正: replyTo を削除 (GASのFromアドレス、つまりnoreply的な挙動になる)
                        });
                    }
                }

                if (messages.length > 0) {
                    sendToGas(messages).catch(e => console.error("Mail Send Error:", e));
                }
            }
        } catch (e) {
            console.error("Failed to process tokens/emails:", e);
        }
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
        title: z.string().min(1).max(100),
        eventType: z.string().max(20),
        location: z.string().max(100).optional().nullable(),
    });

    const title = formData.get("title") as string;
    const eventType = formData.get("eventType") as string;
    const location = formData.get("location") as string;

    const valResult = baseValidation.safeParse({ title, eventType, location });
    if (!valResult.success) return { error: "入力エラーがあります", fieldErrors: valResult.error.flatten().fieldErrors };

    // ★修正: ownerEmailの取得を削除し、元のシンプルなクエリに戻しました
    const { data: teamRaw } = await supabase.from("teams").select("*").eq("id", teamId).single();
    const team = teamRaw as unknown as Team;

    const fMonth = team?.fiscal_year_start_month || 4;
    const fDay = team?.fiscal_year_start_day || 1;

    const locationUrl = formData.get("locationUrl") as string;
    const description = formData.get("description") as string;
    const anchorDateStr = formData.get("anchorDate") as string;
    const anchorEndDateStr = formData.get("anchorEndDate") as string;

    // ★追加項目の取得
    const responseDeadlineStr = formData.get("responseDeadline") as string;
    const allowLateAnswer = formData.get("allowLateAnswer") === "true";
    const attachmentsStr = formData.get("attachments") as string;
    let attachmentsJson: AttachmentFile[] = [];
    if (attachmentsStr) {
        try { attachmentsJson = JSON.parse(attachmentsStr); } catch { }
    }

    if (!anchorDateStr) return { error: "日時情報が不正です" };

    const startDate = new Date(formData.get("repeatStartDate") as string);
    const endDate = new Date(formData.get("repeatEndDate") as string);
    const selectedDays = formData.getAll("repeatDays").map(Number);

    if (selectedDays.length === 0) return { error: "曜日を1つ以上選択してください" };
    if (isBefore(endDate, startDate)) return { error: "終了日は開始日以降にしてください" };

    // ターゲット設定
    let gradeOffsets = formData.getAll("gradeOffsets").map(v => parseInt(v as string));
    if (gradeOffsets.length === 0) {
        gradeOffsets = formData.getAll("targetGradYears").map(v => parseInt(v as string));
    }
    const targetGradYears = gradeOffsets.length > 0
        ? gradeOffsets.map(offset => calculateGraduationYear(offset, fMonth, fDay))
        : null;
    const targetGroupIds = formData.getAll("targetGroupIds") as string[] || null;

    // 繰り返し生成
    const eventsToInsert = [];
    const anchorDate = new Date(anchorDateStr);
    const anchorUTCHours = anchorDate.getUTCHours();
    const anchorUTCMinutes = anchorDate.getUTCMinutes();

    let duration = 0;
    if (anchorEndDateStr) {
        duration = new Date(anchorEndDateStr).getTime() - anchorDate.getTime();
    }

    // 期限のオフセット計算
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
                description: description || null,
                start_at: newStart.toISOString(),
                end_at: newEnd ? newEnd.toISOString() : null,
                target_grad_years: targetGradYears,
                target_group_ids: targetGroupIds && targetGroupIds.length > 0 ? targetGroupIds : null,
                // ★追加項目
                response_deadline: newDeadline ? newDeadline.toISOString() : null,
                allow_late_answer: allowLateAnswer,
                attachments: attachmentsJson as any
            });
        }
        currentDate.setUTCDate(currentDate.getUTCDate() + 1);
        loopCount++;
    }

    if (eventsToInsert.length === 0) return { error: "指定された期間と曜日に該当する日がありません" };

    const { error } = await supabase.from("events").insert(eventsToInsert);
    if (error) return { error: "一括作成中にエラーが発生しました" };

    // 通知 (Push & Email)
    await sendNotificationToTeam(teamId, {
        title: `【${team?.abbreviation || team?.name}】予定の一括追加`,
        body: `${eventsToInsert.length}件の予定（${title}）が追加されました`,
        url: `/events`,
        targetGradYears: targetGradYears,
        targetGroupIds: targetGroupIds && targetGroupIds.length > 0 ? targetGroupIds : null
    });

    if (await isGasEmailEnabled(teamId)) {
        try {
            const emails = await getTargetEmails(teamId, {
                targetGradYears: targetGradYears,
                targetGroupIds: targetGroupIds && targetGroupIds.length > 0 ? targetGroupIds : null
            });

            if (emails.length > 0) {
                const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://attendance-app.com';
                const dateRangeStr = `${formatJst(startDate.toISOString(), "M/d")} 〜 ${formatJst(endDate.toISOString(), "M/d")}`;
                const subjectPrefix = team?.abbreviation ? `【${team.abbreviation}】` : `【${team?.name}】`;

                // 差出人名
                const senderNameStr = team?.abbreviation
                    ? `[${team.abbreviation}] 出欠アプリ`
                    : `[${team?.name}] 出欠アプリ`;

                let mailBody =
                    `${team?.name} に予定が一括追加されました。\n\n` +
                    `イベント名: ${title}\n` +
                    `追加件数: ${eventsToInsert.length}件\n` +
                    `期間: ${dateRangeStr}\n\n`;

                if (attachmentsJson.length > 0) {
                    mailBody += `【添付ファイル】\n`;
                    attachmentsJson.forEach(f => mailBody += `・${f.name}: ${f.webViewLink}\n`);
                    mailBody += `\n`;
                }

                mailBody +=
                    `カレンダーをご確認ください:\n` +
                    `${baseUrl}/events`;

                const messages: MailMessage[] = emails.map(email => ({
                    recipient: email,
                    // ★修正: タイトルを件名に含める
                    subject: `${subjectPrefix} ${title} (一括追加)`,
                    body: mailBody,
                    senderName: senderNameStr, // ★追加
                    // ★修正: replyTo を削除
                }));

                sendToGas(messages).catch(e => console.error("Mail Send Error:", e));
            }
        } catch (e) {
            console.error("Failed to process email notifications:", e);
        }
    }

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

    const { data: teamRaw } = await supabase.from("teams").select("fiscal_year_start_month, fiscal_year_start_day, abbreviation").eq("id", currentEvent.team_id).single();
    const team = teamRaw as unknown as Team; // キャストして abbreviation を認識させる

    const fMonth = team?.fiscal_year_start_month || 4;
    const fDay = team?.fiscal_year_start_day || 1;

    // データの取得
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
        // ★追加
        responseDeadline: formData.get("responseDeadline"),
        allowLateAnswer: formData.get("allowLateAnswer") === "true",
        attachments: formData.get("attachments"),
    };

    const gradeOffsets = formData.getAll("gradeOffsets").map(v => parseInt(v as string));
    let targetGradYears: number[] | undefined = undefined;
    if (gradeOffsets.length > 0) {
        targetGradYears = gradeOffsets.map(offset => calculateGraduationYear(offset, fMonth, fDay));
    } else {
        targetGradYears = undefined;
    }

    // バリデーション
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

    const data = validatedFields.data;
    let attachmentsJson: AttachmentFile[] = [];
    if (data.attachments) {
        try { attachmentsJson = JSON.parse(data.attachments); } catch { }
    }

    const updates = {
        title: data.title,
        event_type: data.eventType,
        location: data.location || null,
        location_url: data.locationUrl || null,
        description: data.description || null,
        start_at: data.startAt,
        end_at: data.endAt || null,
        scheduled_at: data.scheduledAt || null,
        target_grad_years: targetGradYears === undefined ? null : targetGradYears,
        target_group_ids: data.targetGroupIds || null,
        // ★追加
        response_deadline: data.responseDeadline || null,
        allow_late_answer: data.allowLateAnswer || false,
        attachments: attachmentsJson as any,
    };

    const { error } = await supabase.from("events").update(updates).eq("id", eventId);
    if (error) return { error: "更新に失敗しました" };

    // 変更通知
    const isTitleChanged = currentEvent.title !== updates.title;
    const isTimeChanged = currentEvent.start_at !== updates.start_at;
    const isLocationChanged = currentEvent.location !== updates.location;

    if ((!updates.scheduled_at || new Date(updates.scheduled_at) <= new Date()) && (isTitleChanged || isTimeChanged || isLocationChanged)) {
        const dateStr = formatJst(updates.start_at, "M/d(E) HH:mm");

        // チーム名を安全に取得（結合されている可能性があるため）
        const teamNameVal = Array.isArray(currentEvent.teams)
            ? currentEvent.teams[0]?.name
            : (currentEvent.teams as any)?.name;

        const abbrName = team?.abbreviation || teamNameVal;

        await sendNotificationToTeam(currentEvent.team_id, {
            title: `【${abbrName}】予定の変更`,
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
    const supabaseAdmin = createAdminClient();
    await supabaseAdmin.from("attendance_tokens").delete().eq("event_id", eventId);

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

    const { data: eventRaw } = await supabase.from("events").select("*, teams(*)").eq("id", eventId).single();
    if (!eventRaw) return { error: "イベントが見つかりません" };

    if (!(await requireManagerRole(supabase, eventRaw.team_id, user.id))) return { error: "権限がありません" };

    // 型キャストして abbreviation を安全に取得
    const event = eventRaw as unknown as EventWithMyAttendance & { teams: Team };

    const { data: membersRaw } = await supabase.from("members")
        .select("id, family_id, graduation_year, status, group_members(group_id)")
        .eq("team_id", event.team_id);

    const members = membersRaw as unknown as MemberWithGroups[];
    const { data: attendances } = await supabase.from("attendances").select("member_id").eq("event_id", eventId);
    const answeredIds = new Set(attendances?.map(a => a.member_id));

    const targetFamilyIds = Array.from(new Set(
        members?.filter((m) => {
            if (answeredIds.has(m.id)) return false;
            if (m.status === 'archived') return false;

            let isTarget = true;
            if ((event.target_grad_years && event.target_grad_years.length > 0) || (event.target_group_ids && event.target_group_ids.length > 0)) {
                isTarget = false;
                if (event.target_grad_years?.includes(m.graduation_year || 0)) isTarget = true;
                if (!isTarget && event.target_group_ids && m.group_members) {
                    if (m.group_members.some((gm) => event.target_group_ids!.includes(gm.group_id))) isTarget = true;
                }
            }
            return isTarget;
        }).map((m) => m.family_id).filter((id): id is string => !!id)
    ));

    if (targetFamilyIds.length === 0) return { success: true };

    const { data: targetUsers } = await supabase.from("family_users").select("user_id").in("family_id", targetFamilyIds);
    const userIds = targetUsers?.map(u => u.user_id) || [];
    const { data: subs } = await supabase.from("push_subscriptions").select("*").in("user_id", userIds);

    if (!subs || subs.length === 0) return { error: "通知を許可している未回答者がいません" };

    const webpush = (await import('web-push')).default;
    webpush.setVapidDetails('mailto:example@yourdomain.com', process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);

    const dateStr = formatJst(event.start_at, "M/d(E)");
    const teamData = Array.isArray(event.teams) ? event.teams[0] : (event.teams as any);
    const teamName = teamData?.abbreviation || teamData?.name || "チーム";

    const payload = {
        title: `【回答のお願い】${teamName}`,
        body: `${dateStr} の出欠回答がまだです。`,
        url: `/events/${eventId}`
    };

    await Promise.all(subs.map(s => webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth_key } }, JSON.stringify(payload)).catch(() => null)));
    return { success: true };
}