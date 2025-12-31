"use server";

import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

// チーム削除 (オーナーのみ実行可能)
export async function deleteTeam(teamId: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
        throw new Error("ログインしてください");
    }

    // オーナー権限チェック
    const { data: team } = await supabase
        .from("teams")
        .select("owner_id")
        .eq("id", teamId)
        .single();

    if (!team || team.owner_id !== user.id) {
        throw new Error("削除権限がありません。チームのオーナーのみが削除できます。");
    }

    // ★修正: 外部キー制約(Foreign Key Constraints)回避のため、子データを先に削除
    // ※ DB側で ON DELETE CASCADE が設定されていれば不要ですが、念のためコードで処理します
    try {
        // 1. 関連テーブルのデータ削除
        await supabase.from("group_members").delete().in("group_id", (
            await supabase.from("groups").select("id").eq("team_id", teamId)
        ).data?.map(g => g.id) || []);

        await supabase.from("groups").delete().eq("team_id", teamId);
        await supabase.from("attendances").delete().in("event_id", (
            await supabase.from("events").select("id").eq("team_id", teamId)
        ).data?.map(e => e.id) || []);

        await supabase.from("events").delete().eq("team_id", teamId);
        await supabase.from("announcement_reads").delete().in("announcement_id", (
            await supabase.from("announcements").select("id").eq("team_id", teamId)
        ).data?.map(a => a.id) || []);

        await supabase.from("announcements").delete().eq("team_id", teamId);

        await supabase.from("members").delete().eq("team_id", teamId);
        await supabase.from("team_admins").delete().eq("team_id", teamId);

        await supabase.from("event_templates").delete().eq("team_id", teamId);
        await supabase.from("location_templates").delete().eq("team_id", teamId);
        await supabase.from("description_templates").delete().eq("team_id", teamId);

        // 2. 最後にチーム本体を削除
        const { error } = await supabase
            .from("teams")
            .delete()
            .eq("id", teamId);

        if (error) throw error;

    } catch (error: any) {
        console.error("Delete Team Error:", error);
        throw new Error("チームの削除に失敗しました: " + error.message);
    }

    revalidatePath("/");
    redirect("/");
}