import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { InformationClient } from "./information-client";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { AnnouncementWithTeam } from "@/types/app";

export default async function InformationListPage({
    searchParams,
}: {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    const params = await searchParams;
    const page = typeof params.page === "string" ? Number(params.page) : 1;
    const per_page = typeof params.per_page === "string" ? Number(params.per_page) : 10;

    // 1. 権限情報の取得 (Overviewと同じ確実なロジックに変更)
    const { data: adminRoles } = await supabase.from("team_admins").select("team_id, role").eq("user_id", user.id);
    const { data: familyUser } = await supabase.from("family_users").select("family_id").eq("user_id", user.id).single();
    const { data: ownedTeams } = await supabase.from("teams").select("id").eq("owner_id", user.id);

    let familyTeamIds: string[] = [];
    if (familyUser) {
        const { data: members } = await supabase.from("members").select("team_id").eq("family_id", familyUser.family_id);
        familyTeamIds = members?.map((m) => m.team_id) || [];
    }

    const allTeamIds = Array.from(new Set([
        ...(adminRoles?.map((r) => r.team_id) || []),
        ...familyTeamIds,
        ...(ownedTeams?.map((t) => t.id) || [])
    ]));

    const manageableTeamIds = new Set([
        ...(ownedTeams?.map((t) => t.id) || []),
        ...(adminRoles?.filter((r) => ['admin', 'manager'].includes(r.role)).map((r) => r.team_id) || [])
    ]);

    let announcements: AnnouncementWithTeam[] = [];
    let totalCount = 0;
    let myTeams: { id: string; name: string }[] = [];

    if (allTeamIds.length > 0) {
        // チーム情報の取得
        const { data: teamsData } = await supabase
            .from("teams")
            .select("id, name")
            .in("id", allTeamIds)
            .order("name");
        myTeams = teamsData || [];

        const start = (page - 1) * per_page;
        const end = start + per_page - 1;

        let query = supabase
            .from("announcements")
            .select("*, teams(name, logo_url), announcement_reads(user_id)", { count: "exact" })
            .in("team_id", allTeamIds)
            .order("created_at", { ascending: false })
            .range(start, end);

        const { data, count } = await query;
        const rawData = data || [];
        totalCount = count || 0;

        const now = new Date();

        // 型変換とフィルタリング
        announcements = rawData.map((item: any) => {
            const teamData = Array.isArray(item.teams) ? item.teams[0] : item.teams;
            return {
                ...item,
                teams: teamData ? { name: teamData.name, logo_url: teamData.logo_url } : null,
                announcement_reads: item.announcement_reads || []
            };
        }).filter(item => {
            if (manageableTeamIds.has(item.team_id)) return true;
            if (item.scheduled_at && new Date(item.scheduled_at) > now) return false;
            return true;
        });
    }

    return (
        <div className="max-w-4xl mx-auto space-y-6 pb-20 p-4 md:p-8">
            <div className="bg-white p-6 rounded-2xl shadow-soft border-0">
                <h1 className="text-2xl font-poppins font-extrabold text-slate-800">Inbox</h1>
                <p className="text-slate-500 text-sm mt-1">チームからのお知らせ一覧</p>
            </div>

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
        </div>
    );
}