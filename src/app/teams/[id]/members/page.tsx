import { createClient } from "@/utils/supabase/server";
import { MembersGroupsClient } from "./members-groups-client";
import { DEFAULT_GRADE_CONFIG, GradeConfig } from "@/lib/grade-logic";
import { Role, hasRole } from "@/lib/permissions";
import { redirect } from "next/navigation";
import { MemberWithGroups, TeamUser } from "./types";

export default async function MembersPage({ params }: { params: Promise<{ id: string }> }) {
    const { id: teamId } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    const { data: team } = await supabase.from("teams").select("*").eq("id", teamId).single();
    if (!team) redirect("/");

    // 権限チェック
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
    const [groupsRes, membersRaw, adminsRes, familiesRes] = await Promise.all([
        supabase.from("groups").select("*").eq("team_id", teamId).order("name"),
        supabase.from("members").select("*, group_members(group_id)").eq("team_id", teamId).order("graduation_year", { ascending: true }).order("name"),
        supabase.from("team_admins").select("user_id, role, profiles(name, email)").eq("team_id", teamId),
        // メンバーの保護者情報を取得
        supabase.from("members").select("family_users!inner(user_id, profiles(name, email))").eq("team_id", teamId)
    ]);

    // MemberWithGroups 型への変換
    const members: MemberWithGroups[] = (membersRaw.data || []).map((m: any) => ({
        ...m,
        group_ids: m.group_members.map((gm: any) => gm.group_id)
    }));

    // スタッフ・保護者リストの作成
    const userMap = new Map<string, TeamUser>();

    // 1. オーナーを追加
    if (team?.owner_id) {
        const { data: op } = await supabase.from("profiles").select("name, email").eq("id", team.owner_id).single();
        userMap.set(team.owner_id, {
            id: team.owner_id,
            name: op?.name || "Owner",
            email: op?.email || null,
            role: "owner",
            is_parent: false
        });
    }

    // 2. 管理者を追加
    adminsRes.data?.forEach((a: any) => {
        const profile = Array.isArray(a.profiles) ? a.profiles[0] : a.profiles;
        if (!userMap.has(a.user_id)) {
            userMap.set(a.user_id, {
                id: a.user_id,
                name: profile?.name || "Staff",
                email: profile?.email || null,
                role: a.role as Role,
                is_parent: false
            });
        }
    });

    // 3. 保護者を追加 (既存ユーザーなら is_parent フラグを立てる)
    familiesRes.data?.forEach((f: any) => {
        // family_users は inner join なので必ずデータがあるはずだが、配列の可能性を考慮
        const users = Array.isArray(f.family_users) ? f.family_users : [f.family_users];

        users.forEach((u: any) => {
            if (!u) return;
            const profile = Array.isArray(u.profiles) ? u.profiles[0] : u.profiles;

            if (userMap.has(u.user_id)) {
                // 既にスタッフとして登録されている場合
                const existing = userMap.get(u.user_id)!;
                userMap.set(u.user_id, { ...existing, is_parent: true });
            } else {
                // 新規追加 (一般メンバー扱い)
                userMap.set(u.user_id, {
                    id: u.user_id,
                    name: profile?.name || "Parent",
                    email: profile?.email || null,
                    role: "general",
                    is_parent: true
                });
            }
        });
    });

    // GradeConfig の安全なキャスト
    const gradeConfig = (team.grade_config && typeof team.grade_config === 'object' && Array.isArray(team.grade_config))
        ? (team.grade_config as unknown as GradeConfig[])
        : DEFAULT_GRADE_CONFIG;

    return (
        <MembersGroupsClient
            teamId={teamId}
            initialGroups={groupsRes.data || []}
            initialMembers={members}
            initialTeamUsers={Array.from(userMap.values())}
            gradeConfig={gradeConfig}
            teamCategory={team?.category || "general"}
            fMonth={team?.fiscal_year_start_month || 4}
            fDay={team?.fiscal_year_start_day || 1}
        />
    );
}