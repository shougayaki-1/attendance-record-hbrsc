import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { format } from "date-fns";
import { ja } from "date-fns/locale";
import { CalendarDays, Bell, ArrowRight, Clock, MapPin, Plus, Users, UserPlus } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { AnnouncementCard } from "@/components/announcement-card";
import { AttendanceToggle } from "@/app/family/attendance-toggle";
import { ClaimMemberDialog } from "@/app/family/claim-dialog"; // ★追加

export default async function OverviewPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // ... (所属チーム取得ロジックは変更なし) ...
  const { data: adminRoles } = await supabase.from("team_admins").select("team_id").eq("user_id", user.id);
  const { data: familyUser } = await supabase.from("family_users").select("family_id").eq("user_id", user.id).single();
  const adminTeamIds = new Set(adminRoles?.map((r: any) => r.team_id));

  let familyMembers: any[] = [];
  if (familyUser) {
    const { data } = await supabase.from("members").select("id, name, team_id, avatar_url").eq("family_id", familyUser.family_id);
    familyMembers = data || [];
  }

  const allTeamIds = Array.from(new Set([
    ...Array.from(adminTeamIds),
    ...familyMembers.map(m => m.team_id)
  ]));

  // ★修正: オンボーディング画面
  if (allTeamIds.length === 0) {
    return (
      <div className="max-w-3xl mx-auto py-20 px-4 text-center">
        <div className="bg-white p-8 rounded-3xl shadow-soft border border-slate-100">
          <div className="bg-primary/10 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
            <Users className="h-10 w-10 text-primary" />
          </div>
          <h1 className="text-2xl md:text-3xl font-poppins font-extrabold text-slate-800 mb-4">
            Welcome to Attendance!
          </h1>
          <p className="text-slate-600 mb-8 leading-relaxed max-w-md mx-auto">
            まだチームに参加していません。<br />
            自分で新しいチームを作成するか、<br />
            管理者から招待コードを受け取って連携してください。
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button asChild className="h-12 rounded-xl bg-primary hover:bg-primary/90 font-bold shadow-lg px-8 text-base">
              <Link href="/teams/create">
                <Plus className="mr-2 h-5 w-5" /> チームを作成する
              </Link>
            </Button>

            {/* ★修正: ページ遷移せず、ここでダイアログを開く */}
            <ClaimMemberDialog>
              <Button variant="outline" className="h-12 rounded-xl border-slate-200 text-slate-600 font-bold px-8 text-base bg-white hover:bg-slate-50">
                <UserPlus className="mr-2 h-5 w-5" /> 子供の連携コードを入力
              </Button>
            </ClaimMemberDialog>
          </div>
        </div>
      </div>
    );
  }

  // ... (以下、通常表示は変更なし) ...
  // 2. 直近のイベント (7日以内)
  let recentEvents: any[] = [];
  let myAttendances: any[] = [];

  if (allTeamIds.length > 0) {
    const now = new Date().toISOString();
    const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const { data } = await supabase
      .from("events")
      .select("*, teams(name, logo_url)")
      .in("team_id", allTeamIds)
      .gte("start_at", now)
      .lte("start_at", nextWeek)
      .order("start_at", { ascending: true })
      .limit(5);
    recentEvents = data || [];

    if (recentEvents.length > 0 && familyMembers.length > 0) {
      const { data: atts } = await supabase
        .from("attendances")
        .select("*")
        .in("member_id", familyMembers.map(m => m.id))
        .in("event_id", recentEvents.map(e => e.id));
      myAttendances = atts || [];
    }
  }

  // 3. 未読のお知らせ
  let unreadAnnouncements: any[] = [];
  if (allTeamIds.length > 0) {
    const { data } = await supabase
      .from("announcements")
      .select("*, teams(name, logo_url), announcement_reads(user_id)")
      .in("team_id", allTeamIds)
      .order("scheduled_at", { ascending: false })
      .limit(15);

    const now = new Date();

    unreadAnnouncements = data?.filter((a: any) => {
      const isRead = a.announcement_reads.some((r: any) => r.user_id === user.id);
      if (isRead) return false;
      if (adminTeamIds.has(a.team_id)) return true;
      const scheduledDate = a.scheduled_at ? new Date(a.scheduled_at) : new Date(a.created_at);
      return scheduledDate <= now;
    }).slice(0, 5) || [];
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-20 p-4 md:p-8">

      {/* ヒーローヘッダー */}
      <div className="bg-primary/5 p-6 rounded-2xl border border-primary/10">
        <h1 className="text-2xl font-poppins font-extrabold text-primary">Overview</h1>
        <p className="text-slate-600 text-sm mt-1">
          ようこそ。直近の予定と未読のお知らせを確認できます。
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* イベントセクション */}
        <section className="space-y-4 w-full">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-lg font-bold text-slate-700 flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-primary" />
              Upcoming Events
            </h2>
            <Link href="/events" className="text-xs font-bold text-primary hover:underline flex items-center">
              View all <ArrowRight className="h-3 w-3 ml-1" />
            </Link>
          </div>

          {recentEvents.length > 0 ? (
            <div className="space-y-4">
              {recentEvents.map(event => {
                const myChildren = familyMembers.filter(m => m.team_id === event.team_id);
                return (
                  <Card key={event.id} className="border-0 shadow-soft rounded-xl overflow-hidden group w-full">
                    <CardContent className="p-0">
                      <Link href={`/events/${event.id}`} className="block p-4 bg-white hover:bg-slate-50 transition-colors">
                        <div className="flex gap-4 items-center">
                          <div className="flex-shrink-0 w-14 h-14 bg-primary-light rounded-xl flex flex-col items-center justify-center text-primary border border-blue-100">
                            <span className="text-sm font-bold leading-none mb-1">{format(new Date(event.start_at), "M/d")}</span>
                            <span className="text-[10px] font-bold opacity-80">{format(new Date(event.start_at), "E", { locale: ja })}</span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex justify-between items-start mb-1 gap-2">
                              <h3 className="font-bold text-slate-800 truncate group-hover:text-primary transition-colors">{event.title}</h3>
                              <Badge variant="outline" className="bg-white text-[9px] font-normal text-slate-500 border-slate-200 flex-shrink-0 whitespace-nowrap">
                                {event.teams.name}
                              </Badge>
                            </div>
                            <div className="flex flex-col gap-1 text-xs text-slate-500">
                              <div className="flex items-center gap-1.5">
                                <Clock className="h-3.5 w-3.5" />
                                <span className="font-medium">{format(new Date(event.start_at), "HH:mm")}</span>
                              </div>
                              {event.location && (
                                <div className="flex items-center gap-1.5 truncate">
                                  <MapPin className="h-3.5 w-3.5 flex-shrink-0" />
                                  <span className="truncate">{event.location}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </Link>
                      {myChildren.length > 0 && (
                        <div className="bg-slate-50/80 p-3 border-t border-slate-100 space-y-3">
                          {myChildren.map(child => {
                            const att = myAttendances.find(a => a.event_id === event.id && a.member_id === child.id);
                            return (
                              <div key={child.id} className="flex flex-col gap-2">
                                <div className="flex items-center gap-2">
                                  <Avatar className="h-5 w-5 border border-white shadow-sm flex-shrink-0">
                                    <AvatarImage src={child.avatar_url} />
                                    <AvatarFallback className="text-[8px] bg-white text-primary font-bold">{child.name[0]}</AvatarFallback>
                                  </Avatar>
                                  <span className="text-xs font-bold text-slate-700">{child.name}</span>
                                </div>
                                <AttendanceToggle
                                  eventId={event.id}
                                  memberId={child.id}
                                  initialStatus={att?.status || "undecided"}
                                  initialNote={att?.note || ""}
                                />
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          ) : (
            <div className="bg-white rounded-2xl p-8 text-center border-2 border-dashed border-slate-200">
              <p className="text-slate-400 font-bold text-sm">直近のイベントはありません</p>
            </div>
          )}
        </section>

        {/* お知らせセクション */}
        <section className="space-y-4 w-full">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-lg font-bold text-slate-700 flex items-center gap-2">
              <Bell className="h-5 w-5 text-orange-500" />
              Unread Info
            </h2>
            <Link href="/information" className="text-xs font-bold text-primary hover:underline flex items-center">
              View all <ArrowRight className="h-3 w-3 ml-1" />
            </Link>
          </div>
          {unreadAnnouncements.length > 0 ? (
            <div className="space-y-3">
              {unreadAnnouncements.map(info => (
                <AnnouncementCard
                  key={info.id}
                  announcement={info}
                  currentUserId={user.id}
                />
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-2xl p-8 text-center border-2 border-dashed border-slate-200">
              <p className="text-slate-400 font-bold text-sm">未読のお知らせはありません</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}