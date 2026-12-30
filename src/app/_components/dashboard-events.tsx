import { createClient } from "@/utils/supabase/server";
import Link from "next/link";
import { CalendarDays, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getUserContext } from "@/lib/fetchers";
import { hasRole } from "@/lib/permissions";
import { projectHomeEvent, homeResponseMemberIds, HOME_EVENT_COLUMNS, HOME_EVENT_WITH_ANSWERS, type HomeCandidate } from "@/features/attendance-navigation/home-display";
import { DashboardEventsClient } from "./dashboard-events-client";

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

    // Home displays answers only for participants supplied by the existing context.
    // The parent event query, ordering and limit stay unchanged. A left embedded relation
    // narrows answer rows without excluding a parent event with no answer yet.
    const responseMemberIds = homeResponseMemberIds(familyMembers);
    const rawEvents = responseMemberIds.length > 0
        ? (await supabase.from("events")
            .select(HOME_EVENT_WITH_ANSWERS)
            .in("team_id", allTeamIds)
            .gte("start_at", todayStart.toISOString())
            .order("start_at", { ascending: true })
            .limit(20)
            .in("attendances.member_id", responseMemberIds)).data
        : (await supabase.from("events")
            .select(HOME_EVENT_COLUMNS)
            .in("team_id", allTeamIds)
            .gte("start_at", todayStart.toISOString())
            .order("start_at", { ascending: true })
            .limit(20)).data?.map(event => ({ ...event, attendances: [] }));

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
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
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const childGroups = child.group_members.map((gm: any) => gm.group_id);
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                if (childGroups.some((gid: string) => item.target_group_ids!.includes(gid))) return true;
            }
            return false;
        });
    };

    const events: HomeCandidate[] = (rawEvents || [])
        .map(e => {
            const teamData = Array.isArray(e.teams) ? e.teams[0] : e.teams;
            return {
                ...e,
                teams: teamData ? { name: teamData.name } : null,
                attendances: e.attendances || []
            };
        })
        .filter(e => {
            if (e.scheduled_at && new Date(e.scheduled_at) > now && !manageableTeamIds.has(e.team_id)) return false;
            return isTargetContent(e);
        });

    return (
        <section className="space-y-4">
            <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold flex items-center gap-2"><CalendarDays className="text-primary" /> 予定</h2>
                <Button variant="link" asChild className="text-primary font-bold"><Link href="/events">すべて見る <ArrowRight size={16} /></Link></Button>
            </div>

            <DashboardEventsClient rows={events.map(event=>projectHomeEvent(event,familyMembers,now))} />
        </section>
    );
}