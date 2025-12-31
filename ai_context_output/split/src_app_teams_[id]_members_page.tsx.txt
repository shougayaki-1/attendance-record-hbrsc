import { createClient } from "@/utils/supabase/server";
import { MembersGroupsClient } from "./members-groups-client";
import { DEFAULT_GRADE_CONFIG } from "@/lib/grade-logic";
import { Role } from "@/lib/permissions";

export default async function MembersPage({ params }: { params: Promise<{ id: string }> }) {
    const { id: teamId } = await params;
    const supabase = await createClient();

    // 1. グループ取得
    const { data: groups } = await supabase
        .from("groups")
        .select("*")
        .eq("team_id", teamId)
        .order("name");

    // 2. メンバー(選手)取得
    const { data: membersRaw } = await supabase
        .from("members")
        .select("*, group_members(group_id), teams(grade_config, category, owner_id)")
        .eq("team_id", teamId)
        .order("graduation_year", { ascending: false })
        .order("name");

    const members = (membersRaw || []).map((m: any) => ({
        ...m,
        group_ids: m.group_members.map((gm: any) => gm.group_id)
    }));

    // 3. ユーザー(スタッフ/保護者)取得
    // A. 管理者リスト
    const { data: admins } = await supabase
        .from("team_admins")
        .select("user_id, role, profiles(name, email)")
        .eq("team_id", teamId);

    // B. 一般メンバー(保護者)リスト
    // members -> family_users -> profiles
    const { data: families } = await supabase
        .from("members")
        .select("family_users!inner(user_id, profiles(name, email))")
        .eq("team_id", teamId);

    // C. オーナー情報
    const ownerId = membersRaw?.[0]?.teams?.owner_id;
    let ownerProfile = null;
    if (ownerId) {
        const { data } = await supabase.from("profiles").select("name, email").eq("id", ownerId).single();
        ownerProfile = data;
    }

    // 4. ユーザーリストの統合と整形
    const userMap = new Map<string, any>();

    // オーナー
    if (ownerId && ownerProfile) {
        userMap.set(ownerId, {
            id: ownerId,
            name: ownerProfile.name || "Owner",
            email: ownerProfile.email,
            role: "owner" as Role,
            is_parent: false // 後で判定
        });
    }

    // 管理者
    admins?.forEach((a: any) => {
        if (!userMap.has(a.user_id)) {
            userMap.set(a.user_id, {
                id: a.user_id,
                name: a.profiles?.name || "Unknown",
                email: a.profiles?.email,
                role: a.role as Role,
                is_parent: false
            });
        }
    });

    // 一般（保護者）
    families?.forEach((f: any) => {
        // family_usersは配列で返ってくる可能性があるため展開
        const users = Array.isArray(f.family_users) ? f.family_users : [f.family_users];
        users.forEach((u: any) => {
            if (userMap.has(u.user_id)) {
                // 既に管理者として登録されている場合は「親でもある」フラグを立てる
                const existing = userMap.get(u.user_id);
                existing.is_parent = true;
            } else {
                userMap.set(u.user_id, {
                    id: u.user_id,
                    name: u.profiles?.name || "Guardian",
                    email: u.profiles?.email,
                    role: "general" as Role,
                    is_parent: true
                });
            }
        });
    });

    const teamUsers = Array.from(userMap.values());

    const gradeConfig = membersRaw?.[0]?.teams?.grade_config || DEFAULT_GRADE_CONFIG;
    const category = membersRaw?.[0]?.teams?.category || "general";

    return (
        <MembersGroupsClient
            teamId={teamId}
            initialGroups={groups || []}
            initialMembers={members}
            initialTeamUsers={teamUsers} // ★追加
            gradeConfig={gradeConfig}
            teamCategory={category}
        />
    );
}