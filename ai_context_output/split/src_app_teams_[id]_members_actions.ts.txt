"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { calculateGraduationYear } from "@/lib/grade-logic";
import { Role } from "@/lib/permissions";

// ... (既存のグループ・メンバー関連のアクションはそのまま) ...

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

export async function addMemberSimple(formData: FormData) {
    const supabase = await createClient();
    const teamId = formData.get("teamId") as string;
    const name = formData.get("name") as string;

    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let claimCode = "";
    for (let i = 0; i < 6; i++) claimCode += chars.charAt(Math.floor(Math.random() * chars.length));

    const { error } = await supabase.from("members").insert({
        team_id: teamId,
        name: name,
        birth_month: 1,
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

export async function assignMembersToGroup(teamId: string, groupId: string, memberIds: string[]) {
    const supabase = await createClient();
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

// --- ★追加: ユーザー権限変更 ---
export async function updateUserRole(teamId: string, userId: string, newRole: Role) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Unauthorized");

    // 実行者の権限チェック (Admin以上が必要)
    const { data: executorRole } = await supabase
        .from("team_admins")
        .select("role")
        .eq("team_id", teamId)
        .eq("user_id", user.id)
        .single();

    // オーナーチェック
    const { data: team } = await supabase.from("teams").select("owner_id").eq("id", teamId).single();
    const isOwner = team?.owner_id === user.id;

    if (!isOwner && executorRole?.role !== 'admin') {
        throw new Error("権限がありません");
    }

    // オーナー自身の権限は変更不可（譲渡機能が必要だが今回はスキップ）
    if (team?.owner_id === userId) {
        throw new Error("オーナーの権限は変更できません");
    }

    if (newRole === 'general') {
        // 一般に戻す = team_admins から削除
        const { error } = await supabase
            .from("team_admins")
            .delete()
            .eq("team_id", teamId)
            .eq("user_id", userId);
        if (error) throw new Error("権限削除に失敗しました");
    } else {
        // 役職付与 = team_admins に Upsert
        const { error } = await supabase
            .from("team_admins")
            .upsert({
                team_id: teamId,
                user_id: userId,
                role: newRole
            }, { onConflict: 'team_id, user_id' });
        if (error) throw new Error("権限変更に失敗しました");
    }

    revalidatePath(`/teams/${teamId}/members`);
}