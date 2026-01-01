"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { calculateGraduationYearFromDob } from "@/lib/grade-logic";

async function checkAdminRole(supabase: any, teamId: string, userId: string) {
    const { data: team } = await supabase.from("teams").select("owner_id").eq("id", teamId).single();
    if (team?.owner_id === userId) return true;
    const { data: admin } = await supabase.from("team_admins").select("role").eq("team_id", teamId).eq("user_id", userId).single();
    return admin && admin.role === 'admin';
}

export async function createMemberInvite(teamId: string, memberIds: string[], role: string = 'general') {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Unauthorized");

    if (!(await checkAdminRole(supabase, teamId, user.id))) throw new Error("権限がありません");

    const token = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    const { error } = await supabase.from("member_invitations").insert({
        token, team_id: teamId, target_member_ids: memberIds, role: role, created_by: user.id, expires_at: expiresAt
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

    let { data: familyUser } = await supabase.from("family_users").select("family_id").eq("user_id", user.id).single();

    if (!familyUser) {
        const { data: newFamily, error: createError } = await supabase.from("families").insert({ name: "My Family", owner_id: user.id }).select().single();
        if (createError) return { success: false, message: "家族データの作成に失敗しました" };
        await supabase.from("family_users").insert({ family_id: newFamily.id, user_id: user.id });
        familyUser = { family_id: newFamily.id };
    }

    if (invite.target_member_ids && invite.target_member_ids.length > 0) {
        await supabase.from("members").update({ family_id: familyUser.family_id }).in("id", invite.target_member_ids);
    }

    if (invite.role && invite.role !== 'general') {
        await supabase.from("team_admins").upsert({ team_id: invite.team_id, user_id: user.id, role: invite.role }, { onConflict: 'team_id, user_id' });
    }

    await supabase.from("member_invitations").update({ used_at: new Date().toISOString() }).eq("id", invite.id);
    revalidatePath("/");
    return { success: true };
}

type CsvMemberData = { name: string; birthday: string; parentEmail: string; role?: string; };
type BulkInsertResult = { success: true; invites: { email: string; url: string; names: string[] }[] } | { success: false; message: string };

export async function bulkInsertMembers(teamId: string, rows: CsvMemberData[], origin: string): Promise<BulkInsertResult> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "Unauthorized" };

    if (!(await checkAdminRole(supabase, teamId, user.id))) return { success: false, message: "権限がありません" };

    const { data: team, error: teamError } = await supabase.from("teams").select("*").eq("id", teamId).single();
    if (teamError) return { success: false, message: "チーム情報が取得できません" };

    const baseAge = (team as any).base_graduation_age || 12;
    const fMonth = team.fiscal_year_start_month || 4;
    const fDay = team.fiscal_year_start_day || 1;
    const isSchool = team.category === 'school';

    const insertedMembersMap: Record<number, string> = {};

    try {
        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            if (row.name && row.birthday) {
                // Claim Code Retry
                let retryCount = 0;
                let inserted = null;
                while (retryCount < 3 && !inserted) {
                    const gradYear = isSchool ? calculateGraduationYearFromDob(row.birthday, baseAge, fMonth, fDay) : null;
                    const { data, error } = await supabase.from("members").insert({
                        team_id: teamId,
                        name: row.name,
                        birth_month: new Date(row.birthday).getMonth() + 1,
                        graduation_year: gradYear,
                        claim_code: Math.random().toString(36).substring(2, 8).toUpperCase(),
                    }).select("id").single();

                    if (!error && data) {
                        inserted = data;
                    } else if (error && error.code === '23505') {
                        retryCount++;
                    } else {
                        console.error(`Row ${i} Insert Error:`, error);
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
                await supabase.from("member_invitations").insert({
                    token, team_id: teamId, target_member_ids: group.memberIds, role: group.role, created_by: user.id, expires_at: expiresAt
                });
                invites.push({ email, url: `${origin}/invite/member/${token}`, names: group.names });
            } catch (e) {
                console.error(`Invite creation failed for ${email}`, e);
            }
        }

        revalidatePath(`/teams/${teamId}/members`);
        return { success: true, invites };
    } catch (e: any) {
        console.error(e);
        return { success: false, message: "インポート処理中に予期せぬエラーが発生しました" };
    }
}