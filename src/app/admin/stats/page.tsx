import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { ChartsClient } from "./charts-client";

export default async function StatsPage({
    searchParams,
}: {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    // 1. 管理チーム取得
    const { data: adminTeams } = await supabase
        .from("team_admins")
        .select("team_id, teams(id, name, category)")
        .eq("user_id", user.id);

    if (!adminTeams || adminTeams.length === 0) {
        return <div className="p-8 text-center text-gray-500">管理チームがありません</div>;
    }

    const myTeams = adminTeams.map((t: any) => t.teams);

    // 選択されたチーム
    const queryTeamId = (await searchParams).teamId as string;
    const currentTeamId = queryTeamId && myTeams.some(t => t.id === queryTeamId)
        ? queryTeamId
        : myTeams[0].id;

    const currentTeam = myTeams.find(t => t.id === currentTeamId);

    // --- データ取得 (生データを取得してクライアントへ) ---

    // A. 過去6ヶ月のイベントと出欠データ
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const { data: events } = await supabase
        .from("events")
        .select("id, title, start_at, event_type, attendances(status, member_id)")
        .eq("team_id", currentTeamId)
        .gte("start_at", sixMonthsAgo.toISOString())
        .order("start_at", { ascending: true });

    // B. メンバー一覧 (学年情報含む)
    const { data: members } = await supabase
        .from("members")
        .select("id, name, graduation_year")
        .eq("team_id", currentTeamId)
        .order("graduation_year", { ascending: false });

    return (
        <div className="max-w-6xl mx-auto space-y-6 pb-20">
            <div>
                <h1 className="text-2xl font-bold text-gray-900">Team Statistics</h1>
                <p className="text-gray-500 text-sm">チームの活動状況と出席分析</p>
            </div>

            <ChartsClient
                teams={myTeams}
                currentTeamId={currentTeamId}
                category={currentTeam.category}
                events={events || []}
                members={members || []}
            />
        </div>
    );
}