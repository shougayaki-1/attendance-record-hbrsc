"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";

// チーム作成
export async function createTeam(formData: FormData) {
    const supabase = await createClient();

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
        return { error: "ログインしてください" };
    }

    const name = formData.get("name") as string;
    const category = formData.get("category") as "school" | "general";

    const { data: team, error } = await supabase
        .from("teams")
        .insert({
            name,
            category,
            owner_id: user.id,
        })
        .select()
        .single();

    if (error) {
        console.error("Create Team Error:", error);
        return { error: "チーム作成に失敗しました" };
    }

    revalidatePath("/");
    return { success: true, teamId: team.id };
}

// チーム削除 (オーナーのみ実行可能)
export async function deleteTeam(teamId: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
        return { error: "ログインしてください" };
    }

    // オーナー権限チェック
    const { data: team } = await supabase
        .from("teams")
        .select("owner_id")
        .eq("id", teamId)
        .single();

    if (!team || team.owner_id !== user.id) {
        return { error: "削除権限がありません。チームのオーナーのみが削除できます。" };
    }

    try {
        // 子データの削除
        await supabase.from("groups").delete().eq("team_id", teamId);
        await supabase.from("events").delete().eq("team_id", teamId);
        await supabase.from("announcements").delete().eq("team_id", teamId);
        await supabase.from("members").delete().eq("team_id", teamId);
        await supabase.from("team_admins").delete().eq("team_id", teamId);

        const { error } = await supabase.from("teams").delete().eq("id", teamId);
        if (error) throw error;

        revalidatePath("/");
        return { success: true };
    } catch (error: any) {
        console.error("Delete Team Error:", error);
        return { error: "チームの削除に失敗しました: " + error.message };
    }
}