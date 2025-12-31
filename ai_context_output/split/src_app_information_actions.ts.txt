"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

// お知らせ作成
export async function createAnnouncement(formData: FormData) {
    const supabase = await createClient();

    const teamId = formData.get("teamId") as string;
    const title = formData.get("title") as string;
    const content = formData.get("content") as string;
    const importance = formData.get("importance") as string; // 'normal' | 'high'

    const { error } = await supabase.from("announcements").insert({
        team_id: teamId,
        title,
        content,
        importance,
    });

    if (error) {
        console.error("Create Announcement Error:", error);
        throw new Error("お知らせの作成に失敗しました");
    }

    revalidatePath("/information");
    revalidatePath("/"); // Overviewも更新
    redirect("/information");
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

        // ★重要: 関連するページをすべて再検証
        revalidatePath("/information");      // 一覧
        revalidatePath(`/information/${announcementId}`); // 詳細
        revalidatePath("/");                 // ダッシュボード
        revalidatePath("/", "layout");       // サイドバーのバッジなど
    }
}


// お知らせ削除
export async function deleteAnnouncement(id: string) {
    const supabase = await createClient();

    const { error } = await supabase
        .from("announcements")
        .delete()
        .eq("id", id);

    if (error) {
        console.error("Delete Error:", error);
        throw new Error("削除に失敗しました");
    }

    revalidatePath("/information");
    revalidatePath("/");
    redirect("/information"); // 一覧に戻る
}

// お知らせ更新
export async function updateAnnouncement(formData: FormData) {
    const supabase = await createClient();

    const id = formData.get("id") as string;
    const title = formData.get("title") as string;
    const content = formData.get("content") as string;
    const importance = formData.get("importance") as string;

    const { error } = await supabase
        .from("announcements")
        .update({
            title,
            content,
            importance,
            // created_at は更新しない（配信日時は維持）
        })
        .eq("id", id);

    if (error) {
        console.error("Update Error:", error);
        throw new Error("更新に失敗しました");
    }

    revalidatePath(`/information/${id}`);
    revalidatePath("/information");
    revalidatePath("/");
}