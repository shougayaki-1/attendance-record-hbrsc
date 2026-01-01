"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";

export async function createTeam(formData: FormData) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "ログインしてください" };

    const name = formData.get("name") as string;
    const category = formData.get("category") as "school" | "general";

    const { data: team, error } = await supabase
        .from("teams")
        .insert({ 
            name, 
            category, 
            owner_id: user.id,
            fiscal_year_start_month: 4,
            fiscal_year_start_day: 1
        })
        .select().single();

    if (error) return { error: "チーム作成に失敗しました" };

    revalidatePath("/");
    return { success: true, teamId: team.id };
}

export async function deleteTeam(teamId: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "ログインしてください" };

    const { data: team } = await supabase.from("teams").select("owner_id, logo_url").eq("id", teamId).single();
    if (!team || team.owner_id !== user.id) return { error: "削除権限がありません。" };

    try {
        // 1. チームロゴの削除
        if (team.logo_url) {
            const match = team.logo_url.match(/\/images\/(.+)$/);
            if (match && match[1]) await supabase.storage.from("images").remove([match[1]]);
        }

        // ★追加: メンバーのアバター画像を一括削除 (Deep Clean)
        const { data: members } = await supabase.from("members").select("avatar_url").eq("team_id", teamId).not("avatar_url", "is", null);
        if (members && members.length > 0) {
            const pathsToRemove = members
                .map(m => {
                    const match = m.avatar_url?.match(/\/images\/(.+)$/);
                    return match ? match[1] : null;
                })
                .filter((p): p is string => p !== null);
            if (pathsToRemove.length > 0) await supabase.storage.from("images").remove(pathsToRemove);
        }

        // 2. 孫データの削除
        const { data: groups } = await supabase.from("groups").select("id").eq("team_id", teamId);
        if (groups && groups.length > 0) await supabase.from("group_members").delete().in("group_id", groups.map(g => g.id));

        const { data: announcements } = await supabase.from("announcements").select("id").eq("team_id", teamId);
        if (announcements && announcements.length > 0) await supabase.from("announcement_reads").delete().in("announcement_id", announcements.map(a => a.id));

        const { data: events } = await supabase.from("events").select("id").eq("team_id", teamId);
        if (events && events.length > 0) await supabase.from("attendances").delete().in("event_id", events.map(e => e.id));

        // 3. 親データとテンプレートの削除
        await supabase.from("groups").delete().eq("team_id", teamId);
        await supabase.from("events").delete().eq("team_id", teamId);
        await supabase.from("announcements").delete().eq("team_id", teamId);
        await supabase.from("event_templates").delete().eq("team_id", teamId);
        await supabase.from("location_templates").delete().eq("team_id", teamId);
        await supabase.from("description_templates").delete().eq("team_id", teamId);
        await supabase.from("announcement_templates").delete().eq("team_id", teamId);
        await supabase.from("members").delete().eq("team_id", teamId);
        await supabase.from("team_admins").delete().eq("team_id", teamId);
        await supabase.from("member_invitations").delete().eq("team_id", teamId);

        // 4. 本体削除
        const { error } = await supabase.from("teams").delete().eq("id", teamId);
        if (error) throw error;

        revalidatePath("/");
        return { success: true };
    } catch (error: any) {
        return { error: "削除に失敗しました: " + error.message };
    }
}

export async function transferTeamOwnership(teamId: string, newOwnerId: string): Promise<{ success?: boolean; error?: string }> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const { data: team } = await supabase.from("teams").select("owner_id").eq("id", teamId).single();
    if (team?.owner_id !== user.id) return { error: "譲渡権限がありません。" };
    if (user.id === newOwnerId) return { error: "既にあなたがオーナーです。" };

    // ★修正: 新オーナーの既存Admin権限を削除 (データ重複防止)
    await supabase.from("team_admins").delete().eq("team_id", teamId).eq("user_id", newOwnerId);

    // チームのOwnerを更新
    const { error: transferError } = await supabase
        .from("teams")
        .update({ owner_id: newOwnerId })
        .eq("id", teamId);

    if (transferError) return { error: "譲渡に失敗しました。" };

    // 旧オーナー(自分)をAdminとして追加
    await supabase.from("team_admins").upsert({
        team_id: teamId,
        user_id: user.id,
        role: 'admin'
    }, { onConflict: 'team_id, user_id' });

    revalidatePath(`/teams/${teamId}/settings`);
    revalidatePath(`/teams/${teamId}`, 'layout');
    revalidatePath("/");

    return { success: true };
}