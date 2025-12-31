"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { announcementSchema } from "@/lib/schemas";

export async function createAnnouncement(formData: FormData) {
    const supabase = await createClient();

    const validatedFields = announcementSchema.safeParse({
        teamId: formData.get("teamId"),
        title: formData.get("title"),
        content: formData.get("content"),
        importance: formData.get("importance"),
        scheduledAt: formData.get("scheduledAt"),
    });

    if (!validatedFields.success) {
        return { error: validatedFields.error.issues[0].message };
    }

    const data = validatedFields.data;

    const { data: inserted, error } = await supabase.from("announcements").insert({
        team_id: data.teamId,
        title: data.title,
        content: data.content,
        importance: data.importance,
        scheduled_at: data.scheduledAt || null,
    }).select().single();

    if (error) {
        return { error: "お知らせの作成に失敗しました" };
    }

    revalidatePath("/information");
    revalidatePath("/");
    revalidatePath(`/teams/${data.teamId}/dashboard`);
    return { success: true, id: inserted.id };
}

export async function updateAnnouncement(formData: FormData) {
    const supabase = await createClient();
    const id = formData.get("id") as string;
    const title = formData.get("title") as string;
    const content = formData.get("content") as string;
    const importance = formData.get("importance") as string;
    const scheduledAt = formData.get("scheduledAt") as string;

    const { error } = await supabase.from("announcements").update({
        title,
        content,
        importance,
        scheduled_at: scheduledAt || null,
    }).eq("id", id);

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

    const { data: existing } = await supabase
        .from("announcement_reads")
        .select("read_at")
        .eq("announcement_id", announcementId)
        .eq("user_id", user.id)
        .single();

    if (!existing) {
        await supabase.from("announcement_reads").insert({
            announcement_id: announcementId,
            user_id: user.id,
        });

        revalidatePath("/", "layout");
        revalidatePath("/information");
    }
}

export async function deleteAnnouncement(id: string) {
    const supabase = await createClient();
    const { error } = await supabase.from("announcements").delete().eq("id", id);
    if (error) return { error: "削除に失敗しました" };
    revalidatePath("/information");
    revalidatePath("/");
    return { success: true };
}