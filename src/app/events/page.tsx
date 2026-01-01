import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { EventsClient } from "./events-client";
import { PaginationControls } from "@/components/ui/pagination-controls";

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

  // 権限情報の取得
  const [{ data: adminRoles }, { data: familyMembers }] = await Promise.all([
    supabase.from("team_admins").select("team_id, role, teams(id, name, owner_id)").eq("user_id", user.id),
    supabase.from("members").select("team_id, teams(id, name, owner_id), family_users!inner(user_id)").eq("family_users.user_id", user.id)
  ]);

  const teamsMap = new Map();
  const manageableTeamIds = new Set<string>();

  // 管理者ロールを持つチームを特定
  adminRoles?.forEach((t: any) => {
    teamsMap.set(t.teams.id, t.teams);
    if (['admin', 'manager'].includes(t.role)) {
      manageableTeamIds.add(t.team_id);
    }
  });

  // 家族メンバーとして所属するチームを特定 & オーナー権限チェック
  familyMembers?.forEach((m: any) => {
    teamsMap.set(m.teams.id, m.teams);
    if (m.teams.owner_id === user.id) {
      manageableTeamIds.add(m.team_id);
    }
  });

  // adminRolesに含まれるチームでもオーナーである可能性があるため再確認
  adminRoles?.forEach((t: any) => {
    if (t.teams.owner_id === user.id) {
      manageableTeamIds.add(t.team_id);
    }
  });

  const myTeams = Array.from(teamsMap.values());
  const allTeamIds = Array.from(teamsMap.keys());

  let events: any[] = [];
  let calendarEvents: any[] = [];
  let totalCount = 0;

  if (allTeamIds.length > 0) {
    const start = (page - 1) * per_page;
    const end = start + per_page - 1;

    // ★修正: リスト表示は「今日以降」のイベントを対象にする
    const today = new Date();
    today.setHours(0, 0, 0, 0); // 今日の0時

    // 1. リスト表示用
    const listQuery = supabase
      .from("events")
      .select("*, teams(name, logo_url), attendances(status)", { count: "exact" })
      .in("team_id", allTeamIds)
      .gte("start_at", today.toISOString()) // 今日以降
      .order("start_at", { ascending: true })
      .range(start, end);

    // 2. カレンダーマーカー用 (過去1年 〜 未来1年)
    const oneYearLater = new Date();
    oneYearLater.setFullYear(oneYearLater.getFullYear() + 1);

    const oneYearAgo = new Date();
    oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);

    const calendarQuery = supabase
      .from("events")
      .select("id, start_at, team_id, scheduled_at")
      .in("team_id", allTeamIds)
      .gte("start_at", oneYearAgo.toISOString())
      .lte("start_at", oneYearLater.toISOString());

    const [listRes, calendarRes] = await Promise.all([listQuery, calendarQuery]);

    const rawEvents = listRes.data || [];
    const rawCalendarEvents = calendarRes.data || [];
    totalCount = listRes.count || 0;

    // 予約投稿のフィルタリング
    const now = new Date();
    events = rawEvents.filter(event => {
      if (manageableTeamIds.has(event.team_id)) return true;
      if (event.scheduled_at && new Date(event.scheduled_at) > now) return false;
      return true;
    });

    calendarEvents = rawCalendarEvents.filter(event => {
      if (manageableTeamIds.has(event.team_id)) return true;
      if (event.scheduled_at && new Date(event.scheduled_at) > now) return false;
      return true;
    });
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20 p-4 md:p-8">
      <div className="bg-white p-6 rounded-2xl shadow-soft border-0">
        <h1 className="text-2xl font-poppins font-extrabold text-slate-800">All Calendar</h1>
        <p className="text-slate-500 text-sm mt-1">今後のスケジュール</p>
      </div>

      <EventsClient
        events={events}
        calendarEvents={calendarEvents}
        teams={myTeams}
      />

      <PaginationControls
        hasNextPage={totalCount > page * per_page}
        hasPrevPage={page > 1}
        totalCount={totalCount}
      />
    </div>
  );
}