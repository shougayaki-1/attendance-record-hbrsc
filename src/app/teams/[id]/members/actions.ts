"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { calculateGraduationYear } from "@/lib/grade-logic";

// --- グループ関連 ---

export async function upsertGroup(formData: FormData) {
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

    if (error) throw new Error("グループの保存に失敗しました");
    revalidatePath(`/teams/${teamId}/members`);
}

export async function deleteGroup(id: string, teamId: string) {
    const supabase = await createClient();
    const { error } = await supabase.from("groups").delete().eq("id", id);
    if (error) throw new Error("削除に失敗しました");
    revalidatePath(`/teams/${teamId}/members`);
}

// --- メンバー関連 ---

// メンバー追加 (簡易版)
export async function addMemberSimple(formData: FormData) {
    const supabase = await createClient();
    const teamId = formData.get("teamId") as string;
    const name = formData.get("name") as string;
    
    // コード生成
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let claimCode = "";
    for (let i = 0; i < 6; i++) claimCode += chars.charAt(Math.floor(Math.random() * chars.length));

    const { error } = await supabase.from("members").insert({
        team_id: teamId,
        name: name,
        birth_month: 1, // デフォルト
        claim_code: claimCode,
    });

    if (error) throw new Error("メンバー追加に失敗しました");
    revalidatePath(`/teams/${teamId}/members`);
}

export async function updateMember(formData: FormData) {
    const supabase = await createClient();
    const id = formData.get("id") as string;
    const teamId = formData.get("teamId") as string;
    
    const name = formData.get("name") as string;
    const birthMonth = parseInt(formData.get("birthMonth") as string);
    const avatarUrl = formData.get("avatar_url") as string;
    const gradeOffsetStr = formData.get("gradeOffset");

    let graduationYear: number | null = null;
    if (gradeOffsetStr !== null && gradeOffsetStr !== "") {
        graduationYear = calculateGraduationYear(parseInt(gradeOffsetStr as string));
    }

    const { error } = await supabase.from("members").update({
        name,
        birth_month: birthMonth,
        graduation_year: graduationYear,
        avatar_url: avatarUrl || null
    }).eq("id", id);

    if (error) throw new Error("更新に失敗しました");
    revalidatePath(`/teams/${teamId}/members`);
}

export async function deleteMember(memberId: string, teamId: string) {
    const supabase = await createClient();
    const { error } = await supabase.from("members").delete().eq("id", memberId);
    if (error) throw new Error("削除に失敗しました");
    revalidatePath(`/teams/${teamId}/members`);
}

// --- 所属操作 (一括対応) ---

export async function assignMembersToGroup(teamId: string, groupId: string, memberIds: string[]) {
    const supabase = await createClient();
    
    // 重複を防ぐため、一度削除してからインサートするか、既存チェックする
    // ここではシンプルにループでInsert (ignoreDuplicates相当の処理があればベスト)
    
    const records = memberIds.map(mid => ({
        group_id: groupId,
        member_id: mid
    }));

    const { error } = await supabase
        .from("group_members")
        .upsert(records, { onConflict: 'group_id, member_id' });

    if (error) throw new Error("割り当てに失敗しました");
    revalidatePath(`/teams/${teamId}/members`);
}

export async function removeMembersFromGroup(teamId: string, groupId: string, memberIds: string[]) {
    const supabase = await createClient();
    const { error } = await supabase
        .from("group_members")
        .delete()
        .eq("group_id", groupId)
        .in("member_id", memberIds);

    if (error) throw new Error("解除に失敗しました");
    revalidatePath(`/teams/${teamId}/members`);
}