"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

// 招待リンク生成 (管理者が実行)
export async function createMemberInvite(teamId: string, memberIds: string[]) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");

  const token = crypto.randomUUID();

  const { error } = await supabase.from("member_invitations").insert({
    token,
    team_id: teamId,
    target_member_ids: memberIds,
    created_by: user.id,
  });

  if (error) {
    console.error("Invite Error:", error);
    throw new Error("招待リンクの生成に失敗しました");
  }

  return token;
}

// 招待受入 (保護者が実行)
export async function acceptMemberInvite(token: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // 1. 自分の家族IDを取得 (なければエラー)
  const { data: familyUser } = await supabase
    .from("family_users")
    .select("family_id")
    .eq("user_id", user.id)
    .single();

  if (!familyUser) {
    return { success: false, message: "家族アカウントがありません。先に作成してください。" };
  }

  // 2. 招待情報の検証
  const { data: invite } = await supabase
    .from("member_invitations")
    .select("*")
    .eq("token", token)
    .gt("expires_at", new Date().toISOString()) // 期限内
    .is("used_at", null) // 未使用
    .single();

  if (!invite) {
    return { success: false, message: "招待リンクが無効か、期限切れです。" };
  }

  // 3. メンバーを家族に紐付け (一括更新)
  // すでに他の家族に紐付いている場合は上書きするかエラーにするかですが、
  // ここでは「上書き」して救済する仕様にします。
  const { error } = await supabase
    .from("members")
    .update({ family_id: familyUser.family_id })
    .in("id", invite.target_member_ids);

  if (error) {
    console.error("Link Error:", error);
    return { success: false, message: "連携処理に失敗しました。" };
  }

  // 4. 招待を使用済みにする
  await supabase
    .from("member_invitations")
    .update({ used_at: new Date().toISOString() })
    .eq("id", invite.id);

  revalidatePath("/");
  return { success: true };
}