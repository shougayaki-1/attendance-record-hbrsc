import "server-only";

import crypto from "crypto";
import { format } from "date-fns";
import { ja } from "date-fns/locale";
import { z } from "zod";
import { sendToGas, MailMessage } from "@/actions/gas-actions";
import { env } from "@/env";
import { isGasEmailEnabled } from "@/lib/mail-utils";
import { sendNotificationToTeam } from "@/lib/push-notification";
import { eventSchema } from "@/lib/schemas";
import { ApiError } from "@/server/api-errors";
import { createAdminClient } from "@/server/admin-client";
import { requireManager } from "@/server/permissions";
import { Json } from "@/types/supabase";
import { AttachmentFile } from "@/types/app";

export type EventInput = z.infer<typeof eventSchema>;
export type MutationResult = { id?: string; warnings: string[] };

function parseInput(input: unknown): EventInput {
    const parsed = eventSchema.safeParse(input);
    if (!parsed.success) {
        throw new ApiError("入力内容に誤りがあります", 422,
            parsed.error.flatten().fieldErrors as Record<string, string[]>);
    }
    return parsed.data;
}

function parseAttachments(value?: string): AttachmentFile[] {
    if (!value) return [];
    try {
        const parsed = JSON.parse(value);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        throw new ApiError("添付ファイルの形式が正しくありません", 422);
    }
}

function formatJst(value: string) {
    const date = new Date(new Date(value).getTime() + 9 * 60 * 60 * 1000);
    return format(date, "M/d(E) HH:mm", { locale: ja });
}

async function notifyCreatedEvent(
    event: { id: string; target_grad_years: number[] | null; target_group_ids: string[] | null },
    data: EventInput,
    attachments: AttachmentFile[]
) {
    const warnings: string[] = [];
    if (data.scheduledAt && new Date(data.scheduledAt) > new Date()) return warnings;

    const admin = createAdminClient();
    const { data: team } = await admin.from("teams").select("name, abbreviation").eq("id", data.teamId).single();
    if (!team) return ["通知用のチーム情報を取得できませんでした"];
    const dateStr = formatJst(data.startAt);

    try {
        await sendNotificationToTeam(data.teamId, {
            title: `【${team.abbreviation || team.name}】新しい予定`,
            body: `${dateStr} ${data.title}`,
            url: `/events/${event.id}`,
            targetGradYears: event.target_grad_years,
            targetGroupIds: event.target_group_ids,
        });
    } catch (error) {
        console.error("Event push failed", error);
        warnings.push("プッシュ通知の送信に失敗しました");
    }

    try {
        if (!(await isGasEmailEnabled(data.teamId))) return warnings;
        const { data: members } = await admin.from("members")
            .select("id, email, graduation_year, group_members(group_id)")
            .eq("team_id", data.teamId).eq("status", "active").not("email", "is", null);
        const targetMembers = (members ?? []).filter(member => {
            if (!event.target_grad_years?.length && !event.target_group_ids?.length) return true;
            if (member.graduation_year && event.target_grad_years?.includes(member.graduation_year)) return true;
            return member.group_members.some(group => event.target_group_ids?.includes(group.group_id));
        });
        const messages: MailMessage[] = [];
        for (const member of targetMembers) {
            if (!member.email) continue;
            const rawToken = crypto.randomBytes(32).toString("hex");
            const tokenHash = crypto.createHmac("sha256", env.TOKEN_SECRET).update(rawToken).digest("hex");
            const expiresAt = new Date();
            expiresAt.setFullYear(expiresAt.getFullYear() + 1);
            await admin.from("attendance_tokens").insert({
                token_hash: tokenHash, event_id: event.id, member_id: member.id,
                team_id: data.teamId, expires_at: expiresAt.toISOString(),
            });
            const attachmentText = attachments.length
                ? `【添付ファイル】\n${attachments.map(file => `・${file.name}: ${file.webViewLink}`).join("\n")}\n\n`
                : "";
            messages.push({
                recipient: member.email,
                subject: `【${team.abbreviation || team.name}】 ${data.title}`,
                senderName: `[${team.abbreviation || team.name}] 出欠アプリ`,
                body: `${team.name} からのお知らせ\n\n■ ${data.title}\n日時: ${dateStr}\n場所: ${data.location || "未定"}\n\n${attachmentText}▼ 出欠の回答・確認はこちら (ログイン不要)\n${env.NEXT_PUBLIC_BASE_URL}/public/events/auth?t=${rawToken}\n\n--------------------------------\nAttendance App System`,
            });
        }
        if (messages.length) await sendToGas(messages);
    } catch (error) {
        console.error("Event mail failed", error);
        warnings.push("メール通知の送信に失敗しました");
    }
    return warnings;
}

export async function createEventForUser(userId: string, input: unknown): Promise<MutationResult> {
    const data = parseInput(input);
    await requireManager(userId, data.teamId);
    const attachments = parseAttachments(data.attachments);
    const admin = createAdminClient();
    const { data: inserted, error } = await admin.from("events").insert({
        team_id: data.teamId, title: data.title, event_type: data.eventType,
        start_at: data.startAt, end_at: data.endAt || null, location: data.location || null,
        location_url: data.locationUrl || null, description: data.description || null,
        location_address: data.locationAddress || null, location_latitude: data.locationLatitude ?? null,
        location_longitude: data.locationLongitude ?? null,
        scheduled_at: data.scheduledAt || null, target_grad_years: data.targetGradYears || null,
        target_group_ids: data.targetGroupIds || null, response_deadline: data.responseDeadline || null,
        allow_late_answer: data.allowLateAnswer || false, attachments: attachments as unknown as Json[],
    }).select("id,target_grad_years,target_group_ids").single();
    if (error || !inserted) throw new ApiError("イベントの作成に失敗しました", 500);
    return { id: inserted.id, warnings: await notifyCreatedEvent(inserted, data, attachments) };
}

export async function updateEventForUser(userId: string, eventId: string, input: unknown): Promise<MutationResult> {
    const admin = createAdminClient();
    const { data: current } = await admin.from("events").select("team_id").eq("id", eventId).maybeSingle();
    if (!current) throw new ApiError("イベントが見つかりません", 404);
    const data = parseInput({ ...(input as object), teamId: current.team_id });
    await requireManager(userId, current.team_id);
    const attachments = parseAttachments(data.attachments);
    const { error } = await admin.from("events").update({
        title: data.title, event_type: data.eventType, start_at: data.startAt,
        end_at: data.endAt || null, location: data.location || null, location_url: data.locationUrl || null,
        location_address: data.locationAddress || null, location_latitude: data.locationLatitude ?? null,
        location_longitude: data.locationLongitude ?? null,
        description: data.description || null, scheduled_at: data.scheduledAt || null,
        target_grad_years: data.targetGradYears || null, target_group_ids: data.targetGroupIds || null,
        response_deadline: data.responseDeadline || null, allow_late_answer: data.allowLateAnswer || false,
        attachments: attachments as unknown as Json[],
    }).eq("id", eventId);
    if (error) throw new ApiError("イベントの更新に失敗しました", 500);
    return { warnings: [] };
}

export async function deleteEventForUser(userId: string, eventId: string): Promise<MutationResult> {
    const admin = createAdminClient();
    const { data: current } = await admin.from("events").select("team_id").eq("id", eventId).maybeSingle();
    if (!current) throw new ApiError("イベントが見つかりません", 404);
    await requireManager(userId, current.team_id);
    await Promise.all([
        admin.from("attendances").delete().eq("event_id", eventId),
        admin.from("attendance_tokens").delete().eq("event_id", eventId),
    ]);
    const { error } = await admin.from("events").delete().eq("id", eventId);
    if (error) throw new ApiError("イベントの削除に失敗しました", 500);
    return { warnings: [] };
}
