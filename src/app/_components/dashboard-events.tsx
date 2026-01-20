import { createClient } from "@/utils/supabase/server";
import Link from "next/link";
import { CalendarDays, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getUserContext } from "@/lib/fetchers";
import { hasRole } from "@/lib/permissions";
import { EventWithTeam } from "@/types/app";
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

    const { user, allTeamIds, manageableTeamIds, roleMap, familyMembers } = ctx;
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

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const events: EventWithTeam[] = (rawEvents || [])
        .map((e: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
            const teamData = Array.isArray(e.teams) ? e.teams[0] : e.teams;
            return {
                ...e,
                teams: teamData ? { name: teamData.name, logo_url: teamData.logo_url } : null,
                attendances: e.attendances || []
            } as EventWithTeam;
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

            <DashboardEventsClient
                events={events}
                currentUserId={user.id}
                familyMembers={familyMembers}
            />
        </section>
    );
}