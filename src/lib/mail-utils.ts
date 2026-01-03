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

// 将来的な課金チェック用のプレースホルダー
export async function isGasEmailEnabled(teamId: string): Promise<boolean> {
    // 将来ここへ DBの teams.is_premium などをチェックする処理を入れる
    // 現在は常に true を返す
    return true;
}

type TargetParams = {
    targetGradYears?: number[] | null;
    targetGroupIds?: string[] | null;
};

export async function getTargetEmails(teamId: string, params: TargetParams): Promise<string[]> {
    const supabase = createAdminClient();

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

    const targetUserIds = new Set<string>();

    if (team?.owner_id) targetUserIds.add(team.owner_id);
    admins?.forEach(a => targetUserIds.add(a.user_id));

    // 3. メンバー（保護者）のフィルタリング
    // グループ情報も含めて取得
    const { data: members } = await supabase
        .from("members")
        .select("id, graduation_year, family_users(user_id), group_members(group_id)")
        .eq("team_id", teamId)
        .eq("status", "active"); // アーカイブ済みは除外

    if (members) {
        // 現在の年度を計算 (簡易ロジック)
        const now = new Date();
        const fMonth = team?.fiscal_year_start_month || 4;
        // 4月始まりの場合、1~3月は前年度
        const currentFY = (now.getMonth() + 1) < fMonth ? now.getFullYear() - 1 : now.getFullYear();

        members.forEach((m: any) => {
            const familyUsers = Array.isArray(m.family_users) ? m.family_users : [m.family_users];

            let isTarget = true;

            // ターゲット指定がある場合のみ絞り込みを行う
            if ((params.targetGradYears?.length || 0) > 0 || (params.targetGroupIds?.length || 0) > 0) {
                isTarget = false;

                // 学年チェック
                if (params.targetGradYears?.length && m.graduation_year) {
                    // DBには卒業年度が入っているため、そのまま比較
                    // (またはUI側から渡ってくるのがoffsetなら変換が必要だが、ここではgradYearsそのものが渡ってくる想定)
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
                familyUsers.forEach((fu: any) => {
                    if (fu && fu.user_id) targetUserIds.add(fu.user_id);
                });
            }
        });
    }

    if (targetUserIds.size === 0) return [];

    // 4. メールアドレスの取得
    const { data: profiles } = await supabase
        .from("profiles")
        .select("email")
        .in("id", Array.from(targetUserIds))
        .not("email", "is", null);

    // 重複を除去して返す
    const emails = new Set<string>();
    profiles?.forEach(p => {
        if (p.email) emails.add(p.email);
    });

    return Array.from(emails);
}