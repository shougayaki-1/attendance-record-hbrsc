"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { announcementSchema } from "@/lib/schemas"; // ★追加

export async function createAnnouncement(formData: FormData) {
    const supabase = await createClient();

    // 1. バリデーション
    const validatedFields = announcementSchema.safeParse({
        teamId: formData.get("teamId"),
        title: formData.get("title"),
        content: formData.get("content"),
        importance: formData.get("importance"),
        scheduledAt: formData.get("scheduledAt"),
    });

    if (!validatedFields.success) {
        throw new Error(validatedFields.error.issues[0].message);
    }

    const data = validatedFields.data;

    const { error } = await supabase.from("announcements").insert({
        team_id: data.teamId,
        title: data.title,
        content: data.content,
        importance: data.importance,
        scheduled_at: data.scheduledAt || null,
    });

    if (error) {
        console.error("Create Announcement Error:", error);
        throw new Error("お知らせの作成に失敗しました");
    }

    revalidatePath("/information");
    revalidatePath("/");
    revalidatePath(`/teams/${data.teamId}/dashboard`);
}

// 既読をつける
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
        revalidatePath(`/information/${announcementId}`);
    }
}

// 削除
export async function deleteAnnouncement(id: string) {
    const supabase = await createClient();
    await supabase.from("announcements").delete().eq("id", id);
    revalidatePath("/information");
    revalidatePath("/");
    redirect("/information");
}

// 更新
export async function updateAnnouncement(formData: FormData) {
    const supabase = await createClient();
    const id = formData.get("id") as string;
    const title = formData.get("title") as string;
    const content = formData.get("content") as string;
    const importance = formData.get("importance") as string;

    // ★追加: 予約日時の更新
    const scheduledAt = formData.get("scheduledAt") as string;

    await supabase.from("announcements").update({
        title,
        content,
        importance,
        // 空文字ならnull(即時公開扱い)、値があればその時間
        scheduled_at: scheduledAt || null,
    }).eq("id", id);

    revalidatePath(`/information/${id}`);
    revalidatePath("/information");
    revalidatePath("/");
}