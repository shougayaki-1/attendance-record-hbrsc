import { createClient } from "@/utils/supabase/server";
import { MembersGroupsClient } from "./members-groups-client";
import { DEFAULT_GRADE_CONFIG, GradeConfig } from "@/lib/grade-logic";
import { Role, hasRole } from "@/lib/permissions";
import { redirect } from "next/navigation";
import { UnifiedMember } from "@/types/app";
import { Database } from "@/types/supabase";

type Group = Database['public']['Tables']['groups']['Row'];

export default async function MembersPage({ params }: { params: Promise<{ id: string }> }) {
    const { id: teamId } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    const { data: team } = await supabase.from("teams").select("*, base_graduation_age").eq("id", teamId).single();
    if (!team) redirect("/");

    let myRole: Role = 'general';
    if (team.owner_id === user.id) {
        myRole = 'owner';
    } else {
        const { data: admin } = await supabase.from("team_admins").select("role").eq("team_id", teamId).eq("user_id", user.id).single();
        if (admin) myRole = admin.role as Role;
    }

    if (!hasRole(myRole, 'admin')) {
        redirect(`/teams/${teamId}/dashboard`);
    }

    // データ取得
    const [groupsRes, membersRaw, adminsRes] = await Promise.all([
        supabase.from("groups").select("*").eq("team_id", teamId).order("name"),
        supabase.from("members").select("*, group_members(group_id)").eq("team_id", teamId).order("graduation_year", { ascending: true }).order("name"),
        supabase.from("team_admins").select("user_id, role, profiles(name, email)").eq("team_id", teamId),
    ]);

    const allGroups: Group[] = groupsRes.data || [];

    // 1. Membersテーブルのデータを整形
    const membersMap = new Map<string, UnifiedMember>();

    membersRaw.data?.forEach((m: any) => {
        const groupIds = m.group_members.map((gm: any) => gm.group_id);

        membersMap.set(m.id, {
            ...m,
            group_ids: groupIds,
        });
    });

    // 2. オーナーをリストに追加
    if (team.owner_id) {
        const { data: ownerProfile } = await supabase.from("profiles").select("name, email").eq("id", team.owner_id).single();

        membersMap.set(team.owner_id, {
            id: team.owner_id, // Virtual ID (User ID)
            team_id: teamId,
            name: ownerProfile?.name || "Owner",
            role: 'owner',
            is_owner: true,
            email: ownerProfile?.email,
            group_ids: [],
            status: 'active',
            birth_month: 4, // dummy
            claim_code: "OWNER", // dummy
            created_at: new Date().toISOString(),

            // 不足プロパティをnull埋め
            avatar_url: null,
            family_id: null,
            graduation_year: null,
            birthday: null,
        } as unknown as UnifiedMember);
    }

    // リスト化
    const unifiedMembers = Array.from(membersMap.values());

    const gradeConfig = (team.grade_config && typeof team.grade_config === 'object' && Array.isArray(team.grade_config))
        ? (team.grade_config as unknown as GradeConfig[])
        : DEFAULT_GRADE_CONFIG;

    return (
        <MembersGroupsClient
            teamId={teamId}
            initialGroups={allGroups}
            initialMembers={unifiedMembers}
            // ★修正: initialTeamUsers は渡さない
            gradeConfig={gradeConfig}
            teamCategory={team?.category || "general"}
            fMonth={team?.fiscal_year_start_month || 4}
            fDay={team?.fiscal_year_start_day || 1}
            baseGraduationAge={team.base_graduation_age ?? 12}
        />
    );
}