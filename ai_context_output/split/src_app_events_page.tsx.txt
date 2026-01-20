import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { EventsClient } from "./events-client";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { EventWithTeam } from "@/types/app";
import { ATTENDANCE_STATUS, ROLES } from "@/lib/constants";
import { Role, hasRole } from "@/lib/permissions";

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

  // 家族メンバー（子供）を取得 (判定用に属性も取得)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let familyMembers: any[] = [];
  let familyTeamIds: string[] = [];
  if (familyUser) {
    const { data: members } = await supabase.from("members")
      .select("id, team_id, graduation_year, group_members(group_id)")
      .eq("family_id", familyUser.family_id);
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

  // 権限マップ作成
  const roleMap = new Map<string, Role>();
  ownedTeams?.forEach(t => roleMap.set(t.id, ROLES.OWNER));
  adminRoles?.forEach(a => roleMap.set(a.team_id, a.role as Role));

  // 管理権限を持つチームID
  const manageableTeamIds = new Set(
    Array.from(roleMap.entries())
      .filter(([_, role]) => hasRole(role, 'manager')) // eslint-disable-line @typescript-eslint/no-unused-vars
      .map(([id]) => id)
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let events: any[] = [];
  let calendarEvents: Partial<EventWithTeam>[] = [];
  let totalCount = 0;
  let myTeams: { id: string; name: string }[] = [];

  if (allTeamIds.length > 0) {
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

    // 1. リスト表示用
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
      .select("id, start_at, team_id, scheduled_at, target_grad_years, target_group_ids")
      .in("team_id", allTeamIds)
      .gte("start_at", oneYearAgo.toISOString())
      .lte("start_at", oneYearLater.toISOString());

    const [listRes, calendarRes] = await Promise.all([listQuery, calendarQuery]);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rawEvents = listRes.data || [];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rawCalendarEvents = calendarRes.data || [];
    totalCount = listRes.count || 0;

    const now = new Date();

    // 共通フィルタリングロジック
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const isVisibleEvent = (event: any) => {
      // 1. 管理者権限(Manager以上)なら予約投稿も含めて表示
      if (manageableTeamIds.has(event.team_id)) return true;

      // 2. 予約投稿チェック (一般ユーザーは未来の予約投稿不可)
      if (event.scheduled_at && new Date(event.scheduled_at) > now) return false;

      // 3. スタッフ権限(Coach)ならターゲットに関わらず表示
      const role = roleMap.get(event.team_id);
      if (role && hasRole(role, 'coach')) return true;

      // 4. ターゲットチェック
      const hasGradTarget = event.target_grad_years && event.target_grad_years.length > 0;
      const hasGroupTarget = event.target_group_ids && event.target_group_ids.length > 0;

      // ターゲット指定がないなら全員表示
      if (!hasGradTarget && !hasGroupTarget) return true;

      // 自分の子供が対象に含まれているかチェック
      const myChildren = familyMembers.filter(m => m.team_id === event.team_id);

      return myChildren.some(child => {
        const isGradMatch = hasGradTarget && event.target_grad_years.includes(child.graduation_year || 0);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const isGroupMatch = hasGroupTarget && child.group_members?.some((gm: any) => event.target_group_ids.includes(gm.group_id));
        return isGradMatch || isGroupMatch;
      });
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    events = rawEvents.map((e: any) => {
      const teamData = Array.isArray(e.teams) ? e.teams[0] : e.teams;

      // このイベントのチームに所属している自分の子供を特定
      const targetChildren = familyMembers.filter(m => {
        if (m.team_id !== e.team_id) return false;
        // イベントのターゲット条件に合致するか
        if ((!e.target_grad_years || e.target_grad_years.length === 0) &&
          (!e.target_group_ids || e.target_group_ids.length === 0)) {
          return true;
        }
        const isGradMatch = e.target_grad_years?.includes(m.graduation_year || 0);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const isGroupMatch = m.group_members?.some((gm: any) => e.target_group_ids?.includes(gm.group_id));
        return isGradMatch || isGroupMatch;
      });

      const required = targetChildren.length;
      let completed = 0;

      if (required > 0) {
        const childIds = new Set(targetChildren.map(c => c.id));
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const myResponses = e.attendances.filter((a: any) =>
          childIds.has(a.member_id) && a.status !== ATTENDANCE_STATUS.UNDECIDED
        );
        completed = myResponses.length;
      }

      return {
        ...e,
        teams: teamData ? { name: teamData.name, logo_url: teamData.logo_url } : null,
        attendances: e.attendances || [],
        myAttendance: { required, completed }
      };
    }).filter(isVisibleEvent);

    calendarEvents = rawCalendarEvents.filter(isVisibleEvent);
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20 p-4 md:p-8">
      <div className="bg-white p-6 rounded-2xl shadow-soft border-0">
        <h1 className="text-2xl font-poppins font-extrabold text-slate-800">全ての予定</h1>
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