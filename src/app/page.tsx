import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { format } from "date-fns";
import { ja } from "date-fns/locale";
import { CalendarDays, Bell, ArrowRight, Clock, MapPin } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { AnnouncementCard } from "@/components/announcement-card";
import { AttendanceToggle } from "@/app/family/attendance-toggle";

export default async function OverviewPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // 1. 所属チームID収集
  const { data: adminRoles } = await supabase.from("team_admins").select("team_id").eq("user_id", user.id);
  const { data: familyUser } = await supabase.from("family_users").select("family_id").eq("user_id", user.id).single();

  let familyMembers: any[] = [];
  if (familyUser) {
    const { data } = await supabase.from("members").select("id, name, team_id, avatar_url").eq("family_id", familyUser.family_id);
    familyMembers = data || [];
  }

  const allTeamIds = Array.from(new Set([
    ...(adminRoles?.map(r => r.team_id) || []),
    ...familyMembers.map(m => m.team_id)
  ]));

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
      .order("created_at", { ascending: false })
      .limit(10); // 多めに取得してフィルタ

    unreadAnnouncements = data?.filter((a: any) =>
      !a.announcement_reads.some((r: any) => r.user_id === user.id)
    ).slice(0, 5) || [];
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-10">

      {/* ヒーローヘッダー */}
      <div className="bg-primary/5 p-6 rounded-2xl border border-primary/10">
        <h1 className="text-2xl font-poppins font-extrabold text-primary">Overview</h1>
        <p className="text-slate-600 text-sm mt-1">
          ようこそ。直近の予定と未読のお知らせを確認できます。
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

        {/* --- イベントセクション --- */}
        <section className="space-y-4">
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
                  <Card key={event.id} className="border-0 shadow-soft rounded-xl overflow-hidden group">
                    <CardContent className="p-0">
                      {/* イベントリンク部分 */}
                      <Link href={`/events/${event.id}`} className="block p-4 bg-white hover:bg-slate-50 transition-colors">
                        <div className="flex gap-4">
                          {/* 日付ボックス */}
                          <div className="flex-shrink-0 w-14 h-14 bg-primary-light rounded-xl flex flex-col items-center justify-center text-primary border border-blue-100">
                            <span className="text-sm font-bold leading-none mb-1">{format(new Date(event.start_at), "M/d")}</span>
                            <span className="text-[10px] font-bold opacity-80">{format(new Date(event.start_at), "E", { locale: ja })}</span>
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex justify-between items-start mb-1">
                              <h3 className="font-bold text-slate-800 truncate group-hover:text-primary transition-colors">{event.title}</h3>
                              <Badge variant="outline" className="bg-white text-[9px] font-normal text-slate-500 border-slate-200">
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
                                  <MapPin className="h-3.5 w-3.5" />
                                  <span>{event.location}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </Link>

                      {/* 出欠入力エリア (子供がいる場合) */}
                      {myChildren.length > 0 && (
                        <div className="bg-slate-50/80 p-3 border-t border-slate-100 space-y-3">
                          {myChildren.map(child => {
                            const att = myAttendances.find(a => a.event_id === event.id && a.member_id === child.id);
                            return (
                              <div key={child.id} className="flex flex-col gap-2">
                                <div className="flex items-center gap-2">
                                  <Avatar className="h-5 w-5 border border-white shadow-sm">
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

        {/* --- お知らせセクション --- */}
        <section className="space-y-4">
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