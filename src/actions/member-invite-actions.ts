"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { calculateGraduationYearFromDob } from "@/lib/grade-logic";

// --- 招待リンク生成 ---
export async function createMemberInvite(teamId: string, memberIds: string[]) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Unauthorized");

    const token = crypto.randomUUID();

    const { error } = await supabase.from("member_invitations").insert({
        token,
        team_id: teamId,
        target_member_ids: memberIds,
        created_by: user.id,
    });

    if (error) throw new Error("招待リンクの生成に失敗しました");
    return token;
}

// 招待受入 (変更なし、インポートパス修正用)
export async function acceptMemberInvite(token: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "ログインしてください" };

    const { data: familyUser } = await supabase.from("family_users").select("family_id").eq("user_id", user.id).single();
    if (!familyUser) return { success: false, message: "家族アカウントがありません" };

    const { data: invite } = await supabase.from("member_invitations").select("*").eq("token", token).gt("expires_at", new Date().toISOString()).is("used_at", null).single();
    if (!invite) return { success: false, message: "無効な招待リンクです" };

    await supabase.from("members").update({ family_id: familyUser.family_id }).in("id", invite.target_member_ids);
    await supabase.from("member_invitations").update({ used_at: new Date().toISOString() }).eq("id", invite.id);

    revalidatePath("/");
    return { success: true };
}

// --- CSV一括登録 ---
type CsvMemberData = { name: string; birthday: string; parentEmail?: string; };

function generateClaimCode(): string {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let result = "";
    for (let i = 0; i < 6; i++) result += chars.charAt(Math.floor(Math.random() * chars.length));
    return result;
}

export async function bulkInsertMembers(teamId: string, members: CsvMemberData[], origin: string) {
    const supabase = await createClient();
    const { data: team } = await supabase.from("teams").select("base_graduation_age, fiscal_year_start_month").eq("id", teamId).single();
    const baseAge = team?.base_graduation_age || 12;
    const startMonth = team?.fiscal_year_start_month || 4;

    // 1. 登録
    const insertData = members.map(m => ({
        team_id: teamId,
        name: m.name,
        birth_month: new Date(m.birthday).getMonth() + 1,
        graduation_year: calculateGraduationYearFromDob(m.birthday, baseAge, startMonth),
        claim_code: generateClaimCode(),
    }));

    const { data: insertedMembers, error } = await supabase.from("members").insert(insertData).select("id, name");
    if (error || !insertedMembers) return { success: false, message: "DBエラー" };

    // 2. 招待生成
    const emailGroups: Record<string, { ids: string[]; names: string[] }> = {};
    members.forEach((m, index) => {
        if (m.parentEmail) {
            const email = m.parentEmail.trim();
            if (!emailGroups[email]) emailGroups[email] = { ids: [], names: [] };
            if (insertedMembers[index]) {
                emailGroups[email].ids.push(insertedMembers[index].id);
                emailGroups[email].names.push(insertedMembers[index].name);
            }
        }
    });

    const invites = [];
    for (const [email, group] of Object.entries(emailGroups)) {
        try {
            const token = await createMemberInvite(teamId, group.ids);
            invites.push({ email, url: `${origin}/invite/member/${token}`, names: group.names });
        } catch (e) { console.error(e); }
    }

    revalidatePath(`/teams/${teamId}/members`);
    return { success: true, invites };
}