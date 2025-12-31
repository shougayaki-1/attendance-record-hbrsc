import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { GroupsClient } from "./groups-client";
import { FolderTree } from "lucide-react";

export default async function ManageGroupsPage({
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
        .select("team_id, teams(id, name)")
        .eq("user_id", user.id);

    if (!adminTeams || adminTeams.length === 0) return <div className="p-8">管理チームがありません</div>;

    const myTeams = adminTeams.map((t: any) => t.teams);
    const selectedTeamId = (await searchParams).teamId as string;

    // 2. データ取得
    let groups: any[] = [];
    let members: any[] = [];

    if (selectedTeamId && myTeams.some((t: any) => t.id === selectedTeamId)) {
        // グループ取得
        const { data: gs } = await supabase
            .from("groups")
            .select("*")
            .eq("team_id", selectedTeamId)
            .order("name");
        groups = gs || [];

        // メンバーと所属グループ取得
        const { data: ms } = await supabase
            .from("members")
            .select("id, name, group_members(group_id)")
            .eq("team_id", selectedTeamId)
            .order("graduation_year", { ascending: false })
            .order("name");

        // データ整形: group_members配列をID配列に変換
        members = (ms || []).map((m: any) => ({
            id: m.id,
            name: m.name,
            group_ids: m.group_members.map((gm: any) => gm.group_id)
        }));
    }

    return (
        <div className="max-w-6xl mx-auto space-y-6 pb-20 h-full">
            <div className="flex items-center gap-3 border-b pb-4">
                <div className="p-2 bg-green-100 text-green-700 rounded-lg">
                    <FolderTree className="h-6 w-6" />
                </div>
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Manage Groups</h1>
                    <p className="text-gray-500 text-sm">
                        班分け・グループの作成とメンバー割り当て
                    </p>
                </div>
            </div>

            <GroupsClient
                teams={myTeams}
                groups={groups}
                members={members}
            />
        </div>
    );
}