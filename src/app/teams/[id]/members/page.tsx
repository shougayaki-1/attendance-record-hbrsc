import { createClient } from "@/utils/supabase/server";
import { MembersGroupsClient } from "./members-groups-client";
import { DEFAULT_GRADE_CONFIG } from "@/lib/grade-logic";

export default async function MembersPage({ params }: { params: Promise<{ id: string }> }) {
    const { id: teamId } = await params;
    const supabase = await createClient();

    // 1. グループ取得
    const { data: groups } = await supabase
        .from("groups")
        .select("*")
        .eq("team_id", teamId)
        .order("name");

    // 2. メンバー取得 (所属グループも含める)
    const { data: membersRaw } = await supabase
        .from("members")
        .select("*, group_members(group_id), teams(grade_config, category)")
        .eq("team_id", teamId)
        .order("graduation_year", { ascending: false }) // 学年順
        .order("name");

    // データ整形
    const members = (membersRaw || []).map((m: any) => ({
        ...m,
        group_ids: m.group_members.map((gm: any) => gm.group_id)
    }));

    // チーム設定（学年表記用）
    const gradeConfig = membersRaw?.[0]?.teams?.grade_config || DEFAULT_GRADE_CONFIG;
    const category = membersRaw?.[0]?.teams?.category || "general";

    return (
        <MembersGroupsClient 
            teamId={teamId}
            initialGroups={groups || []}
            initialMembers={members}
            gradeConfig={gradeConfig}
            teamCategory={category}
        />
    );
}