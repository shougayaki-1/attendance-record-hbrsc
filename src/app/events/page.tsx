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

  const [{ data: adminRoles }, { data: familyMembers }] = await Promise.all([
    supabase.from("team_admins").select("team_id, role, teams(id, name)").eq("user_id", user.id),
    supabase.from("members").select("team_id, teams(id, name), family_users!inner(user_id)").eq("family_users.user_id", user.id)
  ]);

  const teamsMap = new Map();
  adminRoles?.forEach((t: any) => teamsMap.set(t.teams.id, t.teams));
  familyMembers?.forEach((m: any) => teamsMap.set(m.teams.id, m.teams));
  const myTeams = Array.from(teamsMap.values());
  const allTeamIds = Array.from(teamsMap.keys());

  let events: any[] = [];
  let calendarEvents: any[] = [];
  let totalCount = 0;

  if (allTeamIds.length > 0) {
    const start = (page - 1) * per_page;
    const end = start + per_page - 1;

    // 1. リスト表示用
    const listQuery = supabase
      .from("events")
      .select("*, teams(name, logo_url), attendances(status)", { count: "exact" })
      .in("team_id", allTeamIds)
      .order("start_at", { ascending: true })
      .range(start, end);

    // 2. カレンダーマーカー用 (過去1年 〜 未来1年 に制限)
    const oneYearLater = new Date();
    oneYearLater.setFullYear(oneYearLater.getFullYear() + 1);

    const oneYearAgo = new Date();
    oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);

    const calendarQuery = supabase
      .from("events")
      .select("id, start_at, team_id")
      .in("team_id", allTeamIds)
      .gte("start_at", oneYearAgo.toISOString()) // ★追加: 過去データの取得範囲を制限
      .lte("start_at", oneYearLater.toISOString());

    const [listRes, calendarRes] = await Promise.all([listQuery, calendarQuery]);

    events = listRes.data || [];
    totalCount = listRes.count || 0;
    calendarEvents = calendarRes.data || [];
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20 p-4 md:p-8">
      <div className="bg-white p-6 rounded-2xl shadow-soft border-0">
        <h1 className="text-2xl font-poppins font-extrabold text-slate-800">All Calendar</h1>
        <p className="text-slate-500 text-sm mt-1">所属チームのスケジュール</p>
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