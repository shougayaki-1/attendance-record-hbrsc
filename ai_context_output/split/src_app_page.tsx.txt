import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { CalendarDays, Bell, ArrowRight, Clock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AnnouncementCard } from "@/components/announcement-card";
import { AttendanceToggle } from "@/app/family/attendance-toggle";
import { formatJst } from "@/lib/date-utils";
import { EventWithTeam, AnnouncementWithTeam } from "@/types/app";

export default async function OverviewPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // 直列実行に変更して型推論を安定させる
  const { data: adminRoles } = await supabase.from("team_admins").select("team_id, role").eq("user_id", user.id);
  const { data: familyUser } = await supabase.from("family_users").select("family_id").eq("user_id", user.id).single();
  const { data: ownedTeams } = await supabase.from("teams").select("id").eq("owner_id", user.id);

  let familyMembers: any[] = [];
  if (familyUser) {
    const { data } = await supabase.from("members").select("id, name, team_id, avatar_url").eq("family_id", familyUser.family_id);
    familyMembers = data || [];
  }

  const allTeamIds = Array.from(new Set([
    ...(adminRoles?.map(r => r.team_id) || []),
    ...familyMembers.map(m => m.team_id),
    ...(ownedTeams?.map(t => t.id) || [])
  ]));

  // ★修正: チーム未所属の場合はOnboardingへリダイレクト
  if (allTeamIds.length === 0) {
    redirect("/onboarding");
  }

  // 管理権限を持つチームIDを特定（予約投稿の表示可否判定用）
  const manageableTeamIds = new Set([
    ...(ownedTeams?.map((t) => t.id) || []),
    ...(adminRoles?.filter((r) => ['admin', 'manager', 'owner'].includes(r.role)).map((r) => r.team_id) || [])
  ]);

  const now = new Date();

  // イベントとお知らせも個別に取得
  const eventsRes = await supabase
    .from("events")
    .select("*, teams(name), attendances(status)")
    .in("team_id", allTeamIds)
    .gte("start_at", now.toISOString())
    .order("start_at", { ascending: true })
    .limit(10);

  const announcementsRes = await supabase
    .from("announcements")
    .select("*, teams(name, logo_url), announcement_reads(user_id)")
    .in("team_id", allTeamIds)
    .order("created_at", { ascending: false })
    .limit(10);

  // 型変換とフィルタリング
  const events: EventWithTeam[] = (eventsRes.data || [])
    .map(e => {
      const team = Array.isArray(e.teams) ? e.teams[0] : e.teams;
      return {
        ...e,
        teams: team ? { name: team.name, logo_url: null } : null,
        attendances: e.attendances || []
      };
    })
    .filter(e => {
      // 管理権限があれば全て表示
      if (manageableTeamIds.has(e.team_id)) return true;
      // 予約日時が未来なら非表示
      if (e.scheduled_at && new Date(e.scheduled_at) > now) return false;
      return true;
    })
    .slice(0, 5);

  const announcements: AnnouncementWithTeam[] = (announcementsRes.data || [])
    .map(a => {
      const team = Array.isArray(a.teams) ? a.teams[0] : a.teams;
      return {
        ...a,
        teams: team ? { name: team.name, logo_url: team.logo_url } : null,
        announcement_reads: a.announcement_reads || []
      };
    })
    .filter(a => {
      // ★追加: 既読済みなら非表示
      const isRead = a.announcement_reads.some(r => r.user_id === user.id);
      if (isRead) return false;

      // 管理権限があれば全て表示
      if (manageableTeamIds.has(a.team_id)) return true;
      // 予約日時が未来なら非表示
      if (a.scheduled_at && new Date(a.scheduled_at) > now) return false;
      return true;
    })
    .slice(0, 5);

  // 表示するイベントに関連する、自分の子供の出欠情報を取得
  const eventIds = events.map(e => e.id);
  const familyMemberIds = familyMembers.map(m => m.id);

  let myAttendances: any[] = [];
  if (eventIds.length > 0 && familyMemberIds.length > 0) {
    const { data } = await supabase
      .from("attendances")
      .select("event_id, member_id, status, note")
      .in("event_id", eventIds)
      .in("member_id", familyMemberIds);
    myAttendances = data || [];
  }

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-24 p-4 md:p-8">
      <h1 className="text-3xl font-extrabold text-slate-800">Overview</h1>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold flex items-center gap-2"><CalendarDays className="text-primary" /> スケジュール</h2>
            <Button variant="link" asChild className="text-primary font-bold"><Link href="/events">すべて見る <ArrowRight size={16} /></Link></Button>
          </div>
          {events && events.length > 0 ? events.map((event) => (
            <Card key={event.id} className="border-0 shadow-soft rounded-3xl overflow-hidden bg-white">
              <Link href={`/events/${event.id}`} className="block p-5 hover:bg-slate-50 transition-colors">
                <div className="flex gap-4 items-center">
                  <div className="w-14 h-14 bg-primary-light rounded-2xl flex flex-col items-center justify-center text-primary flex-shrink-0 border border-blue-100">
                    <span className="text-sm font-bold">{formatJst(event.start_at, "M/d")}</span>
                    <span className="text-[10px] font-bold opacity-70">{formatJst(event.start_at, "E")}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <h3 className="font-bold text-slate-800 truncate">{event.title}</h3>
                      <Badge variant="outline" className="text-[9px] font-bold">{event.teams?.name}</Badge>
                    </div>
                    <div className="text-xs text-slate-400"><Clock size={12} className="inline mr-1" />{formatJst(event.start_at, "HH:mm")}</div>
                  </div>
                </div>
              </Link>
              {familyMembers.filter((m: any) => m.team_id === event.team_id).map((child: any) => {
                const att = myAttendances.find(a => a.event_id === event.id && a.member_id === child.id);
                const status = att?.status || "undecided";
                const note = att?.note || "";

                return (
                  <div key={child.id} className="bg-slate-50/80 p-4 border-t space-y-2">
                    <span className="text-xs font-bold text-slate-600">{child.name}の出欠</span>
                    <AttendanceToggle
                      eventId={event.id}
                      memberId={child.id}
                      initialStatus={status}
                      initialNote={note}
                    />
                  </div>
                );
              })}
            </Card>
          )) : <div className="p-10 bg-white rounded-3xl border-2 border-dashed text-center text-slate-400">予定はありません</div>}
        </section>

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold flex items-center gap-2"><Bell className="text-orange-500" /> お知らせ</h2>
            <Button variant="link" asChild className="text-primary font-bold"><Link href="/information">すべて見る <ArrowRight size={16} /></Link></Button>
          </div>
          <div className="space-y-3">
            {announcements?.map((info) => (
              <AnnouncementCard key={info.id} announcement={info} currentUserId={user.id} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}