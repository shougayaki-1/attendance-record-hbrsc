import { createClient } from "@/utils/supabase/server";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Bell, ArrowRight } from "lucide-react";
import { getUserContext } from "@/lib/fetchers";
import { hasRole } from "@/lib/permissions";
import { AnnouncementWithTeam } from "@/types/app";
import { DashboardAnnouncementsClient } from "./dashboard-announcements-client";

export async function DashboardAnnouncements() {
    const supabase = await createClient();
    const ctx = await getUserContext();
    if (!ctx || ctx.allTeamIds.length === 0) return null;

    const { user, allTeamIds, manageableTeamIds, roleMap, familyMembers } = ctx;
    const now = new Date();

    const { data: rawAnnouncements } = await supabase
        .from("announcements")
        .select(`
            *,
            teams(name, logo_url),
            announcement_reads(user_id)
        `)
        .in("team_id", allTeamIds)
        .order("created_at", { ascending: false })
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
                if (childGroups.some((gid: string) => item.target_group_ids!.includes(gid))) return true;
            }
            return false;
        });
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const announcements: AnnouncementWithTeam[] = (rawAnnouncements || [])
        .map((a: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
            const team = Array.isArray(a.teams) ? a.teams[0] : a.teams;
            return {
                ...a,
                teams: team ? { name: team.name, logo_url: team.logo_url } : null,
                announcement_reads: a.announcement_reads || []
            } as AnnouncementWithTeam;
        })
        .filter(a => {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const isRead = a.announcement_reads.some((r: any) => r.user_id === user.id);
            if (isRead) return false; // 未読のみ表示
            if (a.scheduled_at && new Date(a.scheduled_at) > now && !manageableTeamIds.has(a.team_id)) return false;
            return isTargetContent(a);
        })
        .slice(0, 5);

    return (
        <section className="space-y-4">
            <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold flex items-center gap-2"><Bell className="text-orange-500" /> お知らせ</h2>
                <Button variant="link" asChild className="text-primary font-bold"><Link href="/information">すべて見る <ArrowRight size={16} /></Link></Button>
            </div>

            <DashboardAnnouncementsClient
                announcements={announcements}
                currentUserId={user.id}
            />
        </section>
    );
}