"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { announcementSchema } from "@/lib/schemas";
import { sendNotificationToTeam } from "@/lib/push-notification";

// ヘルパー: 管理権限チェック
async function checkManagerRole(supabase: any, teamId: string, userId: string) {
    const { data: team } = await supabase.from("teams").select("owner_id").eq("id", teamId).single();
    if (team?.owner_id === userId) return true;
    const { data: admin } = await supabase.from("team_admins").select("role").eq("team_id", teamId).eq("user_id", userId).single();
    return admin && ['admin', 'manager'].includes(admin.role);
}

export async function createAnnouncement(formData: FormData): Promise<{ success?: boolean; error?: string; id?: string }> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const validatedFields = announcementSchema.safeParse({
        teamId: formData.get("teamId"),
        title: formData.get("title"),
        content: formData.get("content"),
        importance: formData.get("importance"),
        scheduledAt: formData.get("scheduledAt"),
    });

    if (!validatedFields.success) return { error: validatedFields.error.issues[0].message };
    const data = validatedFields.data;

    // ★セキュリティチェック
    if (!(await checkManagerRole(supabase, data.teamId, user.id))) return { error: "権限がありません" };

    const { data: inserted, error } = await supabase.from("announcements").insert({
        team_id: data.teamId,
        title: data.title,
        content: data.content,
        importance: data.importance,
        scheduled_at: data.scheduledAt || null,
        created_by: user.id // 作成者IDを入れると良い
    }).select().single();

    if (error) return { error: "お知らせの作成に失敗しました" };

    if (!data.scheduledAt || new Date(data.scheduledAt) <= new Date()) {
        const { data: team } = await supabase.from("teams").select("name").eq("id", data.teamId).single();
        await sendNotificationToTeam(data.teamId, { title: `【${team?.name}】お知らせ`, body: data.title, url: `/information/${inserted.id}` });
    }

    revalidatePath("/information");
    revalidatePath("/");
    revalidatePath(`/teams/${data.teamId}/dashboard`);
    return { success: true, id: inserted.id };
}

export async function updateAnnouncement(formData: FormData) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const id = formData.get("id") as string;
    const { data: current } = await supabase.from("announcements").select("team_id").eq("id", id).single();
    if (!current) return { error: "お知らせが見つかりません" };

    // ★セキュリティチェック
    if (!(await checkManagerRole(supabase, current.team_id, user.id))) return { error: "権限がありません" };

    const title = formData.get("title") as string;
    const content = formData.get("content") as string;
    const importance = formData.get("importance") as string;
    const scheduledAt = formData.get("scheduledAt") as string;

    const { error } = await supabase.from("announcements").update({ title, content, importance, scheduled_at: scheduledAt || null }).eq("id", id);
    if (error) return { error: "更新に失敗しました" };

    revalidatePath(`/information/${id}`);
    revalidatePath("/information");
    revalidatePath("/");
    return { success: true };
}

export async function markAsRead(announcementId: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from("announcement_reads").upsert({ announcement_id: announcementId, user_id: user.id }, { onConflict: 'announcement_id, user_id', ignoreDuplicates: true });
    revalidatePath("/", "layout");
    revalidatePath("/information");
}

export async function deleteAnnouncement(id: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const { data: current } = await supabase.from("announcements").select("team_id").eq("id", id).single();
    if (!current) return { error: "お知らせが見つかりません" };

    // ★セキュリティチェック
    if (!(await checkManagerRole(supabase, current.team_id, user.id))) return { error: "権限がありません" };

    await supabase.from("announcement_reads").delete().eq("announcement_id", id);
    const { error } = await supabase.from("announcements").delete().eq("id", id);
    if (error) return { error: "削除に失敗しました" };
    revalidatePath("/information");
    revalidatePath("/");
    return { success: true };
}