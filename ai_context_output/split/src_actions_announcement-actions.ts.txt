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
    const scheduledAt = formData.get("scheduledAt") as string || new Date().toISOString();

    const { error } = await supabase.from("announcements").insert({
        team_id: teamId,
        title,
        content,
        importance,
        scheduled_at: scheduledAt,
    });

    if (error) {
        console.error("Create Announcement Error:", error);
        throw new Error("お知らせの作成に失敗しました");
    }

    revalidatePath("/information");
    revalidatePath("/");
    // チームページも更新
    revalidatePath(`/teams/${teamId}/dashboard`);

    // ダイアログで使う想定なのでリダイレクトは必須ではないですが、一覧に戻るなら
    // redirect("/information"); 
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

        revalidatePath("/", "layout"); // バッジ更新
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

    await supabase.from("announcements").update({
        title,
        content,
        importance,
    }).eq("id", id);

    revalidatePath(`/information/${id}`);
    revalidatePath("/information");
}