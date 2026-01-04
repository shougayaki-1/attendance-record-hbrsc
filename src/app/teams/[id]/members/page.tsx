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

    // --- メールアドレス・招待コード・PIN・トークン解決ロジック ---

    const familyIds = Array.from(new Set(membersRaw.data?.map((m: any) => m.family_id).filter(Boolean))) as string[];
    const familyEmailMap = new Map<string, string>();

    if (familyIds.length > 0) {
        const { data: familyUsers } = await supabase
            .from("family_users")
            .select("family_id, user_id, profiles(email)")
            .in("family_id", familyIds);

        familyUsers?.forEach((fu: any) => {
            const profile = Array.isArray(fu.profiles) ? fu.profiles[0] : fu.profiles;
            if (profile?.email && !familyEmailMap.has(fu.family_id)) {
                familyEmailMap.set(fu.family_id, profile.email);
            }
        });
    }

    // 招待情報をマッピング (tokenも追加)
    const inviteInfoMap = new Map<string, { email: string | null; code: string | null; pin: string | null; token: string }>();

    invitations.forEach((inv) => {
        if (inv.target_member_ids) {
            inv.target_member_ids.forEach((mid: string) => {
                if (!inviteInfoMap.has(mid)) {
                    inviteInfoMap.set(mid, {
                        email: inv.email,
                        code: inv.code,
                        pin: inv.pin,
                        token: inv.token // ★追加
                    });
                }
            });
        }
    });

    const membersMap = new Map<string, UnifiedMember>();

    membersRaw.data?.forEach((m: any) => {
        const groupIds = m.group_members.map((gm: any) => gm.group_id);
        const inviteInfo = inviteInfoMap.get(m.id);

        let email = m.email;
        if (!email && inviteInfo?.email) {
            email = inviteInfo.email;
        }
        if (!email && m.family_id) {
            email = familyEmailMap.get(m.family_id);
        }

        let displayCode = m.claim_code;
        let displayPin = null;
        let inviteToken = null;

        if (!m.family_id && inviteInfo) {
            displayCode = inviteInfo.code;
            displayPin = inviteInfo.pin;
            inviteToken = inviteInfo.token; // ★追加
        }

        membersMap.set(m.id, {
            ...m,
            group_ids: groupIds,
            email: email,
            claim_code: displayCode,
            pin: displayPin,
            invite_token: inviteToken // ★追加
        });
    });

    if (team.owner_id) {
        const { data: ownerProfile } = await supabase.from("profiles").select("name, email").eq("id", team.owner_id).single();

        membersMap.set(team.owner_id, {
            id: team.owner_id,
            team_id: teamId,
            name: ownerProfile?.name || "Owner",
            role: 'owner',
            is_owner: true,
            email: ownerProfile?.email,
            group_ids: [],
            status: 'active',
            birth_month: 4,
            claim_code: "OWNER",
            pin: null,
            created_at: new Date().toISOString(),
            avatar_url: null,
            family_id: null,
            graduation_year: null,
            birthday: null,
            invite_token: null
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
            invitations={invitations as any}
        />
    );
}