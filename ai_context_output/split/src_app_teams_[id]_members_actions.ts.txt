"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { Role } from "@/lib/permissions";
import { calculateGraduationYear } from "@/lib/grade-logic";

// --- グループ操作 ---
export async function upsertGroup(formData: FormData): Promise<{ success?: boolean; error?: string }> {
    const supabase = await createClient();
    const id = formData.get("id") as string;
    const teamId = formData.get("teamId") as string;
    const name = formData.get("name") as string;
    const parentId = formData.get("parentId") as string;

    const data = {
        team_id: teamId,
        name: name,
        parent_group_id: (parentId === "none" || !parentId) ? null : parentId,
    };

    const { error } = id
        ? await supabase.from("groups").update(data).eq("id", id)
        : await supabase.from("groups").insert(data);

    if (error) return { error: "グループの保存に失敗しました" };
    revalidatePath(`/teams/${teamId}/members`);
    return { success: true };
}

export async function deleteGroup(id: string, teamId: string): Promise<{ success?: boolean; error?: string }> {
    const supabase = await createClient();
    const { error } = await supabase.from("groups").delete().eq("id", id);
    if (error) return { error: "削除に失敗しました" };
    revalidatePath(`/teams/${teamId}/members`);
    return { success: true };
}

// --- メンバー操作 (Simple/Update/Delete) ---

export async function addMemberSimple(formData: FormData): Promise<{ success?: boolean; error?: string }> {
    const supabase = await createClient();
    const teamId = formData.get("teamId") as string;
    const name = formData.get("name") as string;

    const claimCode = Math.random().toString(36).substring(2, 8).toUpperCase();

    const { error } = await supabase.from("members").insert({
        team_id: teamId,
        name: name,
        birth_month: 4, // デフォルト
        claim_code: claimCode,
    });

    if (error) return { error: "メンバー追加に失敗しました" };
    revalidatePath(`/teams/${teamId}/members`);
    return { success: true };
}

export async function updateMember(formData: FormData): Promise<{ success?: boolean; error?: string }> {
    const supabase = await createClient();
    const id = formData.get("id") as string;
    const teamId = formData.get("teamId") as string;

    const name = formData.get("name") as string;
    const birthMonth = parseInt(formData.get("birthMonth") as string);
    const avatarUrl = formData.get("avatar_url") as string;
    const gradeOffsetStr = formData.get("gradeOffset");

    let graduationYear: number | null = null;
    if (gradeOffsetStr !== null && gradeOffsetStr !== "" && gradeOffsetStr !== "none") {
        graduationYear = calculateGraduationYear(parseInt(gradeOffsetStr as string));
    }

    const { error } = await supabase.from("members").update({
        name,
        birth_month: birthMonth,
        graduation_year: graduationYear,
        avatar_url: avatarUrl || null
    }).eq("id", id);

    if (error) return { error: "更新に失敗しました" };
    revalidatePath(`/teams/${teamId}/members`);
    return { success: true };
}

export async function deleteMember(memberId: string, teamId: string): Promise<{ success?: boolean; error?: string }> {
    const supabase = await createClient();
    const { error } = await supabase.from("members").delete().eq("id", memberId);
    if (error) return { error: "削除に失敗しました" };
    revalidatePath(`/teams/${teamId}/members`);
    return { success: true };
}

// --- 割り当て操作 ---
export async function assignMembersToGroup(teamId: string, groupId: string, memberIds: string[]): Promise<{ success?: boolean; error?: string }> {
    const supabase = await createClient();
    const records = memberIds.map(mid => ({
        group_id: groupId,
        member_id: mid
    }));
    const { error } = await supabase
        .from("group_members")
        .upsert(records, { onConflict: 'group_id, member_id' });

    if (error) return { error: "割り当てに失敗しました" };
    revalidatePath(`/teams/${teamId}/members`);
    return { success: true };
}

export async function removeMembersFromGroup(teamId: string, groupId: string, memberIds: string[]): Promise<{ success?: boolean; error?: string }> {
    const supabase = await createClient();
    const { error } = await supabase
        .from("group_members")
        .delete()
        .eq("group_id", groupId)
        .in("member_id", memberIds);

    if (error) return { error: "解除に失敗しました" };
    revalidatePath(`/teams/${teamId}/members`);
    return { success: true };
}

// --- 権限操作 ---
export async function updateUserRole(teamId: string, userId: string, newRole: Role): Promise<{ success?: boolean; error?: string }> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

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