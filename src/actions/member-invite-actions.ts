"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { calculateGraduationYearFromDob } from "@/lib/grade-logic";

// ... (createMemberInvite は変更なし) ...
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

// --- 招待受入 (自動家族作成ロジック追加) ---
export async function acceptMemberInvite(token: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, message: "ログインしてください" };

    // 1. 家族アカウント確認 -> なければ作成
    let { data: familyUser } = await supabase.from("family_users").select("family_id").eq("user_id", user.id).single();

    if (!familyUser) {
        // ★追加: 自動作成
        const { data: newFamily, error: createError } = await supabase
            .from("families")
            .insert({ name: "My Family", owner_id: user.id })
            .select()
            .single();

        if (createError) return { success: false, message: "家族データの作成に失敗しました" };

        const { error: linkError } = await supabase
            .from("family_users")
            .insert({ family_id: newFamily.id, user_id: user.id });

        if (linkError) return { success: false, message: "ユーザー紐付けに失敗しました" };

        familyUser = { family_id: newFamily.id };
    }

    // 2. 招待状の取得 (変更なし)
    const { data: invite } = await supabase.from("member_invitations").select("*").eq("token", token).gt("expires_at", new Date().toISOString()).is("used_at", null).single();
    if (!invite) return { success: false, message: "無効な招待リンクです" };

    // 3. メンバー(子供)の紐付け (変更なし)
    if (invite.target_member_ids && invite.target_member_ids.length > 0) {
        const { error: linkError } = await supabase.from("members").update({ family_id: familyUser.family_id }).in("id", invite.target_member_ids);
        if (linkError) console.error("Link Error:", linkError);
    }

    // 4. ロールの付与 (変更なし)
    if (invite.role && invite.role !== 'general') {
        await supabase.from("team_admins").upsert({ team_id: invite.team_id, user_id: user.id, role: invite.role }, { onConflict: 'team_id, user_id' });
    }

    // 5. 使用済みに更新 (変更なし)
    await supabase.from("member_invitations").update({ used_at: new Date().toISOString() }).eq("id", invite.id);

    revalidatePath("/");
    return { success: true };
}

// ... (bulkInsertMembers は変更なし) ...
type CsvMemberData = { name: string; birthday: string; parentEmail: string; role?: string; };
function generateClaimCode(): string {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let result = "";
    for (let i = 0; i < 6; i++) result += chars.charAt(Math.floor(Math.random() * chars.length));
    return result;
}
export async function bulkInsertMembers(teamId: string, rows: CsvMemberData[], origin: string) {
    const supabase = await createClient();
    const { data: team } = await supabase.from("teams").select("base_graduation_age, fiscal_year_start_month").eq("id", teamId).single();
    const baseAge = team?.base_graduation_age || 12;
    const startMonth = team?.fiscal_year_start_month || 4;

    const membersToInsert = rows.map((r, index) => ({ ...r, originalIndex: index })).filter(r => r.name && r.birthday);
    let insertedMembersMap: Record<number, string> = {};

    if (membersToInsert.length > 0) {
        const insertData = membersToInsert.map(m => ({
            team_id: teamId,
            name: m.name,
            birth_month: new Date(m.birthday).getMonth() + 1,
            graduation_year: calculateGraduationYearFromDob(m.birthday, baseAge, startMonth),
            claim_code: generateClaimCode(),
        }));
        const { data: inserted, error } = await supabase.from("members").insert(insertData).select("id");
        if (error || !inserted) return { success: false, message: "メンバー登録エラー: " + error?.message };
        inserted.forEach((item, i) => { insertedMembersMap[membersToInsert[i].originalIndex] = item.id; });
    }

    type InviteGroup = { email: string; memberIds: string[]; names: string[]; role: string; };
    const emailGroups: Record<string, InviteGroup> = {};
    const roleStrength: Record<string, number> = { 'general': 0, 'coach': 1, 'manager': 2, 'admin': 3 };

    rows.forEach((row, index) => {
        if (!row.parentEmail) return;
        const email = row.parentEmail.trim();
        const memberId = insertedMembersMap[index];
        if (!emailGroups[email]) emailGroups[email] = { email, memberIds: [], names: [], role: 'general' };
        if (memberId) {
            emailGroups[email].memberIds.push(memberId);
            emailGroups[email].names.push(row.name);
        }
        const currentRole = row.role?.toLowerCase() || 'general';
        if ((roleStrength[currentRole] || 0) > (roleStrength[emailGroups[email].role] || 0)) {
            emailGroups[email].role = currentRole;
        }
    });

    const invites = [];
    for (const group of Object.values(emailGroups)) {
        try {
            const token = await createMemberInvite(teamId, group.memberIds, group.role);
            let displayName = group.names.length > 0 ? `${group.names.join(", ")} の保護者` : "スタッフ招待";
            if (group.role !== 'general') displayName += ` (${group.role.toUpperCase()})`;
            invites.push({ email: group.email, url: `${origin}/invite/member/${token}`, names: [displayName] });
        } catch (e) { console.error(`Invite Error`, e); }
    }

    revalidatePath(`/teams/${teamId}/members`);
    return { success: true, invites };
}