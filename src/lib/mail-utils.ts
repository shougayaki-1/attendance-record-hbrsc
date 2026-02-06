import { createClient } from "@supabase/supabase-js";
import { Database } from "@/types/supabase";
import { env } from "@/env";

// Admin Client (RLS回避用)
function createAdminClient() {
    return createClient<Database>(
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

        if (adminProfiles) {
            adminProfiles.forEach(p => {
                if (p.email) emails.add(p.email);
            });
        }
    }

    // 3. メンバー（保護者・本人・追加通知先）のフィルタリング
    const { data: members } = await supabase
        .from("members")
        .select("id, graduation_year, family_id, email, group_members(group_id)")
        .eq("team_id", teamId)
        .eq("status", "active");

    if (members) {
        const targetFamilyIds = new Set<string>();

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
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
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    const myGroups = m.group_members.map((gm: any) => gm.group_id);
                    if (myGroups.some((gid: string) => params.targetGroupIds!.includes(gid))) {
                        isTarget = true;
                    }
                }
            }

            if (isTarget) {
                // A. メンバー本人のメールアドレス
                if (m.email) {
                    emails.add(m.email);
                }
                // B. 家族IDを収集
                if (m.family_id) {
                    targetFamilyIds.add(m.family_id);
                }
            }
        });

        if (targetFamilyIds.size > 0) {
            const familyIdArray = Array.from(targetFamilyIds);

            // 4. 家族IDから「アプリ連携済みユーザー」のメールを取得
            const { data: familyUsers } = await supabase
                .from("family_users")
                .select("user_id")
                .in("family_id", familyIdArray);

            let parentUserIds: string[] = [];
            if (familyUsers) {
                parentUserIds = familyUsers.map(fu => fu.user_id);
            }

            if (parentUserIds.length > 0) {
                const { data: parentProfiles } = await supabase
                    .from("profiles")
                    .select("email")
                    .in("id", parentUserIds)
                    .not("email", "is", null);

                if (parentProfiles) {
                    parentProfiles.forEach(p => {
                        if (p.email) emails.add(p.email);
                    });
                }
            }

            // 5. ★追加: 家族IDから「通知専用メールアドレス (additional_emails)」を取得
            // ※ familiesテーブル定義を拡張した前提で、型定義ファイルが反映されていない場合はキャスト等で対応
            const { data: families } = await supabase
                .from("families")
                .select("additional_emails")
                .in("id", familyIdArray);

            if (families) {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                families.forEach((f: any) => {
                    if (Array.isArray(f.additional_emails)) {
                        f.additional_emails.forEach((email: string) => {
                            if (email) emails.add(email);
                        });
                    }
                });
            }
        }
    }

    return Array.from(emails);
}