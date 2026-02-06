import { createClient } from "@/utils/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { MembersGroupsClient } from "./members-groups-client";
import { DEFAULT_GRADE_CONFIG, GradeConfig } from "@/lib/grade-logic";
import { Role, hasRole } from "@/lib/permissions";
import { redirect } from "next/navigation";
import { UnifiedMember } from "@/types/app";
import { Database } from "@/types/supabase";
import { getTeamInvitations } from "@/actions/member-invite-actions";
import { safeParseTeam } from "@/lib/type-guards";
import { env } from "@/env";

type Group = Database['public']['Tables']['groups']['Row'];

// Admin Client 作成用ヘルパー
function createAdminClient() {
    return createSupabaseClient<Database>(
        env.NEXT_PUBLIC_SUPABASE_URL,
        env.SUPABASE_SERVICE_ROLE_KEY,
        {
            auth: {
                autoRefreshToken: false,
                persistSession: false
            }
        }
    );
}

export default async function MembersPage({ params }: { params: Promise<{ id: string }> }) {
    const { id: teamId } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    // 1. 権限チェック (通常クライアント)
    const { data: teamRaw } = await supabase.from("teams").select("*, base_graduation_age").eq("id", teamId).single();
    const team = safeParseTeam(teamRaw);
    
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

    // 2. データ取得 (Admin Clientで確実に取得)
    const supabaseAdmin = createAdminClient();

    // A. 基本データ取得 (メンバーとグループはここで取得)
    // ネストを深くせず、必要なIDだけを取ってくる
    const [groupsRes, membersRes, invitations] = await Promise.all([
        supabaseAdmin.from("groups").select("*").eq("team_id", teamId).order("name"),
        supabaseAdmin.from("members")
            .select("*, group_members(group_id)") // family情報はIDのみ利用し、後で別クエリで取得
            .eq("team_id", teamId)
            .order("graduation_year", { ascending: true })
            .order("name"),
        getTeamInvitations(teamId)
    ]);

    const allGroups: Group[] = groupsRes.data || [];
    const rawMembers = membersRes.data || [];

    // B. 関連データのID収集
    const familyIds = Array.from(new Set(rawMembers.map(m => m.family_id).filter(Boolean))) as string[];
    
    // C. 家族・プロフィール情報の取得 (分割クエリ)
    const familyProfilesMap = new Map<string, string>(); // family_id -> email

    if (familyIds.length > 0) {
        // family_users を取得
        const { data: familyUsers } = await supabaseAdmin
            .from("family_users")
            .select("family_id, user_id")
            .in("family_id", familyIds);
        
        const userIds = Array.from(new Set(familyUsers?.map(fu => fu.user_id) || []));

        if (userIds.length > 0) {
            // profiles (email) を取得
            const { data: profiles } = await supabaseAdmin
                .from("profiles")
                .select("id, email")
                .in("id", userIds);
            
            // マッピング作成: UserID -> Email
            const userEmailMap = new Map(profiles?.map(p => [p.id, p.email]));

            // マッピング作成: FamilyID -> Email (代表1つ)
            familyUsers?.forEach(fu => {
                const email = userEmailMap.get(fu.user_id);
                if (email && !familyProfilesMap.has(fu.family_id)) {
                    familyProfilesMap.set(fu.family_id, email);
                }
            });
        }
    }

    // D. 招待情報のマッピング
    const inviteInfoMap = new Map<string, { email: string | null; code: string | null; pin: string | null; token: string }>();
    invitations.forEach((inv) => {
        if (inv.target_member_ids) {
            inv.target_member_ids.forEach((mid: string) => {
                if (!inviteInfoMap.has(mid)) {
                    inviteInfoMap.set(mid, {
                        email: inv.email,
                        code: inv.code,
                        pin: inv.pin,
                        token: inv.token
                    });
                }
            });
        }
    });

    // E. データ結合
    const membersMap = new Map<string, UnifiedMember>();

    rawMembers.forEach((m: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
        const groupIds = m.group_members.map((gm: any) => gm.group_id); // eslint-disable-line @typescript-eslint/no-explicit-any
        const inviteInfo = inviteInfoMap.get(m.id);

        // メールアドレス決定ロジック
        let email = m.email; // 本人のメール
        
        if (!email && inviteInfo?.email) {
            email = inviteInfo.email; // 招待中のメール
        }
        
        if (!email && m.family_id) {
            email = familyProfilesMap.get(m.family_id) || null; // 家族(保護者)のメール
        }

        let displayCode = m.claim_code;
        let displayPin = null;
        let inviteToken = null;

        if (!m.family_id && inviteInfo) {
            displayCode = inviteInfo.code;
            displayPin = inviteInfo.pin;
            inviteToken = inviteInfo.token;
        }

        membersMap.set(m.id, {
            ...m,
            group_ids: groupIds,
            email: email,
            claim_code: displayCode,
            pin: displayPin,
            invite_token: inviteToken
        });
    });

    // オーナーの追加
    if (team.owner_id) {
        const { data: ownerProfile } = await supabaseAdmin.from("profiles").select("name, email").eq("id", team.owner_id).single();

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
            invitations={invitations as any} // eslint-disable-line @typescript-eslint/no-explicit-any
        />
    );
}