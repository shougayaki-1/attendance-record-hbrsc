import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { EventsClient } from "./events-client";

export default async function EventsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // 1. 関わっているチームIDを収集 (Admin + Family)
  const { data: adminTeams } = await supabase
    .from("team_admins")
    .select("team_id, teams(id, name)")
    .eq("user_id", user.id);
  
  const { data: familyMembers } = await supabase
    .from("members")
    .select("team_id, teams(id, name), family_users!inner(user_id)")
    .eq("family_users.user_id", user.id);

  // チームリスト (フィルタ用)
  const teamsMap = new Map();
  adminTeams?.forEach((t: any) => teamsMap.set(t.teams.id, t.teams));
  familyMembers?.forEach((m: any) => teamsMap.set(m.teams.id, m.teams));
  
  const myTeams = Array.from(teamsMap.values());
  const teamIds = Array.from(teamsMap.keys());

  // 2. イベントデータ取得
  // 期間: 先月1日 〜 半年後まで (データ量が多すぎないように制限)
  const today = new Date();
  const startRange = new Date(today.getFullYear(), today.getMonth() - 1, 1).toISOString();
  const endRange = new Date(today.getFullYear(), today.getMonth() + 6, 1).toISOString();

  let events: any[] = [];
  if (teamIds.length > 0) {
    const { data } = await supabase
      .from("events")
      .select("*, teams(name)")
      .in("team_id", teamIds)
      .gte("start_at", startRange)
      .lte("start_at", endRange)
      .order("start_at", { ascending: true });
    
    events = data || [];
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">All Events</h1>
        <p className="text-gray-500 text-sm">
          登録されている全てのチームの予定一覧
        </p>
      </div>

      <EventsClient events={events} teams={myTeams} />
    </div>
  );
}