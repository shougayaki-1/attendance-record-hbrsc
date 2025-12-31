"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

// 家族名の変更
export async function updateFamilyName(formData: FormData) {
    const supabase = await createClient();
    const name = formData.get("name") as string;
    const familyId = formData.get("familyId") as string;

    const { error } = await supabase
        .from("families")
        .update({ name })
        .eq("id", familyId);

    if (error) throw new Error("更新に失敗しました");

    revalidatePath("/family/settings");
}

// 招待リンクの生成 (トークン発行)
export async function createInviteLink(familyId: string) {
    const supabase = await createClient();

    // ランダムなトークン生成 (簡易的にcryptoを使用)
    const token = crypto.randomUUID();

    // 有効期限24時間で保存
    const { error } = await supabase
        .from("family_invitations")
        .insert({
            family_id: familyId,
            token: token,
            // emailは指定せず、リンクを知っている人が入れる形式にする
        });

    if (error) throw new Error("招待リンクの生成に失敗しました");

    // トークンを返す
    return token;
}

// 招待の受入処理 (参加)
export async function joinFamily(token: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    // 1. トークンの有効性確認
    const { data: invite } = await supabase
        .from("family_invitations")
        .select("*")
        .eq("token", token)
        .gt("expires_at", new Date().toISOString()) // 期限切れでない
        .is("used_at", null) // 未使用
        .single();

    if (!invite) {
        return { success: false, message: "招待リンクが無効か、期限切れです。" };
    }

    // 2. 既に参加していないか確認
    const { data: existing } = await supabase
        .from("family_users")
        .select("*")
        .eq("family_id", invite.family_id)
        .eq("user_id", user.id)
        .single();

    if (existing) {
        return { success: false, message: "すでにこの家族に参加しています。" };
    }

    // 3. 参加登録
    const { error } = await supabase
        .from("family_users")
        .insert({
            family_id: invite.family_id,
            user_id: user.id
        });

    if (error) throw new Error("参加に失敗しました");

    // 4. 招待を使用済みにする
    await supabase
        .from("family_invitations")
        .update({ used_at: new Date().toISOString() })
        .eq("id", invite.id);

    revalidatePath("/");
    return { success: true };
}