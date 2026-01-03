import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { InformationClient } from "./information-client";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { AnnouncementWithTeam } from "@/types/app";
import { hasRole, Role } from "@/lib/permissions";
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

    const { data: adminRoles } = await supabase.from("team_admins").select("team_id, role").eq("user_id", user.id);
    const { data: familyUser } = await supabase.from("family_users").select("family_id").eq("user_id", user.id).single();
    const { data: ownedTeams } = await supabase.from("teams").select("id").eq("owner_id", user.id);

    // ★修正: 判定用メンバー情報の取得 (学年とグループ情報を含める)
    let familyMembers: any[] = [];
    let familyTeamIds: string[] = [];
    if (familyUser) {
        const { data } = await supabase.from("members")
            .select("id, team_id, graduation_year, group_members(group_id)")
            .eq("family_id", familyUser.family_id);
        familyMembers = data || [];
        familyTeamIds = familyMembers.map((m) => m.team_id);
    }

    const allTeamIds = Array.from(new Set([
        ...(adminRoles?.map((r) => r.team_id) || []),
        ...familyTeamIds,
        ...(ownedTeams?.map((t) => t.id) || [])
    ]));

    // 権限マップ作成
    const roleMap = new Map<string, Role>();
    ownedTeams?.forEach(t => roleMap.set(t.id, ROLES.OWNER));
    adminRoles?.forEach(a => roleMap.set(a.team_id, a.role as Role));

    // 管理者権限(Manager以上)を持つチームID
    const manageableTeamIds = new Set(
        Array.from(roleMap.entries())
            .filter(([_, role]) => hasRole(role, 'manager'))
            .map(([id]) => id)
    );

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

        announcements = rawData.map((item: any) => {
            const teamData = Array.isArray(item.teams) ? item.teams[0] : item.teams;
            return {
                ...item,
                teams: teamData ? { name: teamData.name, logo_url: teamData.logo_url } : null,
                announcement_reads: item.announcement_reads || []
            };
        }).filter(item => {
            // 1. 管理者権限(Manager以上)があれば予約投稿も含めて表示
            if (manageableTeamIds.has(item.team_id)) return true;

            // 2. スタッフ権限(Coach)ならターゲットに関わらず表示
            const role = roleMap.get(item.team_id);
            if (role && hasRole(role, 'coach')) return true;

            // 3. 予約投稿チェック (一般ユーザーは未来の投稿不可)
            if (item.scheduled_at && new Date(item.scheduled_at) > now) return false;

            // 4. ★修正: ターゲットチェック
            const hasGradTarget = item.target_grad_years && item.target_grad_years.length > 0;
            const hasGroupTarget = item.target_group_ids && item.target_group_ids.length > 0;

            // ターゲット指定がないなら全員対象
            if (!hasGradTarget && !hasGroupTarget) return true;

            // 自分の子供が対象かチェック
            const myChildren = familyMembers.filter(m => m.team_id === item.team_id);

            const isTarget = myChildren.some(child => {
                let isMatch = false;
                // 学年チェック
                if (hasGradTarget && item.target_grad_years!.includes(child.graduation_year || 0)) {
                    isMatch = true;
                }
                // グループチェック
                if (!isMatch && hasGroupTarget && child.group_members) {
                    const childGroups = child.group_members.map((gm: any) => gm.group_id);
                    if (childGroups.some((gid: string) => item.target_group_ids!.includes(gid))) {
                        isMatch = true;
                    }
                }
                return isMatch;
            });

            return isTarget;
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