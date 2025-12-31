"use server";

import { createClient } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";

export async function deleteAccount() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("ログインしていません");
  }

  // ★追加: 事前チェック
  // 自分がオーナーのチームがあるか確認
  const { count: ownedTeams } = await supabase
    .from("teams")
    .select("*", { count: 'exact', head: true })
    .eq("owner_id", user.id);

  if (ownedTeams && ownedTeams > 0) {
    throw new Error(`あなたは ${ownedTeams} 個のチームのオーナーです。退会する前に、チームを削除するか、設定画面からオーナー権限を他の管理者に譲渡してください。`);
  }

  // 自分がオーナーの家族があるか確認 (メンバーが自分一人の場合は削除OKとするロジックもアリですが、今回は安全側に倒します)
  const { count: ownedFamilies } = await supabase
    .from("families")
    .select("*", { count: 'exact', head: true })
    .eq("owner_id", user.id);

  if (ownedFamilies && ownedFamilies > 0) {
     // 家族の処理: メンバーが自分だけなら家族ごと消す、などのロジックをここで組むことも可能です。
     // 今回は手動削除を促します。
     throw new Error("あなたは家族グループの管理者です。退会する前に家族設定からグループを削除してください。");
  }

  // --- 削除実行 ---
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  if (!serviceRoleKey || !supabaseUrl) {
    throw new Error("サーバー設定エラー");
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { error } = await supabaseAdmin.auth.admin.deleteUser(user.id);

  if (error) {
    console.error("Delete User Error:", error);
    // DBのRESTRICT制約に引っかかった場合のエラー
    if (error.message.includes("violates foreign key constraint")) {
      throw new Error("管理しているチームまたは家族データが存在するため削除できません。");
    }
    throw new Error("アカウント削除に失敗しました");
  }

  redirect("/login");
}