import { createClient } from "@/utils/supabase/server";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CalendarDays, Clock, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatJst } from "@/lib/date-utils";
import { AttendanceToggle } from "@/app/family/attendance-toggle";
import { getUserContext } from "@/lib/fetchers";
import { hasRole } from "@/lib/permissions";
import { EventWithTeam } from "@/types/app";

export async function DashboardEvents() {
    const supabase = await createClient();
    const ctx = await getUserContext();
    if (!ctx || ctx.allTeamIds.length === 0) {
        return (
            <div className="p-10 bg-white rounded-3xl border-2 border-dashed text-center text-slate-400">
                参加しているチームがありません
            </div>
        );
    }

    const { allTeamIds, manageableTeamIds, roleMap, familyMembers } = ctx;
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const now = new Date();

    const { data: rawEvents } = await supabase
        .from("events")
        .select(`
            *,
            teams(name, logo_url),
            attendances(status, note, member_id)
        `)
        .in("team_id", allTeamIds)
        .gte("start_at", todayStart.toISOString())
        .order("start_at", { ascending: true })
        .limit(20);

    const isTargetContent = (item: any) => {
        const role = roleMap.get(item.team_id);
        if (role && hasRole(role, 'coach')) return true;

        const hasGradTarget = item.target_grad_years && item.target_grad_years.length > 0;
        const hasGroupTarget = item.target_group_ids && item.target_group_ids.length > 0;
        if (!hasGradTarget && !hasGroupTarget) return true;

        const myChildrenInTeam = familyMembers.filter(m => m.team_id === item.team_id);
        if (myChildrenInTeam.length === 0) return false;

        return myChildrenInTeam.some(child => {
            if (hasGradTarget && child.graduation_year) {
                if (item.target_grad_years!.includes(child.graduation_year)) return true;
            }
            if (hasGroupTarget && child.group_members) {
                const childGroups = child.group_members.map((gm: any) => gm.group_id);
                if (childGroups.some((gid: string) => item.target_group_ids!.includes(gid))) return true;
            }
            return false;
        });
    };

    const events: EventWithTeam[] = (rawEvents || [])
        .map((e: any) => {
            const teamData = Array.isArray(e.teams) ? e.teams[0] : e.teams;
            return {
                ...e,
                teams: teamData ? { name: teamData.name, logo_url: teamData.logo_url } : null,
                attendances: e.attendances || []
            } as EventWithTeam; // 型キャストを追加
        })
        .filter(e => {
            if (e.scheduled_at && new Date(e.scheduled_at) > now && !manageableTeamIds.has(e.team_id)) return false;
            return isTargetContent(e);
        })
        .slice(0, 5);

    return (
        <section className="space-y-4">
            <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold flex items-center gap-2"><CalendarDays className="text-primary" /> スケジュール</h2>
                <Button variant="link" asChild className="text-primary font-bold"><Link href="/events">すべて見る <ArrowRight size={16} /></Link></Button>
            </div>
            {events.length > 0 ? events.map((event) => {
                const targetChildren = familyMembers.filter(child => {
                    if (child.team_id !== event.team_id) return false;
                    if ((!event.target_grad_years?.length) && (!event.target_group_ids?.length)) return true;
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
                            const att = event.attendances.find((a: any) => a.member_id === child.id);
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
                );
            }) : <div className="p-10 bg-white rounded-3xl border-2 border-dashed text-center text-slate-400">予定はありません</div>}
        </section>
    );
}