import { createClient } from "@/utils/supabase/server";
import { MembersGroupsClient } from "./members-groups-client";
import { DEFAULT_GRADE_CONFIG, GradeConfig } from "@/lib/grade-logic";
import { Role, hasRole } from "@/lib/permissions";
import { redirect } from "next/navigation";
import { UnifiedMember } from "@/types/app";
import { Database } from "@/types/supabase";
import { getTeamInvitations } from "@/actions/member-invite-actions";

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
    const [groupsRes, membersRaw, invitations] = await Promise.all([
        supabase.from("groups").select("*").eq("team_id", teamId).order("name"),
        supabase.from("members").select("*, group_members(group_id)").eq("team_id", teamId).order("graduation_year", { ascending: true }).order("name"),
        getTeamInvitations(teamId)
    ]);

    const allGroups: Group[] = groupsRes.data || [];

    // --- メールアドレス解決ロジックの追加 ---

    // 1. 連携済み家族の保護者メールを取得
    // family_id を抽出
    const familyIds = Array.from(new Set(membersRaw.data?.map((m: any) => m.family_id).filter(Boolean))) as string[];
    const familyEmailMap = new Map<string, string>();

    if (familyIds.length > 0) {
        // family_users 経由で profiles の email を取得
        const { data: familyUsers } = await supabase
            .from("family_users")
            .select("family_id, user_id, profiles(email)")
            .in("family_id", familyIds);

        familyUsers?.forEach((fu: any) => {
            // profiles は結合の関係上、配列かオブジェクトで返る可能性があるが、通常は1:1ならオブジェクト
            const profile = Array.isArray(fu.profiles) ? fu.profiles[0] : fu.profiles;
            // 既にその家族のメールがセットされていなければセット（とりあえず最初の一人）
            if (profile?.email && !familyEmailMap.has(fu.family_id)) {
                familyEmailMap.set(fu.family_id, profile.email);
            }
        });
    }

    // 2. 招待中のメールアドレスをマッピング (memberId -> email)
    const inviteEmailMap = new Map<string, string>();
    invitations.forEach((inv: any) => {
        if (inv.email && inv.target_member_ids) {
            inv.target_member_ids.forEach((mid: string) => {
                inviteEmailMap.set(mid, inv.email);
            });
        }
    });

    // ----------------------------------------

    // Membersテーブルのデータを整形
    const membersMap = new Map<string, UnifiedMember>();

    membersRaw.data?.forEach((m: any) => {
        const groupIds = m.group_members.map((gm: any) => gm.group_id);

        // メールの決定: 連携済みメール > 招待中メール
        let email = null;
        if (m.family_id) {
            email = familyEmailMap.get(m.family_id);
        }
        if (!email) {
            email = inviteEmailMap.get(m.id);
        }

        membersMap.set(m.id, {
            ...m,
            group_ids: groupIds,
            email: email, // ここにセット
        });
    });

    // オーナーをリストに追加
    if (team.owner_id) {
        const { data: ownerProfile } = await supabase.from("profiles").select("name, email").eq("id", team.owner_id).single();

        membersMap.set(team.owner_id, {
            id: team.owner_id, // Virtual ID
            team_id: teamId,
            name: ownerProfile?.name || "Owner",
            role: 'owner',
            is_owner: true,
            email: ownerProfile?.email,
            group_ids: [],
            status: 'active',
            birth_month: 4,
            claim_code: "OWNER",
            created_at: new Date().toISOString(),
            avatar_url: null,
            family_id: null,
            graduation_year: null,
            birthday: null,
        } as unknown as UnifiedMember);
    }

    const unifiedMembers = Array.from(membersMap.values());

    const gradeConfig = (team.grade_config && typeof team.grade_config === 'object' && Array.isArray(team.grade_config))
        ? (team.grade_config as unknown as GradeConfig[])
        : DEFAULT_GRADE_CONFIG;

    return (
        <MembersGroupsClient
            teamId={teamId}
            teamName={team.name}
            initialGroups={allGroups}
            initialMembers={unifiedMembers}
            gradeConfig={gradeConfig}
            teamCategory={team?.category || "general"}
            fMonth={team?.fiscal_year_start_month || 4}
            fDay={team?.fiscal_year_start_day || 1}
            baseGraduationAge={team.base_graduation_age ?? 12}
            invitations={invitations}
        />
    );
}