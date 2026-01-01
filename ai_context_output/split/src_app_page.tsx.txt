import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { format } from "date-fns";
import { ja } from "date-fns/locale";
import { CalendarDays, Bell, ArrowRight, Clock, MapPin, Plus, UserPlus, Sparkles } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { AnnouncementCard } from "@/components/announcement-card";
import { AttendanceToggle } from "@/app/family/attendance-toggle";
import { ClaimMemberDialog } from "@/app/family/claim-dialog";

export default async function OverviewPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // 所属チーム情報の取得
  const { data: adminRoles } = await supabase.from("team_admins").select("team_id, role").eq("user_id", user.id);
  const { data: familyUser } = await supabase.from("family_users").select("family_id").eq("user_id", user.id).single();
  const { data: ownedTeams } = await supabase.from("teams").select("id").eq("owner_id", user.id);

  let familyMembers: any[] = [];
  if (familyUser) {
    const { data } = await supabase.from("members").select("id, name, team_id, avatar_url, teams(name)").eq("family_id", familyUser.family_id);
    familyMembers = data || [];
  }

  const adminTeamIds = new Set(adminRoles?.map((r: any) => r.team_id));
  const allTeamIds = Array.from(new Set([
    ...Array.from(adminTeamIds),
    ...familyMembers.map(m => m.team_id),
    ...(ownedTeams?.map(t => t.id) || [])
  ]));

  // 管理権限を持つチームIDを特定
  const manageableTeamIds = new Set([
    ...(ownedTeams?.map(t => t.id) || []),
    ...(adminRoles?.filter((r: any) => ['admin', 'manager'].includes(r.role)).map((r: any) => r.team_id) || [])
  ]);

  // 未参加ユーザー向けのウェルカム表示
  if (allTeamIds.length === 0) {
    // (省略: 元のウェルカム表示コードと同じ)
    return (
      <div className="max-w-4xl mx-auto py-12 md:py-20 px-4">
        <div className="bg-white p-8 md:p-12 rounded-[2.5rem] shadow-soft border border-slate-100 text-center space-y-8">
          <div className="relative inline-block">
            <div className="bg-primary/10 w-24 h-24 rounded-full flex items-center justify-center mx-auto">
              <Sparkles className="h-12 w-12 text-primary" />
            </div>
            <div className="absolute -top-2 -right-2 bg-yellow-400 p-2 rounded-full shadow-sm animate-bounce">
              <Plus className="h-4 w-4 text-white" />
            </div>
          </div>

          <div className="space-y-3">
            <h1 className="text-3xl md:text-4xl font-extrabold text-slate-800">Welcome to Attendance!</h1>
            <p className="text-slate-500 text-lg max-w-md mx-auto leading-relaxed">
              チームの活動、出欠確認、連絡事項をすべて一箇所で。まずは参加方法を選びましょう。
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-2xl mx-auto pt-4">
            <div className="p-6 rounded-3xl border-2 border-slate-100 hover:border-primary/20 transition-all bg-slate-50/50 space-y-4">
              <div className="bg-white w-12 h-12 rounded-2xl shadow-sm flex items-center justify-center mx-auto"><Plus className="text-primary" /></div>
              <h3 className="font-bold">新しくチームを作る</h3>
              <p className="text-xs text-slate-400 pb-2">管理者としてチームを開設し、メンバーを招待します。</p>
              <Button asChild className="w-full rounded-xl font-bold h-11"><Link href="/teams/create">チーム作成</Link></Button>
            </div>

            <div className="p-6 rounded-3xl border-2 border-slate-100 hover:border-primary/20 transition-all bg-slate-50/50 space-y-4">
              <div className="bg-white w-12 h-12 rounded-2xl shadow-sm flex items-center justify-center mx-auto"><UserPlus className="text-green-500" /></div>
              <h3 className="font-bold">子供を登録する</h3>
              <p className="text-xs text-slate-400 pb-2">配布された6桁のコードを入力して活動に参加します。</p>
              <ClaimMemberDialog><Button variant="outline" className="w-full rounded-xl font-bold h-11 border-slate-300">連携コード入力</Button></ClaimMemberDialog>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 通常表示のデータ取得
  const now = new Date();
  const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  // 少し多めに取得してフィルタリング後にlimitをかける
  const [{ data: recentEvents }, { data: unreadAnnouncements }] = await Promise.all([
    supabase.from("events").select("*, teams(name, logo_url)").in("team_id", allTeamIds).gte("start_at", now.toISOString()).lte("start_at", nextWeek).order("start_at", { ascending: true }).limit(20),
    supabase.from("announcements").select("*, teams(name, logo_url), announcement_reads(user_id)").in("team_id", allTeamIds).order("created_at", { ascending: false }).limit(20)
  ]);

  // ★修正: 予約投稿フィルタリング
  const myEvents = (recentEvents || []).filter(e => {
    if (manageableTeamIds.has(e.team_id)) return true;
    if (e.scheduled_at && new Date(e.scheduled_at) > now) return false;
    return true;
  }).slice(0, 5); // 表示は5件まで

  const myAnnouncements = (unreadAnnouncements || []).filter(a => {
    if (manageableTeamIds.has(a.team_id)) return true;
    if (a.scheduled_at && new Date(a.scheduled_at) > now) return false;
    return true;
  }).slice(0, 5);

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-24 p-4 md:p-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-800">Overview</h1>
          <p className="text-slate-500 font-medium">直近1週間の予定とお知らせ</p>
        </div>
        <div className="flex gap-2">
          <ClaimMemberDialog>
            <Button variant="outline" size="sm" className="rounded-xl border-slate-200 bg-white font-bold"><Plus className="w-4 h-4 mr-1" /> 子供を追加</Button>
          </ClaimMemberDialog>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* スケジュール */}
        <section className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2"><CalendarDays className="text-primary" /> スケジュール</h2>
            <Button variant="link" asChild className="text-primary font-bold"><Link href="/events">すべて見る <ArrowRight className="ml-1 h-4 w-4" /></Link></Button>
          </div>

          {myEvents.length > 0 ? (
            <div className="space-y-4">
              {myEvents.map(event => {
                const childrenInThisTeam = familyMembers.filter(m => m.team_id === event.team_id);
                return (
                  <Card key={event.id} className="border-0 shadow-soft rounded-3xl overflow-hidden bg-white">
                    <CardContent className="p-0">
                      <Link href={`/events/${event.id}`} className="block p-5 hover:bg-slate-50 transition-colors">
                        <div className="flex gap-4 items-center">
                          <div className="w-14 h-14 bg-primary-light rounded-2xl flex flex-col items-center justify-center text-primary border border-blue-100 flex-shrink-0">
                            <span className="text-sm font-bold">{format(new Date(event.start_at), "M/d")}</span>
                            <span className="text-[10px] font-bold opacity-70">{format(new Date(event.start_at), "E", { locale: ja })}</span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex justify-between items-start mb-1">
                              <h3 className="font-bold text-slate-800 truncate text-lg">{event.title}</h3>
                              <Badge variant="outline" className="text-[9px] font-bold bg-slate-50">{event.teams.name}</Badge>
                            </div>
                            <div className="flex flex-col gap-1 text-xs text-slate-400 font-medium">
                              <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {format(new Date(event.start_at), "HH:mm")}</span>
                              {event.location && <span className="flex items-center gap-1 truncate"><MapPin className="h-3 w-3" /> {event.location}</span>}
                            </div>
                          </div>
                        </div>
                      </Link>
                      {childrenInThisTeam.length > 0 && (
                        <div className="bg-slate-50/80 p-4 border-t border-slate-100 space-y-4">
                          {childrenInThisTeam.map(child => (
                            <div key={child.id} className="space-y-2">
                              <div className="flex items-center gap-2 px-1">
                                <Avatar className="h-5 w-5"><AvatarFallback className="text-[8px]">{child.name[0]}</AvatarFallback></Avatar>
                                <span className="text-xs font-bold text-slate-600">{child.name}の出欠</span>
                              </div>
                              <AttendanceToggle eventId={event.id} memberId={child.id} initialStatus="undecided" initialNote="" />
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          ) : (
            <div className="bg-white rounded-[2rem] p-12 text-center border-2 border-dashed border-slate-100">
              <p className="text-slate-400 font-bold">予定されているイベントはありません</p>
            </div>
          )}
        </section>

        {/* お知らせ */}
        <section className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2"><Bell className="text-orange-500" /> お知らせ</h2>
            <Button variant="link" asChild className="text-primary font-bold"><Link href="/information">すべて見る <ArrowRight className="ml-1 h-4 w-4" /></Link></Button>
          </div>
          {myAnnouncements.length > 0 ? (
            <div className="space-y-3">
              {myAnnouncements.map(info => (
                <AnnouncementCard key={info.id} announcement={info} currentUserId={user.id} />
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-[2rem] p-12 text-center border-2 border-dashed border-slate-100">
              <p className="text-slate-400 font-bold">未読のお知らせはありません</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}