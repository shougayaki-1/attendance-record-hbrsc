import { createClient } from "@/utils/supabase/server";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Bell, ArrowRight } from "lucide-react";
import { AnnouncementCard } from "@/components/announcement-card";
import { getUserContext } from "@/lib/fetchers";
import { hasRole } from "@/lib/permissions";
import { AnnouncementWithTeam } from "@/types/app";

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

    const announcements: AnnouncementWithTeam[] = (rawAnnouncements || [])
        .map((a: any) => {
            const team = Array.isArray(a.teams) ? a.teams[0] : a.teams;
            return {
                ...a,
                teams: team ? { name: team.name, logo_url: team.logo_url } : null,
                announcement_reads: a.announcement_reads || []
            } as AnnouncementWithTeam; // 型キャストを追加
        })
        .filter(a => {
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
            <div className="space-y-3">
                {announcements.length > 0 ? (
                    announcements.map((info) => (
                        <AnnouncementCard key={info.id} announcement={info} currentUserId={user.id} />
                    ))
                ) : (
                    <div className="p-10 bg-white rounded-3xl border-2 border-dashed text-center text-slate-400">
                        新しいお知らせはありません
                    </div>
                )}
            </div>
        </section>
    );
}