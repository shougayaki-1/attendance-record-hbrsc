import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { EventsClient } from "./events-client";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { EventWithTeam } from "@/types/app";
import { ATTENDANCE_STATUS } from "@/lib/constants";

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

  // 1. 権限と家族情報の取得
  const { data: adminRoles } = await supabase.from("team_admins").select("team_id, role").eq("user_id", user.id);
  const { data: familyUser } = await supabase.from("family_users").select("family_id").eq("user_id", user.id).single();
  const { data: ownedTeams } = await supabase.from("teams").select("id").eq("owner_id", user.id);

  // 家族メンバー（子供）を取得
  let familyMembers: { id: string; team_id: string }[] = [];
  let familyTeamIds: string[] = [];
  if (familyUser) {
    const { data: members } = await supabase.from("members").select("id, team_id").eq("family_id", familyUser.family_id);
    if (members) {
      familyMembers = members;
      familyTeamIds = members.map((m) => m.team_id);
    }
  }

  // 全ての関連チームID
  const allTeamIds = Array.from(new Set([
    ...(adminRoles?.map((r) => r.team_id) || []),
    ...familyTeamIds,
    ...(ownedTeams?.map((t) => t.id) || [])
  ]));

  // 管理権限を持つチームID
  const manageableTeamIds = new Set([
    ...(ownedTeams?.map((t) => t.id) || []),
    ...(adminRoles?.filter((r) => ['admin', 'manager'].includes(r.role)).map((r) => r.team_id) || [])
  ]);

  let events: any[] = []; // 後で型付与
  let calendarEvents: Partial<EventWithTeam>[] = [];
  let totalCount = 0;
  let myTeams: { id: string; name: string }[] = [];

  if (allTeamIds.length > 0) {
    // チーム情報の取得
    const { data: teamsData } = await supabase
      .from("teams")
      .select("id, name")
      .in("id", allTeamIds)
      .order("name");
    myTeams = teamsData || [];

    const start = (page - 1) * per_page;
    const end = start + per_page - 1;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // 1. リスト表示用 (attendancesにmember_idを含めて取得)
    const listQuery = supabase
      .from("events")
      .select("*, teams(name, logo_url), attendances(status, member_id)", { count: "exact" })
      .in("team_id", allTeamIds)
      .gte("start_at", today.toISOString())
      .order("start_at", { ascending: true })
      .range(start, end);

    // 2. カレンダーマーカー用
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

    const now = new Date();

    events = rawEvents.map((e: any) => {
      const teamData = Array.isArray(e.teams) ? e.teams[0] : e.teams;

      // ★追加: 自分の家族の出欠状況を集計
      // このイベントのチームに所属している自分の子供を特定
      const targetChildren = familyMembers.filter(m => m.team_id === e.team_id);
      const required = targetChildren.length;
      let completed = 0;

      if (required > 0) {
        // イベントの全出欠データから、自分の子供の回答済みデータをカウント
        // undecided 以外を「回答済み」とみなす
        const childIds = new Set(targetChildren.map(c => c.id));
        const myResponses = e.attendances.filter((a: any) =>
          childIds.has(a.member_id) && a.status !== ATTENDANCE_STATUS.UNDECIDED
        );
        completed = myResponses.length;
      }

      return {
        ...e,
        teams: teamData ? { name: teamData.name, logo_url: teamData.logo_url } : null,
        attendances: e.attendances || [],
        myAttendance: { required, completed } // 集計結果を付与
      };
    }).filter(event => {
      if (manageableTeamIds.has(event.team_id)) return true;
      if (event.scheduled_at && new Date(event.scheduled_at) > now) return false;
      return true;
    });

    calendarEvents = rawCalendarEvents.filter((event: any) => {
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