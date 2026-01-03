"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { calculateGraduationYearFromDob } from "@/lib/grade-logic";
import { requireAdminRole } from "@/lib/auth-check";
import { ensureDefaultGroups, syncMemberGroups } from "@/actions/member-actions"; // パス修正

// ... (createMemberInvite, acceptMemberInvite, acceptMemberInviteByCode, processInvite は変更なし) ...
// ※実際の実装では、これらの関数も前回の状態のまま保持してください。

export async function createMemberInvite(teamId: string, memberIds: string[], role: string = 'general') {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Unauthorized");
    if (!(await requireAdminRole(supabase, teamId, user.id))) throw new Error("権限がありません");

    const token = crypto.randomUUID();
    const code = Math.random().toString(36).substring(2, 8).toUpperCase();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    const { error } = await supabase.from("member_invitations").insert({
        token,
        team_id: teamId,
        target_member_ids: memberIds,
        role: role,
        created_by: user.id,
        expires_at: expiresAt,
        code: code
    });
    if (error) throw new Error("招待リンクの生成に失敗しました");
    return token;
}

export async function acceptMemberInvite(token: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "ログインしてください" };

    const { data: invite } = await supabase.from("member_invitations").select("*").eq("token", token).gt("expires_at", new Date().toISOString()).is("used_at", null).single();

    if (!invite) return { success: false, message: "無効な招待リンクです" };

    return await processInvite(supabase, user, invite);
}

export async function acceptMemberInviteByCode(code: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "ログインしてください" };

    const { data: invite } = await supabase.from("member_invitations")
        .select("*")
        .eq("code", code.toUpperCase())
        .gt("expires_at", new Date().toISOString())
        .is("used_at", null)
        .maybeSingle();

    if (!invite) return { success: false, message: "無効な招待コードです" };

    return await processInvite(supabase, user, invite);
}

async function processInvite(supabase: any, user: any, invite: any) {
    let { data: familyUser } = await supabase.from("family_users").select("family_id").eq("user_id", user.id).single();

    if (!familyUser) {
        const { data: newFamily, error: createError } = await supabase.from("families").insert({ name: "My Family", owner_id: user.id }).select().single();
        if (createError) return { success: false, message: "家族データの作成に失敗しました" };
        await supabase.from("family_users").insert({ family_id: newFamily.id, user_id: user.id });
        familyUser = { family_id: newFamily.id };
    }

    if (invite.target_member_ids && invite.target_member_ids.length > 0) {
        await supabase.from("members").update({ family_id: familyUser.family_id }).in("id", invite.target_member_ids);

        for (const memberId of invite.target_member_ids) {
            await syncMemberGroups(invite.team_id, memberId);
        }
    }

    if (invite.role && invite.role !== 'general') {
        await supabase.from("team_admins").upsert({ team_id: invite.team_id, user_id: user.id, role: invite.role as any }, { onConflict: 'team_id, user_id' });
    }

    await supabase.from("member_invitations").update({ used_at: new Date().toISOString() }).eq("id", invite.id);

    revalidatePath("/");
    return { success: true };
}

// 招待一覧取得
export async function getTeamInvitations(teamId: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return [];

    if (!(await requireAdminRole(supabase, teamId, user.id))) return [];

    const { data: invitations } = await supabase
        .from("member_invitations")
        .select("*")
        .eq("team_id", teamId)
        .gt("expires_at", new Date().toISOString())
        .is("used_at", null)
        .order("created_at", { ascending: false });

    if (!invitations) return [];

    const allTargetIds = Array.from(new Set(invitations.flatMap(i => i.target_member_ids)));

    let memberNamesMap = new Map<string, string>();
    if (allTargetIds.length > 0) {
        const { data: members } = await supabase
            .from("members")
            .select("id, name")
            .in("id", allTargetIds);
        members?.forEach(m => memberNamesMap.set(m.id, m.name));
    }

    return invitations.map(inv => ({
        ...inv,
        target_names: inv.target_member_ids.map(id => memberNamesMap.get(id) || "不明").join(", ")
    }));
}

// 招待取り消し
export async function cancelInvitation(inviteId: string, teamId: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    if (!(await requireAdminRole(supabase, teamId, user.id))) return { error: "権限がありません" };

    const { error } = await supabase.from("member_invitations").delete().eq("id", inviteId);
    if (error) return { error: "削除に失敗しました" };

    // メンバー管理ページを更新
    revalidatePath(`/teams/${teamId}/members`);
    return { success: true };
}

type CsvMemberData = { name: string; birthday: string; parentEmail: string; role?: string; };
type BulkInsertResult = { success: true; invites: { email: string; url: string; code: string; names: string[] }[] } | { success: false; message: string };

// ★修正: expiresIn パラメータを追加
export async function bulkInsertMembers(teamId: string, rows: CsvMemberData[], origin: string, expiresIn: string = "30"): Promise<BulkInsertResult> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "Unauthorized" };

    if (!(await requireAdminRole(supabase, teamId, user.id))) return { success: false, message: "権限がありません" };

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
                        claim_code: Math.random().toString(36).substring(2, 8).toUpperCase(),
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

        // ★修正: 有効期限の計算
        let expiresAtDate: Date;
        if (expiresIn === "forever") {
            expiresAtDate = new Date();
            expiresAtDate.setFullYear(expiresAtDate.getFullYear() + 100);
        } else {
            const days = parseInt(expiresIn);
            expiresAtDate = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
        }
        const expiresAt = expiresAtDate.toISOString();

        const invites = [];

        for (const [email, group] of Object.entries(emailGroups)) {
            try {
                const token = crypto.randomUUID();
                const code = Math.random().toString(36).substring(2, 8).toUpperCase();

                await supabase.from("member_invitations").insert({
                    token,
                    team_id: teamId,
                    target_member_ids: group.memberIds,
                    role: group.role,
                    created_by: user.id,
                    expires_at: expiresAt, // 計算した日時を使用
                    email: email,
                    code: code
                });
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