import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { EventsClient } from "./events-client";

export default async function EventsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // 1. 所属チーム取得
  const { data: adminTeams } = await supabase.from("team_admins").select("team_id, teams(id, name)").eq("user_id", user.id);
  const { data: familyMembers } = await supabase.from("members").select("team_id, teams(id, name), family_users!inner(user_id)").eq("family_users.user_id", user.id);

  const teamsMap = new Map();
  adminTeams?.forEach((t: any) => teamsMap.set(t.teams.id, t.teams));
  familyMembers?.forEach((m: any) => teamsMap.set(m.teams.id, m.teams));

  const myTeams = Array.from(teamsMap.values());
  const teamIds = Array.from(teamsMap.keys());

  // 2. イベント取得 (前後月含む)
  const today = new Date();
  const startRange = new Date(today.getFullYear(), today.getMonth() - 1, 1).toISOString();
  const endRange = new Date(today.getFullYear(), today.getMonth() + 6, 1).toISOString();

  let events: any[] = [];
  if (teamIds.length > 0) {
    const { data } = await supabase
      .from("events")
      .select("*, teams(name, logo_url), attendances(status)")
      .in("team_id", teamIds)
      .gte("start_at", startRange)
      .lte("start_at", endRange)
      .order("start_at", { ascending: true });
    events = data || [];
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20">
      <div className="bg-white p-6 rounded-2xl shadow-soft border-0">
        <h1 className="text-2xl font-poppins font-extrabold text-slate-800">All Calendar</h1>
        <p className="text-slate-500 text-sm mt-1">
          所属している全てのチームのスケジュール
        </p>
      </div>
      <EventsClient events={events} teams={myTeams} />
    </div>
  );
}