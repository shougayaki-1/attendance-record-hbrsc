import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { InformationClient } from "./information-client";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { ROLES } from "@/lib/constants";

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

    const [{ data: adminRoles }, { data: familyMembers }] = await Promise.all([
        supabase.from("team_admins").select("team_id, role, teams(id, name, owner_id)").eq("user_id", user.id),
        supabase.from("members").select("team_id, teams(id, name, owner_id), family_users!inner(user_id)").eq("family_users.user_id", user.id)
    ]);

    const teamsMap = new Map();
    const manageableTeamIds = new Set<string>();

    adminRoles?.forEach((t: any) => {
        teamsMap.set(t.teams.id, t.teams);
        if ([ROLES.ADMIN, ROLES.MANAGER].includes(t.role)) manageableTeamIds.add(t.team_id);
        if (t.teams.owner_id === user.id) manageableTeamIds.add(t.team_id);
    });

    familyMembers?.forEach((m: any) => {
        teamsMap.set(m.teams.id, m.teams);
        if (m.teams.owner_id === user.id) manageableTeamIds.add(m.team_id);
    });

    const myTeams = Array.from(teamsMap.values());
    const allTeamIds = Array.from(teamsMap.keys());

    let announcements: any[] = [];
    let totalCount = 0;

    if (allTeamIds.length > 0) {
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
        announcements = rawData.filter(item => {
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