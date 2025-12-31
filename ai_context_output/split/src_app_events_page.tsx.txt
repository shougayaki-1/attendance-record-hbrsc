import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { EventsClient } from "./events-client";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { Role } from "@/lib/permissions";

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const params = await searchParams;
  const page = typeof params.page === "string" ? Number(params.page) : 1;
  const per_page = typeof params.per_page === "string" ? Number(params.per_page) : 10;

  // 1. 所属チームと権限を取得
  const [{ data: adminRoles }, { data: familyMembers }] = await Promise.all([
    supabase.from("team_admins").select("team_id, role, teams(id, name)").eq("user_id", user.id),
    supabase.from("members").select("team_id, teams(id, name), family_users!inner(user_id)").eq("family_users.user_id", user.id)
  ]);

  const manageableTeamIds = adminRoles
    ?.filter((r: any) => ['owner', 'admin', 'manager'].includes(r.role))
    .map((r: any) => r.team_id) || [];

  const teamsMap = new Map();
  adminRoles?.forEach((t: any) => teamsMap.set(t.teams.id, t.teams));
  familyMembers?.forEach((m: any) => teamsMap.set(m.teams.id, m.teams));
  const myTeams = Array.from(teamsMap.values());
  const allTeamIds = Array.from(teamsMap.keys());

  let events: any[] = [];
  let totalCount = 0;

  if (allTeamIds.length > 0) {
    const start = (page - 1) * per_page;
    const end = start + per_page - 1;
    const now = new Date().toISOString();

    let query = supabase
      .from("events")
      .select("*, teams(name, logo_url), attendances(status)", { count: "exact" })
      .in("team_id", allTeamIds)
      .order("start_at", { ascending: true })
      .range(start, end);

    // 管理権限がない場合のみ、公開済みのものに絞る
    // (特定のチームのマネージャーならそのチームの予約分は見れるべきだが、
    //  一覧画面のクエリを簡略化するため「1つでも管理権限があれば表示」または「一律フィルタ」にする。
    //  ここではより安全な「管理チーム以外は未来日を消す」ロジックを採用)
    if (manageableTeamIds.length < allTeamIds.length) {
      // 自分が管理者でないチームのIDリスト
      const guestTeamIds = allTeamIds.filter(id => !manageableTeamIds.includes(id));

      // guestTeamIdsに含まれるチームのイベントは、scheduled_at <= now である必要がある
      // scheduled_atがnull（即時）または過去のものを表示
      query = query.or(`scheduled_at.lte.${now},scheduled_at.is.null`);
    }

    const { data, count } = await query;
    events = data || [];
    totalCount = count || 0;
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20 p-4 md:p-8">
      <div className="bg-white p-6 rounded-2xl shadow-soft border-0">
        <h1 className="text-2xl font-poppins font-extrabold text-slate-800">All Calendar</h1>
        <p className="text-slate-500 text-sm mt-1">所属チームのスケジュール</p>
      </div>

      <EventsClient events={events} teams={myTeams} />

      <PaginationControls
        hasNextPage={totalCount > page * per_page}
        hasPrevPage={page > 1}
        totalCount={totalCount}
      />
    </div>
  );
}