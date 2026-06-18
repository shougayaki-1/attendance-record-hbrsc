"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/server/admin-client";
import { ApiError } from "@/server/api-errors";
import {
    createAnnouncementForUser,
    deleteAnnouncementForUser,
    updateAnnouncementForUser,
} from "@/server/announcement-service";

export type ActionResponse = {
    success?: boolean;
    error?: string;
    fieldErrors?: Record<string, string[]>;
    id?: string;
};

function actionError(error: unknown, fallback: string): ActionResponse {
    if (error instanceof ApiError) return { error: error.message, fieldErrors: error.fieldErrors };
    console.error(fallback, error);
    return { error: fallback };
}

export async function createAnnouncement(formData: FormData): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };
    try {
        const teamId = formData.get("teamId");
        const result = await createAnnouncementForUser(user.id, {
            teamId, title: formData.get("title"), content: formData.get("content"),
            importance: formData.get("importance"), scheduledAt: formData.get("scheduledAt"),
            targetGradYears: formData.getAll("targetGradYears").map(Number),
            targetGroupIds: formData.getAll("targetGroupIds"),
        });
        revalidatePath("/information"); revalidatePath("/");
        revalidatePath(`/teams/${teamId}/dashboard`);
        return { success: true, id: result.id };
    } catch (error) { return actionError(error, "お知らせの作成に失敗しました"); }
}

export async function updateAnnouncement(formData: FormData): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };
    const id = String(formData.get("id"));
    try {
        await updateAnnouncementForUser(user.id, id, {
            title: formData.get("title"), content: formData.get("content"),
            importance: formData.get("importance"), scheduledAt: formData.get("scheduledAt"),
            targetGradYears: formData.getAll("targetGradYears").map(Number),
            targetGroupIds: formData.getAll("targetGroupIds"),
        });
        revalidatePath(`/information/${id}`); revalidatePath("/information"); revalidatePath("/");
        return { success: true };
    } catch (error) { return actionError(error, "更新に失敗しました"); }
}

export async function markAsRead(announcementId: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data: announcement } = await supabase.from("announcements").select("team_id").eq("id", announcementId).single();
    if (!announcement) return;
    let allowed = false;
    const { data: team } = await supabase.from("teams").select("owner_id").eq("id", announcement.team_id).single();
    if (team?.owner_id === user.id) allowed = true;
    else {
        const { data: admin } = await supabase.from("team_admins").select("id").eq("team_id", announcement.team_id).eq("user_id", user.id).single();
        if (admin) allowed = true;
        else {
            const { data: familyUser } = await supabase.from("family_users").select("family_id").eq("user_id", user.id).single();
            if (familyUser) {
                const { count } = await supabase.from("members").select("*", { count: "exact", head: true })
                    .eq("team_id", announcement.team_id).eq("family_id", familyUser.family_id);
                allowed = Boolean(count && count > 0);
            }
        }
    }
    if (!allowed) return;
    await createAdminClient().from("announcement_reads").upsert(
        { announcement_id: announcementId, user_id: user.id },
        { onConflict: "announcement_id, user_id", ignoreDuplicates: true }
    );
    revalidatePath(`/information/${announcementId}`); revalidatePath("/", "layout"); revalidatePath("/information");
}

export async function deleteAnnouncement(id: string): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };
    try {
        await deleteAnnouncementForUser(user.id, id);
        revalidatePath("/information"); revalidatePath("/");
        return { success: true };
    } catch (error) { return actionError(error, "削除に失敗しました"); }
}
