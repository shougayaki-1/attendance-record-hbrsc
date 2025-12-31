import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { EventsClient } from "./events-client";
import { PaginationControls } from "@/components/ui/pagination-controls"; // ★追加

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // 1. パラメータ取得
  const params = await searchParams;
  const page = typeof params.page === "string" ? Number(params.page) : 1;
  const per_page = typeof params.per_page === "string" ? Number(params.per_page) : 10;

  // 2. 所属チーム取得
  const { data: adminRoles } = await supabase.from("team_admins").select("team_id, teams(id, name)").eq("user_id", user.id);
  const { data: familyMembers } = await supabase.from("members").select("team_id, teams(id, name), family_users!inner(user_id)").eq("family_users.user_id", user.id);

  const teamsMap = new Map();
  adminRoles?.forEach((t: any) => teamsMap.set(t.teams.id, t.teams));
  familyMembers?.forEach((m: any) => teamsMap.set(m.teams.id, m.teams));

  const myTeams = Array.from(teamsMap.values());
  const teamIds = Array.from(teamsMap.keys());

  // 3. イベント取得 (ページネーション対応)
  // 全体の件数を取得するためのクエリと、データを取得するクエリを分けます
  let events: any[] = [];
  let totalCount = 0;

  // 今日の日付を取得（過去のイベントもページ送りで見れるようにするため、範囲制限を緩和または削除しても良いですが、
  // ここでは「今日以降」という条件を維持しつつページングします）
  const today = new Date();
  const startRange = new Date(today.getFullYear(), today.getMonth() - 1, 1).toISOString(); // 1ヶ月前から

  if (teamIds.length > 0) {
    // ページネーション計算
    const start = (page - 1) * per_page;
    const end = start + per_page - 1;

    const query = supabase
      .from("events")
      .select("*, teams(name, logo_url), attendances(status)", { count: "exact" }) // countを取得
      .in("team_id", teamIds)
      .gte("start_at", startRange) // 表示範囲（必要に応じて調整）
      .order("start_at", { ascending: true })
      .range(start, end); // ★範囲指定

    const { data, count } = await query;
    events = data || [];
    totalCount = count || 0;
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20 p-4 md:p-8">
      <div className="bg-white p-6 rounded-2xl shadow-soft border-0">
        <h1 className="text-2xl font-poppins font-extrabold text-slate-800">All Calendar</h1>
        <p className="text-slate-500 text-sm mt-1">
          所属している全てのチームのスケジュール
        </p>
      </div>

      {/* イベントリスト */}
      <EventsClient events={events} teams={myTeams} />

      {/* ★ページネーションコントロール */}
      <PaginationControls
        hasNextPage={totalCount > page * per_page}
        hasPrevPage={page > 1}
        totalCount={totalCount}
      />
    </div>
  );
}