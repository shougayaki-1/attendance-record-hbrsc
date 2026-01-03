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
import { ClaimMemberDialog } from "@/app/family/claim-dialog";
import { ROLES } from "@/lib/constants";
import { Role, hasRole } from "@/lib/permissions";

export default async function OverviewPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: adminRoles } = await supabase.from("team_admins").select("team_id, role").eq("user_id", user.id);
  const { data: familyUser } = await supabase.from("family_users").select("family_id").eq("user_id", user.id).single();
  const { data: ownedTeams } = await supabase.from("teams").select("id").eq("owner_id", user.id);

  // 判定に必要な graduation_year と group_members を取得
  let familyMembers: any[] = [];
  if (familyUser) {
    const { data } = await supabase.from("members")
      .select("id, name, team_id, avatar_url, graduation_year, group_members(group_id)")
      .eq("family_id", familyUser.family_id);
    familyMembers = data || [];
  }

  const allTeamIds = Array.from(new Set([
    ...(adminRoles?.map(r => r.team_id) || []),
    ...familyMembers.map(m => m.team_id),
    ...(ownedTeams?.map(t => t.id) || [])
  ]));

  if (allTeamIds.length === 0) {
    redirect("/onboarding");
  }

  // 権限マップ作成 (チームID -> 権限)
  const roleMap = new Map<string, Role>();
  ownedTeams?.forEach(t => roleMap.set(t.id, ROLES.OWNER));
  adminRoles?.forEach(a => roleMap.set(a.team_id, a.role as Role));

  // 管理者権限を持つチームID (予約投稿の閲覧用)
  const manageableTeamIds = new Set(
    Array.from(roleMap.entries())
      .filter(([_, role]) => hasRole(role, 'manager'))
      .map(([id]) => id)
  );

  const now = new Date();

  // ★修正: イベント表示の基準を「今日の0時」にする
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  // イベント取得
  const eventsRes = await supabase
    .from("events")
    .select("*, teams(name), attendances(status, note)")
    .in("team_id", allTeamIds)
    .gte("start_at", todayStart.toISOString()) // ★修正: now -> todayStart (当日の過去イベントも表示)
    .order("start_at", { ascending: true })
    .limit(20);

  // お知らせ取得
  const announcementsRes = await supabase
    .from("announcements")
    .select("*, teams(name, logo_url), announcement_reads(user_id)")
    .in("team_id", allTeamIds)
    .order("created_at", { ascending: false })
    .limit(20);

  // --- 共通フィルタリング関数 ---
  const isTargetContent = (item: { team_id: string, target_grad_years?: number[] | null, target_group_ids?: string[] | null }) => {
    // 1. 管理者・スタッフなら無条件で表示 (Coach以上)
    const role = roleMap.get(item.team_id);
    if (role && hasRole(role, 'coach')) return true;

    // 2. ターゲット指定がないなら全員表示
    const hasGradTarget = item.target_grad_years && item.target_grad_years.length > 0;
    const hasGroupTarget = item.target_group_ids && item.target_group_ids.length > 0;
    if (!hasGradTarget && !hasGroupTarget) return true;

    // 3. 自分の子供が対象に含まれているかチェック
    const myChildrenInTeam = familyMembers.filter(m => m.team_id === item.team_id);
    if (myChildrenInTeam.length === 0) return false;

    return myChildrenInTeam.some(child => {
      // 学年チェック
      if (hasGradTarget && child.graduation_year) {
        if (item.target_grad_years!.includes(child.graduation_year)) return true;
      }
      // グループチェック
      if (hasGroupTarget && child.group_members) {
        const childGroups = child.group_members.map((gm: any) => gm.group_id);
        if (childGroups.some((gid: string) => item.target_group_ids!.includes(gid))) return true;
      }
      return false;
    });
  };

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
      // 予約投稿チェック
      if (e.scheduled_at && new Date(e.scheduled_at) > now && !manageableTeamIds.has(e.team_id)) return false;
      // ターゲットチェック
      return isTargetContent(e);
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
      // 既読チェック
      const isRead = a.announcement_reads.some(r => r.user_id === user.id);
      if (isRead) return false;
      // 予約投稿チェック
      if (a.scheduled_at && new Date(a.scheduled_at) > now && !manageableTeamIds.has(a.team_id)) return false;
      // ターゲットチェック
      return isTargetContent(a);
    })
    .slice(0, 5);

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-24 p-4 md:p-8">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-extrabold text-slate-800">Overview</h1>
        <ClaimMemberDialog />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold flex items-center gap-2"><CalendarDays className="text-primary" /> スケジュール</h2>
            <Button variant="link" asChild className="text-primary font-bold"><Link href="/events">すべて見る <ArrowRight size={16} /></Link></Button>
          </div>
          {events && events.length > 0 ? events.map((event) => {
            // 出欠回答ボタンを表示すべき子供を抽出
            const targetChildren = familyMembers.filter(child => {
              if (child.team_id !== event.team_id) return false;

              // ターゲット指定なし＝全員
              if ((!event.target_grad_years?.length) && (!event.target_group_ids?.length)) return true;

              // 指定あり＝条件合致のみ
              const isGradMatch = event.target_grad_years?.includes(child.graduation_year || 0);
              const isGroupMatch = child.group_members?.some((gm: any) => event.target_group_ids?.includes(gm.group_id));
              return isGradMatch || isGroupMatch;
            });

            return (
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
                {targetChildren.map((child: any) => {
                  const att = (event.attendances as any[])?.find((a: any) => a.member_id === child.id);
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
            )
          }) : <div className="p-10 bg-white rounded-3xl border-2 border-dashed text-center text-slate-400">予定はありません</div>}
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