import "server-only";

import { z } from "zod";
import { sendNotificationMail } from "@/actions/gas-actions";
import { env } from "@/env";
import { getTargetEmails, isGasEmailEnabled } from "@/lib/mail-utils";
import { sendNotificationToTeam } from "@/lib/push-notification";
import { announcementSchema } from "@/lib/schemas";
import { createAdminClient } from "@/server/admin-client";
import { ApiError } from "@/server/api-errors";
import { requireManager } from "@/server/permissions";
import { MutationResult } from "@/server/event-service";

export type AnnouncementInput = z.infer<typeof announcementSchema>;

function parseInput(input: unknown): AnnouncementInput {
    const parsed = announcementSchema.safeParse(input);
    if (!parsed.success) {
        throw new ApiError("入力内容に誤りがあります", 422,
            parsed.error.flatten().fieldErrors as Record<string, string[]>);
    }
    return parsed.data;
}

async function notifyCreatedAnnouncement(
    announcement: { id: string; target_grad_years: number[] | null; target_group_ids: string[] | null },
    data: AnnouncementInput
) {
    const warnings: string[] = [];
    if (data.scheduledAt && new Date(data.scheduledAt) > new Date()) return warnings;
    const admin = createAdminClient();
    const { data: team } = await admin.from("teams").select("name,abbreviation").eq("id", data.teamId).single();
    const teamName = team?.name || "チーム";
    const prefix = `【${team?.abbreviation || teamName}】`;
    try {
        await sendNotificationToTeam(data.teamId, {
            title: `${prefix} お知らせ`, body: data.title, url: `/information/${announcement.id}`,
            targetGradYears: announcement.target_grad_years,
            targetGroupIds: announcement.target_group_ids,
        });
    } catch (error) {
        console.error("Announcement push failed", error);
        warnings.push("プッシュ通知の送信に失敗しました");
    }
    try {
        if (await isGasEmailEnabled(data.teamId)) {
            const emails = await getTargetEmails(data.teamId, {
                targetGradYears: announcement.target_grad_years,
                targetGroupIds: announcement.target_group_ids,
            });
            if (emails.length) {
                await sendNotificationMail(
                    emails, `${prefix} ${data.title}`,
                    `${teamName} から新しいお知らせです。\n\n■ ${data.title}\n\n${data.content}\n\n--------------------------------\n詳細はこちら:\n${env.NEXT_PUBLIC_BASE_URL}/information/${announcement.id}`,
                    { senderName: `[${team?.abbreviation || teamName}] 出欠アプリ` }
                );
            }
        }
    } catch (error) {
        console.error("Announcement mail failed", error);
        warnings.push("メール通知の送信に失敗しました");
    }
    return warnings;
}

export async function createAnnouncementForUser(userId: string, input: unknown): Promise<MutationResult> {
    const data = parseInput(input);
    await requireManager(userId, data.teamId);
    const admin = createAdminClient();
    const { data: inserted, error } = await admin.from("announcements").insert({
        team_id: data.teamId, title: data.title, content: data.content,
        importance: data.importance, scheduled_at: data.scheduledAt || null, created_by: userId,
        target_grad_years: data.targetGradYears?.length ? data.targetGradYears : null,
        target_group_ids: data.targetGroupIds?.length ? data.targetGroupIds : null,
    }).select("id,target_grad_years,target_group_ids").single();
    if (error || !inserted) throw new ApiError("お知らせの作成に失敗しました", 500);
    return { id: inserted.id, warnings: await notifyCreatedAnnouncement(inserted, data) };
}

export async function updateAnnouncementForUser(userId: string, id: string, input: unknown): Promise<MutationResult> {
    const admin = createAdminClient();
    const { data: current } = await admin.from("announcements").select("team_id,title").eq("id", id).maybeSingle();
    if (!current) throw new ApiError("お知らせが見つかりません", 404);
    const data = parseInput({ ...(input as object), teamId: current.team_id });
    await requireManager(userId, current.team_id);
    const { error } = await admin.from("announcements").update({
        title: data.title, content: data.content, importance: data.importance,
        scheduled_at: data.scheduledAt || null,
        target_grad_years: data.targetGradYears?.length ? data.targetGradYears : null,
        target_group_ids: data.targetGroupIds?.length ? data.targetGroupIds : null,
    }).eq("id", id);
    if (error) throw new ApiError("お知らせの更新に失敗しました", 500);
    const warnings: string[] = [];
    if (current.title !== data.title) {
        await admin.from("announcement_reads").delete().eq("announcement_id", id);
        if (!data.scheduledAt || new Date(data.scheduledAt) <= new Date()) {
            try {
                const { data: team } = await admin.from("teams").select("name,abbreviation").eq("id", current.team_id).single();
                await sendNotificationToTeam(current.team_id, {
                    title: `【${team?.abbreviation || team?.name || "チーム"}】 お知らせ(訂正)`,
                    body: data.title, url: `/information/${id}`,
                    targetGradYears: data.targetGradYears, targetGroupIds: data.targetGroupIds,
                });
            } catch (error) {
                console.error("Announcement correction push failed", error);
                warnings.push("訂正通知の送信に失敗しました");
            }
        }
    }
    return { warnings };
}

export async function deleteAnnouncementForUser(userId: string, id: string): Promise<MutationResult> {
    const admin = createAdminClient();
    const { data: current } = await admin.from("announcements").select("team_id").eq("id", id).maybeSingle();
    if (!current) throw new ApiError("お知らせが見つかりません", 404);
    await requireManager(userId, current.team_id);
    await admin.from("announcement_reads").delete().eq("announcement_id", id);
    const { error } = await admin.from("announcements").delete().eq("id", id);
    if (error) throw new ApiError("お知らせの削除に失敗しました", 500);
    return { warnings: [] };
}
