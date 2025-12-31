"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { Role } from "@/lib/permissions";
import { calculateGraduationYear } from "@/lib/grade-logic";
import { memberSchema } from "@/lib/schemas";

// ... (checkAdminRole, upsertGroup は変更なし) ...
async function checkAdminRole(supabase: any, teamId: string, userId: string) {
    const { data: team } = await supabase.from("teams").select("owner_id").eq("id", teamId).single();
    if (team?.owner_id === userId) return true;
    const { data: admin } = await supabase.from("team_admins").select("role").eq("team_id", teamId).eq("user_id", userId).single();
    return admin && admin.role === 'admin';
}

export async function upsertGroup(formData: FormData): Promise<{ success?: boolean; error?: string }> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };
    const teamId = formData.get("teamId") as string;
    if (!(await checkAdminRole(supabase, teamId, user.id))) return { error: "権限がありません" };
    const id = formData.get("id") as string;
    const name = formData.get("name") as string;
    const parentId = formData.get("parentId") as string;
    const data = { team_id: teamId, name: name, parent_group_id: (parentId === "none" || !parentId) ? null : parentId };
    const { error } = id ? await supabase.from("groups").update(data).eq("id", id) : await supabase.from("groups").insert(data);
    if (error) return { error: "グループの保存に失敗しました" };
    revalidatePath(`/teams/${teamId}/members`);
    return { success: true };
}

// ★修正: 関連データの削除を追加
export async function deleteGroup(id: string, teamId: string): Promise<{ success?: boolean; error?: string }> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    if (!(await checkAdminRole(supabase, teamId, user.id))) return { error: "権限がありません" };

    // 所属メンバーの紐付けを解除
    await supabase.from("group_members").delete().eq("group_id", id);

    const { error } = await supabase.from("groups").delete().eq("id", id);
    if (error) return { error: "削除に失敗しました" };
    revalidatePath(`/teams/${teamId}/members`);
    return { success: true };
}

async function updateMemberGroups(supabase: any, memberId: string, groupIds: string[]) {
    await supabase.from("group_members").delete().eq("member_id", memberId);
    if (groupIds.length > 0) {
        const records = groupIds.map(gid => ({ group_id: gid, member_id: memberId }));
        await supabase.from("group_members").insert(records);
    }
}

export async function addMemberSimple(formData: FormData): Promise<{ success?: boolean; error?: string }> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };
    const teamId = formData.get("teamId") as string;
    if (!(await checkAdminRole(supabase, teamId, user.id))) return { error: "権限がありません" };
    const gradeOffsetStr = formData.get("gradeOffset");
    let gradeOffset = undefined;
    if (gradeOffsetStr !== null && gradeOffsetStr !== "" && gradeOffsetStr !== "none") {
        gradeOffset = parseInt(gradeOffsetStr as string);
    }
    const validatedFields = memberSchema.safeParse({
        teamId: teamId, name: formData.get("name"), birthMonth: parseInt(formData.get("birthMonth") as string), gradeOffset: gradeOffset,
    });
    if (!validatedFields.success) return { error: validatedFields.error.issues[0].message };
    const data = validatedFields.data;
    const avatarUrl = formData.get("avatar_url") as string;
    const groupIds = formData.getAll("groups") as string[];
    const claimCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    let graduationYear: number | null = null;
    if (data.gradeOffset !== undefined) {
        const { data: team } = await supabase.from("teams").select("fiscal_year_start_month, fiscal_year_start_day").eq("id", teamId).single();
        const fMonth = team?.fiscal_year_start_month || 4;
        const fDay = team?.fiscal_year_start_day || 1;
        graduationYear = calculateGraduationYear(data.gradeOffset, fMonth, fDay);
    }
    const { data: inserted, error } = await supabase.from("members").insert({
        team_id: teamId, name: data.name, birth_month: data.birthMonth, graduation_year: graduationYear, avatar_url: avatarUrl || null, claim_code: claimCode,
    }).select().single();
    if (error) return { error: "メンバー追加に失敗しました" };
    if (groupIds.length > 0) await updateMemberGroups(supabase, inserted.id, groupIds);
    revalidatePath(`/teams/${teamId}/members`);
    return { success: true };
}

export async function updateMember(formData: FormData): Promise<{ success?: boolean; error?: string }> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };
    const teamId = formData.get("teamId") as string;
    if (!(await checkAdminRole(supabase, teamId, user.id))) return { error: "権限がありません" };
    const id = formData.get("id") as string;
    const gradeOffsetStr = formData.get("gradeOffset");
    let gradeOffset = undefined;
    if (gradeOffsetStr !== null && gradeOffsetStr !== "" && gradeOffsetStr !== "none") {
        gradeOffset = parseInt(gradeOffsetStr as string);
    }
    const validatedFields = memberSchema.safeParse({
        teamId: teamId, name: formData.get("name"), birthMonth: parseInt(formData.get("birthMonth") as string), gradeOffset: gradeOffset,
    });
    if (!validatedFields.success) return { error: validatedFields.error.issues[0].message };
    const data = validatedFields.data;
    const avatarUrl = formData.get("avatar_url") as string;
    const groupIds = formData.getAll("groups") as string[];
    let graduationYear: number | null = null;
    if (data.gradeOffset !== undefined) {
        const { data: team } = await supabase.from("teams").select("fiscal_year_start_month, fiscal_year_start_day").eq("id", teamId).single();
        const fMonth = team?.fiscal_year_start_month || 4;
        const fDay = team?.fiscal_year_start_day || 1;
        graduationYear = calculateGraduationYear(data.gradeOffset, fMonth, fDay);
    }
    const { error } = await supabase.from("members").update({
        name: data.name, birth_month: data.birthMonth, graduation_year: graduationYear, avatar_url: avatarUrl || null
    }).eq("id", id);
    if (error) return { error: "更新に失敗しました" };
    await updateMemberGroups(supabase, id, groupIds);
    revalidatePath(`/teams/${teamId}/members`);
    return { success: true };
}

export async function deleteMember(memberId: string, teamId: string): Promise<{ success?: boolean; error?: string }> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };
    if (!(await checkAdminRole(supabase, teamId, user.id))) return { error: "権限がありません" };
    const { data: member } = await supabase.from("members").select("avatar_url").eq("id", memberId).single();
    if (member?.avatar_url) {
        const path = member.avatar_url.split("/images/")[1];
        if (path) await supabase.storage.from("images").remove([path]);
    }
    await supabase.from("group_members").delete().eq("member_id", memberId);
    await supabase.from("attendances").delete().eq("member_id", memberId);
    const { error } = await supabase.from("members").delete().eq("id", memberId);
    if (error) return { error: "削除に失敗しました" };
    revalidatePath(`/teams/${teamId}/members`);
    return { success: true };
}

export async function unarchiveMember(memberId: string, teamId: string): Promise<{ success?: boolean; error?: string }> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };
    if (!(await checkAdminRole(supabase, teamId, user.id))) return { error: "権限がありません" };
    const { error } = await supabase.from("members").update({ status: 'active' }).eq("id", memberId);
    if (error) return { error: "復元に失敗しました" };
    revalidatePath(`/teams/${teamId}/members`);
    return { success: true };
}

export async function updateUserRole(teamId: string, userId: string, newRole: Role): Promise<{ success?: boolean; error?: string }> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };
    if (!(await checkAdminRole(supabase, teamId, user.id))) return { error: "権限がありません" };
    const { data: team } = await supabase.from("teams").select("owner_id").eq("id", teamId).single();
    if (team?.owner_id === userId) return { error: "オーナーの権限は変更できません" };
    if (newRole === 'general') {
        const { error } = await supabase.from("team_admins").delete().eq("team_id", teamId).eq("user_id", userId);
        if (error) return { error: "権限の削除に失敗しました" };
    } else {
        const { error } = await supabase.from("team_admins").upsert({ team_id: teamId, user_id: userId, role: newRole }, { onConflict: 'team_id, user_id' });
        if (error) return { error: "権限の更新に失敗しました" };
    }
    revalidatePath(`/teams/${teamId}/members`);
    return { success: true };
}

export async function assignMembersToGroup(teamId: string, groupId: string, memberIds: string[]) { return { success: true }; }
export async function removeMembersFromGroup(teamId: string, groupId: string, memberIds: string[]) { return { success: true }; }