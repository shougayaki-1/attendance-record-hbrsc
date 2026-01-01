"use server";

import { createClient } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache"; // ★追加

export async function deleteAccount() {
    // ... (既存のコード) ...
    // ※元のコードをそのまま維持してください
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) throw new Error("ログインしていません");

    const { count: ownedTeams } = await supabase.from("teams").select("*", { count: 'exact', head: true }).eq("owner_id", user.id);
    if (ownedTeams && ownedTeams > 0) throw new Error(`あなたは ${ownedTeams} 個のチームのオーナーです。退会する前にチームを削除するか権限を譲渡してください。`);

    const { count: ownedFamilies } = await supabase.from("families").select("*", { count: 'exact', head: true }).eq("owner_id", user.id);
    if (ownedFamilies && ownedFamilies > 0) throw new Error("あなたは家族グループの管理者です。退会する前に家族設定からグループを削除してください。");

    const { data: profile } = await supabase.from("profiles").select("avatar_url").eq("id", user.id).single();
    if (profile?.avatar_url) {
        try {
            const match = profile.avatar_url.match(/\/images\/(.+)$/);
            const path = match ? match[1] : null;
            if (path) {
                await supabase.storage.from("images").remove([path]);
            }
        } catch (e) {
            console.error("Image delete failed during account deletion:", e);
        }
    }

    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!serviceRoleKey || !supabaseUrl) throw new Error("サーバー設定エラー");

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { error } = await supabaseAdmin.auth.admin.deleteUser(user.id);

    if (error) {
        if (error.message.includes("violates foreign key constraint")) throw new Error("関連データが存在するため削除できません。");
        throw new Error("アカウント削除に失敗しました");
    }

    redirect("/login");
}

// ★追加: カレンダートークン再生成アクション
export async function regenerateCalendarToken() {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Unauthorized");

    const newToken = crypto.randomUUID();
    const { error } = await supabase.from("profiles").update({ calendar_token: newToken }).eq("id", user.id);

    if (error) throw new Error("トークンの更新に失敗しました");

    revalidatePath("/profile");
    return { success: true, token: newToken };
}