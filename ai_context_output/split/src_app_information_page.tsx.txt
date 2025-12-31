import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { InformationClient } from "./information-client";
import { PaginationControls } from "@/components/ui/pagination-controls"; // ★追加

export default async function InformationListPage({
    searchParams,
}: {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    // 1. パラメータ取得
    const params = await searchParams;
    const page = typeof params.page === "string" ? Number(params.page) : 1;
    const per_page = typeof params.per_page === "string" ? Number(params.per_page) : 10;

    // 2. 所属チーム取得
    const { data: adminRoles } = await supabase.from("team_admins").select("team_id, teams(id, name)").eq("user_id", user.id);
    const { data: familyMembers } = await supabase.from("members").select("team_id, teams(id, name), family_users!inner(user_id)").eq("family_users.user_id", user.id);

    const teamsMap = new Map();
    adminRoles?.forEach((t: any) => teamsMap.set(t.teams.id, t.teams));
    familyMembers?.forEach((m: any) => teamsMap.set(m.teams.id, m.teams));

    const myTeams = Array.from(teamsMap.values());
    const teamIds = Array.from(teamsMap.keys());

    // 3. お知らせ取得 (ページネーション)
    let announcements: any[] = [];
    let totalCount = 0;

    if (teamIds.length > 0) {
        const start = (page - 1) * per_page;
        const end = start + per_page - 1;

        const { data, count } = await supabase
            .from("announcements")
            .select("*, teams(name, logo_url), announcement_reads(user_id)", { count: "exact" })
            .in("team_id", teamIds)
            .order("created_at", { ascending: false })
            .range(start, end); // ★範囲指定

        announcements = data || [];
        totalCount = count || 0;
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

            {/* ★ページネーション */}
            <PaginationControls
                hasNextPage={totalCount > page * per_page}
                hasPrevPage={page > 1}
                totalCount={totalCount}
            />
        </div>
    );
}