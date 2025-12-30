import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { InformationClient } from "./information-client"; // ★作成したクライアントコンポーネント

export default async function InformationListPage() {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    // 1. 関わっているチームIDを収集 (Admin + Family)
    // チームリスト(Select用)を作るために、IDだけでなく名前も取得します
    const { data: adminTeams } = await supabase
        .from("team_admins")
        .select("team_id, teams(id, name)")
        .eq("user_id", user.id);

    const { data: familyMembers } = await supabase
        .from("members")
        .select("team_id, teams(id, name), family_users!inner(user_id)")
        .eq("family_users.user_id", user.id);

    // チームリストの作成 (重複排除)
    const teamsMap = new Map();
    adminTeams?.forEach((t: any) => teamsMap.set(t.teams.id, t.teams));
    familyMembers?.forEach((m: any) => teamsMap.set(m.teams.id, m.teams));

    const myTeams = Array.from(teamsMap.values());
    const teamIds = Array.from(teamsMap.keys());

    // 2. お知らせ取得
    let announcements: any[] = [];
    if (teamIds.length > 0) {
        const { data } = await supabase
            .from("announcements")
            .select("*, teams(name), announcement_reads(user_id)")
            .in("team_id", teamIds)
            .order("created_at", { ascending: false });
        announcements = data || [];
    }

    return (
        <div className="max-w-4xl mx-auto space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-900">Information</h1>
                <p className="text-gray-500 text-sm">チームからのお知らせ一覧</p>
            </div>

            {/* ★クライアントコンポーネントにデータを渡す */}
            <InformationClient
                announcements={announcements}
                teams={myTeams}
                currentUserId={user.id}
            />
        </div>
    );
}