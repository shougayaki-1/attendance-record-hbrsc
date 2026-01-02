"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { calculateGraduationYearFromDob } from "@/lib/grade-logic";
import { requireAdminRole } from "@/lib/auth-check";
import { ensureDefaultGroups, syncMemberGroups } from "@/actions/member-actions";

// ... (createMemberInvite, acceptMemberInvite は変更なしのため省略) ...
export async function createMemberInvite(teamId: string, memberIds: string[], role: string = 'general') {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Unauthorized");
    if (!(await requireAdminRole(supabase, teamId, user.id))) throw new Error("権限がありません");

    const token = crypto.randomUUID();
    const code = Math.random().toString(36).substring(2, 8).toUpperCase(); // 手動用コード
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    const { error } = await supabase.from("member_invitations").insert({
        token,
        team_id: teamId,
        target_member_ids: memberIds,
        role: role,
        created_by: user.id,
        expires_at: expiresAt,
        code: code // ★追加
    });
    if (error) throw new Error("招待リンクの生成に失敗しました");
    return token;
}

// ... (acceptMemberInvite は変更なし) ...
export async function acceptMemberInvite(token: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "ログインしてください" };

    // tokenで検索
    const { data: invite } = await supabase.from("member_invitations").select("*").eq("token", token).gt("expires_at", new Date().toISOString()).is("used_at", null).single();

    if (!invite) return { success: false, message: "無効な招待リンクです" };

    return await processInvite(supabase, user, invite);
}

// ★追加: コードによる承認処理
export async function acceptMemberInviteByCode(code: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "ログインしてください" };

    // codeで検索 (大文字小文字無視)
    // 注意: codeはユニーク制約がない可能性があるため、有効期限内で最新のものを取得するなどが必要だが、
    // ここでは簡易的にsingle()とし、運用でカバー（重複したらエラー）とするか、limit(1)する。
    const { data: invite } = await supabase.from("member_invitations")
        .select("*")
        .eq("code", code.toUpperCase())
        .gt("expires_at", new Date().toISOString())
        .is("used_at", null)
        .maybeSingle();

    if (!invite) return { success: false, message: "無効な招待コードです" };

    return await processInvite(supabase, user, invite);
}

// 共通処理: 招待データを元に連携を実行
async function processInvite(supabase: any, user: any, invite: any) {
    let { data: familyUser } = await supabase.from("family_users").select("family_id").eq("user_id", user.id).single();

    if (!familyUser) {
        const { data: newFamily, error: createError } = await supabase.from("families").insert({ name: "My Family", owner_id: user.id }).select().single();
        if (createError) return { success: false, message: "家族データの作成に失敗しました" };
        await supabase.from("family_users").insert({ family_id: newFamily.id, user_id: user.id });
        familyUser = { family_id: newFamily.id };
    }

    // メンバーと家族を紐付け
    if (invite.target_member_ids && invite.target_member_ids.length > 0) {
        await supabase.from("members").update({ family_id: familyUser.family_id }).in("id", invite.target_member_ids);

        // 紐付け後にグループ同期を実行（スタッフ権限などが反映される可能性があるため）
        for (const memberId of invite.target_member_ids) {
            await syncMemberGroups(invite.team_id, memberId);
        }
    }

    // 管理者権限の付与
    if (invite.role && invite.role !== 'general') {
        await supabase.from("team_admins").upsert({ team_id: invite.team_id, user_id: user.id, role: invite.role as any }, { onConflict: 'team_id, user_id' });
    }

    // 招待を使用済みにする
    await supabase.from("member_invitations").update({ used_at: new Date().toISOString() }).eq("id", invite.id);

    revalidatePath("/");
    return { success: true };
}


type CsvMemberData = { name: string; birthday: string; parentEmail: string; role?: string; };
type BulkInsertResult = { success: true; invites: { email: string; url: string; code: string; names: string[] }[] } | { success: false; message: string };

export async function bulkInsertMembers(teamId: string, rows: CsvMemberData[], origin: string): Promise<BulkInsertResult> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "Unauthorized" };

    if (!(await requireAdminRole(supabase, teamId, user.id))) return { success: false, message: "権限がありません" };

    // ... (途中省略: insertメンバー処理は同じ) ...
    // ※前回の ensureDefaultGroups の追加などは維持してください

    const { data: team, error: teamError } = await supabase.from("teams").select("*").eq("id", teamId).single();
    if (teamError || !team) return { success: false, message: "チーム情報が取得できません" };

    const baseAge = team.base_graduation_age ?? 12;
    const fMonth = team.fiscal_year_start_month ?? 4;
    const fDay = team.fiscal_year_start_day ?? 1;
    const isSchool = team.category === 'school';

    const insertedMembersMap: Record<number, string> = {};

    try {
        await ensureDefaultGroups(teamId);

        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            if (row.name) {
                let retryCount = 0;
                let inserted = null;
                while (retryCount < 3 && !inserted) {
                    const gradYear = (isSchool && row.birthday)
                        ? calculateGraduationYearFromDob(row.birthday, baseAge, fMonth, fDay)
                        : null;

                    const birthMonth = row.birthday
                        ? new Date(row.birthday).getMonth() + 1
                        : 4;

                    const { data, error } = await supabase.from("members").insert({
                        team_id: teamId,
                        name: row.name,
                        birth_month: isNaN(birthMonth) ? 4 : birthMonth,
                        birthday: row.birthday || null,
                        graduation_year: gradYear,
                        claim_code: Math.random().toString(36).substring(2, 8).toUpperCase(), // 旧コードも一応残す
                        role: row.role || 'general',
                    }).select("id").single();

                    if (!error && data) {
                        inserted = data;
                        await syncMemberGroups(teamId, inserted.id);
                    } else if (error && error.code === '23505') {
                        retryCount++;
                    } else {
                        break;
                    }
                }
                if (inserted) insertedMembersMap[i] = inserted.id;
            }
        }

        const emailGroups: Record<string, { memberIds: string[], role: string, names: string[] }> = {};
        rows.forEach((row, index) => {
            const email = row.parentEmail?.trim().toLowerCase();
            if (!email) return;
            if (!emailGroups[email]) emailGroups[email] = { memberIds: [], role: 'general', names: [] };
            if (insertedMembersMap[index]) emailGroups[email].memberIds.push(insertedMembersMap[index]);
            if (row.name) emailGroups[email].names.push(row.name);
            const roles = ['general', 'coach', 'manager', 'admin'];
            if (roles.indexOf(row.role || 'general') > roles.indexOf(emailGroups[email].role)) {
                emailGroups[email].role = row.role || 'general';
            }
        });

        const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
        const invites = [];

        for (const [email, group] of Object.entries(emailGroups)) {
            try {
                const token = crypto.randomUUID();
                // ★追加: 6桁のコード生成
                const code = Math.random().toString(36).substring(2, 8).toUpperCase();

                await supabase.from("member_invitations").insert({
                    token,
                    team_id: teamId,
                    target_member_ids: group.memberIds,
                    role: group.role,
                    created_by: user.id,
                    expires_at: expiresAt,
                    email: email, // ★追加
                    code: code    // ★追加
                });
                // 結果にコードを含める
                invites.push({ email, url: `${origin}/invite/member/${token}`, code, names: group.names });
            } catch (e) {
                console.error(`Invite creation failed for ${email}`, e);
            }
        }

        revalidatePath(`/teams/${teamId}/members`);
        return { success: true, invites };
    } catch (e: any) {
        return { success: false, message: "インポート処理中に予期せぬエラーが発生しました" };
    }
}