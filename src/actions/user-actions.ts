"use server";

import { createClient } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";

export async function deleteAccount() {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) throw new Error("ログインしていません");

    // 事前チェック
    const { count: ownedTeams } = await supabase.from("teams").select("*", { count: 'exact', head: true }).eq("owner_id", user.id);
    if (ownedTeams && ownedTeams > 0) throw new Error(`あなたは ${ownedTeams} 個のチームのオーナーです。退会する前にチームを削除するか権限を譲渡してください。`);

    const { count: ownedFamilies } = await supabase.from("families").select("*", { count: 'exact', head: true }).eq("owner_id", user.id);
    if (ownedFamilies && ownedFamilies > 0) throw new Error("あなたは家族グループの管理者です。退会する前に家族設定からグループを削除してください。");

    // ★追加: アバター画像のクリーンアップ
    const { data: profile } = await supabase.from("profiles").select("avatar_url").eq("id", user.id).single();
    if (profile?.avatar_url) {
        // パスを抽出 (例: .../images/members/xxx.png -> members/xxx.png)
        // Storageのバケット構成によっては 'members' フォルダなどに入っている
        const path = profile.avatar_url.split("/images/")[1];
        if (path) {
            await supabase.storage.from("images").remove([path]);
        }
    }

    // 削除実行 (Service Role)
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!serviceRoleKey || !supabaseUrl) throw new Error("サーバー設定エラー");

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { error } = await supabaseAdmin.auth.admin.deleteUser(user.id);

    if (error) {
        console.error("Delete User Error:", error);
        if (error.message.includes("violates foreign key constraint")) throw new Error("関連データが存在するため削除できません。");
        throw new Error("アカウント削除に失敗しました");
    }

    redirect("/login");
}