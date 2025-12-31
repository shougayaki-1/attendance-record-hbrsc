import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { format } from "date-fns";
import { ja } from "date-fns/locale";
import { CalendarDays, Bell, ArrowRight, Users } from "lucide-react";
import { AnnouncementCard } from "@/components/announcement-card";
import { AttendanceToggle } from "@/app/family/attendance-toggle";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"; // ★追加

export default async function OverviewPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // 1. ユーザーの所属情報を確実に取得
  const { data: adminRoles } = await supabase
    .from("team_admins")
    .select("team_id")
    .eq("user_id", user.id);
  const adminTeamIds = adminRoles?.map(r => r.team_id) || [];

  const { data: familyUser } = await supabase
    .from("family_users")
    .select("family_id")
    .eq("user_id", user.id)
    .single();

  const myFamilyId = familyUser?.family_id;

  let familyMembers: any[] = [];
  let familyTeamIds: string[] = [];

  if (myFamilyId) {
    const { data: members } = await supabase
      .from("members")
      // ★修正: avatar_url を取得
      .select("id, name, team_id, avatar_url")
      .eq("family_id", myFamilyId);

    familyMembers = members || [];
    familyTeamIds = familyMembers.map(m => m.team_id);
  }

  const allTeamIds = Array.from(new Set([...adminTeamIds, ...familyTeamIds]));

  // 2. 直近のイベント
  let recentEvents: any[] = [];
  let myAttendances: any[] = [];
  let eventStats: Record<string, number> = {};

  if (allTeamIds.length > 0) {
    const { data: events } = await supabase
      .from("events")
      // ★修正: logo_url を取得
      .select("*, teams(name, logo_url)")
      .in("team_id", allTeamIds)
      .gte("start_at", new Date().toISOString())
      .lte("start_at", new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString())
      .order("start_at", { ascending: true })
      .limit(10);
    recentEvents = events || [];

    if (recentEvents.length > 0) {
      if (familyMembers.length > 0) {
        const { data: atts } = await supabase
          .from("attendances")
          .select("*")
          .in("member_id", familyMembers.map(m => m.id))
          .in("event_id", recentEvents.map(e => e.id));
        myAttendances = atts || [];
      }

      const { data: allAtts } = await supabase
        .from("attendances")
        .select("event_id")
        .eq("status", "present")
        .in("event_id", recentEvents.map(e => e.id));

      allAtts?.forEach((a: any) => {
        eventStats[a.event_id] = (eventStats[a.event_id] || 0) + 1;
      });
    }
  }

  // 3. 未読のお知らせ
  let unreadAnnouncements: any[] = [];
  if (allTeamIds.length > 0) {
    const { data: announcements } = await supabase
      .from("announcements")
      .select("*, teams(name), announcement_reads(user_id)")
      .in("team_id", allTeamIds)
      .order("created_at", { ascending: false })
      .limit(5);

    unreadAnnouncements = announcements?.filter(a => {
      const myRead = a.announcement_reads.find((r: any) => r.user_id === user.id);
      return !myRead;
    }) || [];
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-10">

      <div>
        <h1 className="text-2xl font-bold text-gray-900">Overview</h1>
        <p className="text-gray-500 text-sm">直近の予定とお知らせを確認しましょう</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-blue-600" />
              Upcoming Events
            </h2>
            <Link href="/events" className="text-xs text-blue-600 hover:underline flex items-center">
              View all <ArrowRight className="h-3 w-3 ml-1" />
            </Link>
          </div>

          {recentEvents.length > 0 ? (
            <div className="space-y-3">
              {recentEvents.map(event => {
                const myChildrenInTeam = familyMembers.filter(m => m.team_id === event.team_id);
                const attendingCount = eventStats[event.id] || 0;

                return (
                  <Card key={event.id} className="shadow-sm hover:shadow-md transition">
                    <CardContent className="p-0">
                      <Link href={`/events/${event.id}`} className="block p-4 pb-2">
                        <div className="flex justify-between items-start mb-2">
                          <div className="flex items-center gap-2">
                            <Avatar className="h-5 w-5">
                              <AvatarImage src={event.teams.logo_url || ""} />
                              <AvatarFallback className="text-[8px] bg-slate-200">{event.teams.name[0]}</AvatarFallback>
                            </Avatar>
                            <Badge variant="outline" className="text-[10px] font-normal text-gray-500 bg-slate-50">
                              {(event.teams as any).name}
                            </Badge>
                          </div>
                          <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                            {format(new Date(event.start_at), "M/d (E)", { locale: ja })}
                          </span>
                        </div>
                        <h3 className="font-bold text-gray-800 mb-1">{event.title}</h3>

                        <div className="flex justify-between items-end">
                          <div className="text-xs text-gray-500 flex flex-col gap-1">
                            <span>⏰ {format(new Date(event.start_at), "HH:mm")}</span>
                            {event.location && <span>📍 {event.location}</span>}
                          </div>

                          <div className="flex items-center gap-1 text-xs bg-slate-100 px-2 py-1 rounded text-slate-600">
                            <Users className="h-3 w-3" />
                            <span className="font-bold">{attendingCount}</span>名 参加
                          </div>
                        </div>
                      </Link>

                      {myChildrenInTeam.length > 0 && (
                        <div className="bg-slate-50/50 border-t p-3 space-y-3">
                          {myChildrenInTeam.map(child => {
                            const status = myAttendances.find(
                              a => a.event_id === event.id && a.member_id === child.id
                            )?.status || "undecided";
                            const note = myAttendances.find(
                              a => a.event_id === event.id && a.member_id === child.id
                            )?.note || "";

                            return (
                              <div key={child.id} className="flex flex-col gap-2 border-t pt-3 first:border-0 first:pt-0">
                                <div className="flex items-center gap-2 mb-1">
                                  {/* ★修正: 子供のアバター表示 */}
                                  <Avatar className="h-5 w-5">
                                    <AvatarImage src={child.avatar_url || ""} />
                                    <AvatarFallback className="text-[9px] bg-white text-gray-500">{child.name[0]}</AvatarFallback>
                                  </Avatar>
                                  <span className="text-sm font-bold text-gray-700">
                                    {child.name}
                                  </span>
                                </div>
                                <div className="w-full">
                                  <AttendanceToggle
                                    eventId={event.id}
                                    memberId={child.id}
                                    initialStatus={status}
                                    initialNote={note}
                                  />
                                </div>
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
            <div className="bg-slate-50 rounded-lg p-6 text-center text-gray-400 text-sm border border-dashed">
              直近のイベントはありません
            </div>
          )}
        </section>

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Bell className="h-5 w-5 text-orange-500" />
              Unread Information
            </h2>
            <Link href="/information" className="text-xs text-blue-600 hover:underline flex items-center">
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
            <div className="bg-slate-50 rounded-lg p-6 text-center text-gray-400 text-sm border border-dashed">
              未読のお知らせはありません
            </div>
          )}
        </section>

      </div>
    </div>
  );
}