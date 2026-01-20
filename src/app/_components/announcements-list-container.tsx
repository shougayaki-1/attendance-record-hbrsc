import { createClient } from "@/utils/supabase/server";
import { InformationClient } from "@/app/information/information-client";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { getUserContext } from "@/lib/fetchers";
import { hasRole } from "@/lib/permissions";
import { AnnouncementWithTeam } from "@/types/app";

type Props = {
    page: number;
    per_page: number;
};

export async function AnnouncementsListContainer({ page, per_page }: Props) {
    const supabase = await createClient();
    const ctx = await getUserContext();

    if (!ctx) return null;
    const { user, allTeamIds, manageableTeamIds, roleMap, familyMembers } = ctx;

    let announcements: AnnouncementWithTeam[] = [];
    let totalCount = 0;
    let myTeams: { id: string; name: string }[] = [];

    if (allTeamIds.length > 0) {
        const { data: teamsData } = await supabase
            .from("teams")
            .select("id, name")
            .in("id", allTeamIds)
            .order("name");
        myTeams = teamsData || [];

        const start = (page - 1) * per_page;
        const end = start + per_page - 1;
        const now = new Date();

        const { data: rawData, count } = await supabase
            .from("announcements")
            .select("*, teams(name, logo_url), announcement_reads(user_id)", { count: "exact" })
            .in("team_id", allTeamIds)
            .order("created_at", { ascending: false })
            .range(start, end);

        totalCount = count || 0;

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const isTarget = (item: any) => {
            // 1. 管理者権限
            if (manageableTeamIds.has(item.team_id)) return true;
            // 2. 予約投稿チェック
            if (item.scheduled_at && new Date(item.scheduled_at) > now) return false;
            // 3. コーチ権限
            const role = roleMap.get(item.team_id);
            if (role && hasRole(role, 'coach')) return true;

            // 4. ターゲットチェック
            const hasGradTarget = item.target_grad_years && item.target_grad_years.length > 0;
            const hasGroupTarget = item.target_group_ids && item.target_group_ids.length > 0;
            if (!hasGradTarget && !hasGroupTarget) return true;

            const myChildren = familyMembers.filter(m => m.team_id === item.team_id);
            return myChildren.some(child => {
                const isGradMatch = hasGradTarget && item.target_grad_years.includes(child.graduation_year || 0);
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const isGroupMatch = hasGroupTarget && child.group_members?.some((gm: any) => item.target_group_ids.includes(gm.group_id));
                return isGradMatch || isGroupMatch;
            });
        };

        announcements = (rawData || [])
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            .map((item: any) => {
                const teamData = Array.isArray(item.teams) ? item.teams[0] : item.teams;
                return {
                    ...item,
                    teams: teamData ? { name: teamData.name, logo_url: teamData.logo_url } : null,
                    announcement_reads: item.announcement_reads || []
                } as AnnouncementWithTeam;
            })
            .filter(isTarget);
    }

    return (
        <>
            <InformationClient
                announcements={announcements}
                teams={myTeams}
                currentUserId={user.id}
            />
            <PaginationControls
                hasNextPage={totalCount > page * per_page}
                hasPrevPage={page > 1}
                totalCount={totalCount}
            />
        </>
    );
}