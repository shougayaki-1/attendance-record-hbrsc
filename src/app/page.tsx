import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { CalendarDays, Bell, ArrowRight, Clock, MapPin, Plus, UserPlus, Sparkles } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AnnouncementCard } from "@/components/announcement-card";
import { AttendanceToggle } from "@/app/family/attendance-toggle";
import { ClaimMemberDialog } from "@/app/family/claim-dialog";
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

  if (allTeamIds.length === 0) {
    return (
      <div className="max-w-4xl mx-auto py-20 px-4 text-center">
        <div className="bg-white p-12 rounded-[2.5rem] shadow-soft border border-slate-100 space-y-8">
          <Sparkles className="h-16 w-16 text-primary mx-auto" />
          <h1 className="text-3xl font-extrabold">Welcome to Attendance!</h1>
          <p className="text-slate-500 max-w-md mx-auto">チームの活動、出欠確認、連絡事項をすべて一箇所で管理。まずは参加しましょう。</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
            <Button asChild size="lg" className="rounded-xl font-bold h-14"><Link href="/teams/create"><Plus className="mr-2" /> チームを作成</Link></Button>
            <ClaimMemberDialog><Button variant="outline" size="lg" className="rounded-xl font-bold h-14"><UserPlus className="mr-2" /> 子供を登録</Button></ClaimMemberDialog>
          </div>
        </div>
      </div>
    );
  }

  const now = new Date();

  // イベントとお知らせも個別に取得
  const eventsRes = await supabase
    .from("events")
    .select("*, teams(name), attendances(status)")
    .in("team_id", allTeamIds)
    .gte("start_at", now.toISOString())
    .order("start_at", { ascending: true })
    .limit(5);

  const announcementsRes = await supabase
    .from("announcements")
    .select("*, teams(name, logo_url), announcement_reads(user_id)")
    .in("team_id", allTeamIds)
    .order("created_at", { ascending: false })
    .limit(5);

  // 型変換
  const events: EventWithTeam[] = (eventsRes.data || []).map(e => {
    const team = Array.isArray(e.teams) ? e.teams[0] : e.teams;
    return {
      ...e,
      teams: team ? { name: team.name, logo_url: null } : null,
      attendances: e.attendances || []
    };
  });

  const announcements: AnnouncementWithTeam[] = (announcementsRes.data || []).map(a => {
    const team = Array.isArray(a.teams) ? a.teams[0] : a.teams;
    return {
      ...a,
      teams: team ? { name: team.name, logo_url: team.logo_url } : null,
      announcement_reads: a.announcement_reads || []
    };
  });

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
              {familyMembers.filter((m: any) => m.team_id === event.team_id).map((child: any) => (
                <div key={child.id} className="bg-slate-50/80 p-4 border-t space-y-2">
                  <span className="text-xs font-bold text-slate-600">{child.name}の出欠</span>
                  <AttendanceToggle eventId={event.id} memberId={child.id} initialStatus="undecided" initialNote="" />
                </div>
              ))}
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