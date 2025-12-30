import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { MembersClient } from "./members-client";
import { Users } from "lucide-react";

export default async function ManageMembersPage({
    searchParams,
}: {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    // 1. 管理権限のあるチームを取得 (プルダウン用)
    const { data: adminTeams } = await supabase
        .from("team_admins")
        .select("team_id, teams(id, name, category)")
        .eq("user_id", user.id);

    if (!adminTeams || adminTeams.length === 0) {
        return (
            <div className="p-8 text-center text-gray-500">
                管理権限を持つチームがありません。
            </div>
        );
    }

    const myTeams = adminTeams.map((t: any) => t.teams);

    // 2. 選択されたチームIDを取得
    const selectedTeamId = (await searchParams).teamId as string;

    // 3. 選択されている場合のみ、そのチームのメンバーを取得
    let members: any[] = [];

    if (selectedTeamId) {
        // セキュリティチェック: 選択されたIDが、本当に自分が管理しているチームか確認
        const isMyTeam = myTeams.some((t: any) => t.id === selectedTeamId);

        if (isMyTeam) {
            const { data } = await supabase
                .from("members")
                .select("*, teams(name, category)")
                .eq("team_id", selectedTeamId) // ★単一チームで絞り込み
                .order("graduation_year", { ascending: false })
                .order("name", { ascending: true });

            members = data || [];
        }
    }

    return (
        <div className="max-w-5xl mx-auto space-y-6">
            <div className="flex items-center gap-3 border-b pb-4">
                <div className="p-2 bg-blue-100 text-blue-700 rounded-lg">
                    <Users className="h-6 w-6" />
                </div>
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Manage Members</h1>
                    <p className="text-gray-500 text-sm">
                        メンバーの削除・連携解除
                    </p>
                </div>
            </div>

            <MembersClient
                members={members}
                teams={myTeams}
            />
        </div>
    );
}