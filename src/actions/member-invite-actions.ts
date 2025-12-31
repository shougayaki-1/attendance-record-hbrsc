"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { calculateGraduationYearFromDob } from "@/lib/grade-logic";

export async function createMemberInvite(teamId: string, memberIds: string[], role: string = 'general') {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Unauthorized");
    const token = crypto.randomUUID();
    const { error } = await supabase.from("member_invitations").insert({
        token, team_id: teamId, target_member_ids: memberIds, role: role, created_by: user.id,
    });
    if (error) throw new Error("招待リンクの生成に失敗しました");
    return token;
}

export async function acceptMemberInvite(token: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "ログインしてください" };

    const { data: invite } = await supabase.from("member_invitations")
        .select("*")
        .eq("token", token)
        .gt("expires_at", new Date().toISOString())
        .is("used_at", null)
        .single();
    if (!invite) return { success: false, message: "無効な招待リンクです" };

    let { data: familyUser } = await supabase.from("family_users").select("family_id").eq("user_id", user.id).single();

    if (!familyUser) {
        const { data: newFamily, error: createError } = await supabase
            .from("families")
            .insert({ name: "My Family", owner_id: user.id })
            .select().single();

        if (createError) return { success: false, message: "家族データの作成に失敗しました" };
        await supabase.from("family_users").insert({ family_id: newFamily.id, user_id: user.id });
        familyUser = { family_id: newFamily.id };
    }

    if (invite.target_member_ids && invite.target_member_ids.length > 0) {
        await supabase.from("members").update({ family_id: familyUser.family_id }).in("id", invite.target_member_ids);
    }

    if (invite.role && invite.role !== 'general') {
        await supabase.from("team_admins").upsert({
            team_id: invite.team_id,
            user_id: user.id,
            role: invite.role
        }, { onConflict: 'team_id, user_id' });
    }

    await supabase.from("member_invitations").update({ used_at: new Date().toISOString() }).eq("id", invite.id);

    revalidatePath("/");
    return { success: true };
}

type CsvMemberData = { name: string; birthday: string; parentEmail: string; role?: string; };

// 戻り値の型を定義
type BulkInsertResult =
    | { success: true; invites: { email: string; url: string; names: string[] }[] }
    | { success: false; message: string };

export async function bulkInsertMembers(teamId: string, rows: CsvMemberData[], origin: string): Promise<BulkInsertResult> {
    const supabase = await createClient();
    const { data: team, error: teamError } = await supabase.from("teams").select("base_graduation_age, fiscal_year_start_month").eq("id", teamId).single();

    if (teamError) return { success: false, message: "チーム情報の取得に失敗しました" };

    const baseAge = team?.base_graduation_age || 12;
    const startMonth = team?.fiscal_year_start_month || 4;
    const insertedMembersMap: Record<number, string> = {};

    try {
        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            if (row.name && row.birthday) {
                const { data: inserted, error: insertErr } = await supabase.from("members").insert({
                    team_id: teamId,
                    name: row.name,
                    birth_month: new Date(row.birthday).getMonth() + 1,
                    graduation_year: calculateGraduationYearFromDob(row.birthday, baseAge, startMonth),
                    claim_code: Math.random().toString(36).substring(2, 8).toUpperCase(),
                }).select("id").single();
                if (inserted) insertedMembersMap[i] = inserted.id;
                if (insertErr) console.error("Insert Error:", insertErr);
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

        const invites = [];
        for (const [email, group] of Object.entries(emailGroups)) {
            const token = await createMemberInvite(teamId, group.memberIds, group.role);
            invites.push({ email, url: `${origin}/invite/member/${token}`, names: group.names });
        }

        revalidatePath(`/teams/${teamId}/members`);
        return { success: true, invites };

    } catch (e: any) {
        return { success: false, message: e.message || "予期せぬエラーが発生しました" };
    }
}