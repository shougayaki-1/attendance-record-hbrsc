"use server";

import { createClient } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Database } from "@/types/supabase";

export async function deleteAccount() {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) throw new Error("ログインしていません");

    // 1. オーナーとなっているチームがあるか確認
    const { count: ownedTeams } = await supabase
        .from("teams")
        .select("*", { count: 'exact', head: true })
        .eq("owner_id", user.id);

    if (ownedTeams && ownedTeams > 0) {
        throw new Error(`あなたは ${ownedTeams} 個のチームのオーナーです。退会する前にチームを削除するか権限を譲渡してください。`);
    }

    // 2. 家族グループの管理者か確認
    const { count: ownedFamilies } = await supabase
        .from("families")
        .select("*", { count: 'exact', head: true })
        .eq("owner_id", user.id);

    if (ownedFamilies && ownedFamilies > 0) {
        throw new Error("あなたは家族グループの管理者です。退会する前に家族設定からグループを削除してください。");
    }

    // 3. プロフィール画像の削除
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

    // 4. ユーザー削除 (Admin API使用)
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

    if (!serviceRoleKey || !supabaseUrl) throw new Error("サーバー設定エラー: 環境変数が不足しています");

    const supabaseAdmin = createClient<Database>(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false }
    });

    const { error } = await supabaseAdmin.auth.admin.deleteUser(user.id);

    if (error) {
        console.error("Delete user error:", error);
        if (error.message.includes("violates foreign key constraint")) {
            throw new Error("関連データが存在するため削除できません。管理者にお問い合わせください。");
        }
        throw new Error("アカウント削除に失敗しました: " + error.message);
    }

    redirect("/login");
}

export async function regenerateCalendarToken() {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Unauthorized");

    const newToken = crypto.randomUUID();
    const { error } = await supabase
        .from("profiles")
        .update({ calendar_token: newToken })
        .eq("id", user.id);

    if (error) throw new Error("トークンの更新に失敗しました");

    revalidatePath("/profile");
    return { success: true, token: newToken };
}

// ★追加: 自分のメールアドレス宛の招待を取得する
export async function getMyInvitations() {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !user.email) return [];

    // member_invitations から email が一致する有効なものを取得
    // team情報も取得して表示用にする
    const { data } = await supabase
        .from("member_invitations")
        .select("*, teams(name)")
        .eq("email", user.email)
        .gt("expires_at", new Date().toISOString())
        .is("used_at", null);

    return data || [];
}