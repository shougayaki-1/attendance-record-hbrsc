import { createClient } from "@supabase/supabase-js";
import { Database } from "@/types/supabase";

// Admin Client (RLS回避用)
function createAdminClient() {
    return createClient<Database>(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
        {
            auth: {
                autoRefreshToken: false,
                persistSession: false
            }
        }
    );
}

export async function isGasEmailEnabled(teamId: string): Promise<boolean> {
    const supabase = createAdminClient();

    const { data: team, error } = await supabase
        .from("teams")
        .select("is_gas_enabled")
        .eq("id", teamId)
        .single();

    if (error || !team) {
        console.error("Failed to check GAS status", error);
        return false;
    }

    return team.is_gas_enabled;
}

type TargetParams = {
    targetGradYears?: number[] | null;
    targetGroupIds?: string[] | null;
};

export async function getTargetEmails(teamId: string, params: TargetParams): Promise<string[]> {
    const supabase = createAdminClient();
    const emails = new Set<string>();

    // 1. チーム管理者・スタッフの取得 (常に送信対象とする)
    const { data: admins } = await supabase
        .from("team_admins")
        .select("user_id")
        .eq("team_id", teamId);

    // 2. チームオーナーの取得
    const { data: team } = await supabase
        .from("teams")
        .select("owner_id, fiscal_year_start_month, fiscal_year_start_day")
        .eq("id", teamId)
        .single();

    const adminUserIds = new Set<string>();

    if (team?.owner_id) adminUserIds.add(team.owner_id);
    admins?.forEach(a => adminUserIds.add(a.user_id));

    // 管理者・オーナーのメールアドレス取得
    if (adminUserIds.size > 0) {
        const { data: adminProfiles } = await supabase
            .from("profiles")
            .select("email")
            .in("id", Array.from(adminUserIds))
            .not("email", "is", null);

        adminProfiles?.forEach(p => {
            if (p.email) emails.add(p.email);
        });
    }

    // 3. メンバー（保護者・本人）のフィルタリング
    // ★修正: family_users を join せず、family_id と email を取得する
    const { data: members } = await supabase
        .from("members")
        .select("id, graduation_year, family_id, email, group_members(group_id)")
        .eq("team_id", teamId)
        .eq("status", "active"); // アーカイブ済みは除外

    if (members) {
        // 現在の年度を計算 (簡易ロジック)
        const now = new Date();
        const fMonth = team?.fiscal_year_start_month || 4;
        const currentFY = (now.getMonth() + 1) < fMonth ? now.getFullYear() - 1 : now.getFullYear();

        const targetFamilyIds = new Set<string>();

        members.forEach((m: any) => {
            let isTarget = true;

            // ターゲット指定がある場合のみ絞り込みを行う
            if ((params.targetGradYears?.length || 0) > 0 || (params.targetGroupIds?.length || 0) > 0) {
                isTarget = false;

                // 学年チェック
                if (params.targetGradYears?.length && m.graduation_year) {
                    if (params.targetGradYears.includes(m.graduation_year)) isTarget = true;
                }

                // グループチェック
                if (!isTarget && params.targetGroupIds?.length && m.group_members) {
                    const myGroups = m.group_members.map((gm: any) => gm.group_id);
                    if (myGroups.some((gid: string) => params.targetGroupIds!.includes(gid))) {
                        isTarget = true;
                    }
                }
            }

            if (isTarget) {
                // A. メンバー本人のメールアドレスを追加
                if (m.email) {
                    emails.add(m.email);
                }
                // B. 家族IDを収集 (後でまとめて保護者を引く)
                if (m.family_id) {
                    targetFamilyIds.add(m.family_id);
                }
            }
        });

        // 4. 家族IDから保護者のユーザーIDを取得
        if (targetFamilyIds.size > 0) {
            const { data: familyUsers } = await supabase
                .from("family_users")
                .select("user_id")
                .in("family_id", Array.from(targetFamilyIds));

            const parentUserIds = familyUsers?.map(fu => fu.user_id) || [];

            if (parentUserIds.length > 0) {
                // 5. 保護者のメールアドレスを取得
                const { data: parentProfiles } = await supabase
                    .from("profiles")
                    .select("email")
                    .in("id", parentUserIds)
                    .not("email", "is", null);

                parentProfiles?.forEach(p => {
                    if (p.email) emails.add(p.email);
                });
            }
        }
    }

    return Array.from(emails);
}