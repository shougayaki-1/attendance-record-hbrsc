"use server";

import { createClient } from "@/utils/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { ROLES } from "@/lib/constants";
import { calculateGraduationYearFromDob, getCurrentFiscalYear } from "@/lib/grade-logic";
import { memberSchema, groupSchema } from "@/lib/schemas";
import { requireAdminRole } from "@/lib/auth-check";
import { Database } from "@/types/supabase";
import { z } from "zod";
import { randomBytes, randomInt } from "crypto";

export type ActionResponse = {
    success?: boolean;
    error?: string;
    fieldErrors?: Record<string, string[]>;
    count?: number;
};

export type FamilyDetails = {
    self: { id: string; name: string; avatar_url: string | null; role?: string; email?: string | null; };
    parents: { id: string; name: string; avatar_url: string | null; email: string | null; }[];
    children: { id: string; name: string; avatar_url: string | null; graduation_year: number | null; }[];
};

// Admin Client Helper
function createAdminClient() {
    return createSupabaseClient<Database>(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
        { auth: { persistSession: false } }
    );
}

// グループ作成・更新
export async function upsertGroup(formData: FormData): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const targetGradOffsets = formData.getAll("targetGradOffsets").map(v => parseInt(v as string));

    const rawData = {
        teamId: formData.get("teamId"),
        name: formData.get("name"),
        parentId: formData.get("parentId"),
        targetGradOffsets: targetGradOffsets,
    };

    const validated = groupSchema.safeParse(rawData);
    if (!validated.success) {
        return {
            error: "入力内容に誤りがあります",
            fieldErrors: validated.error.flatten().fieldErrors as Record<string, string[]>
        };
    }
    const data = validated.data;

    const { count } = await supabase.from("team_admins").select("*", { count: 'exact', head: true }).eq("team_id", data.teamId).eq("user_id", user.id).in("role", ["owner", "admin"]);
    const { count: ownerCount } = await supabase.from("teams").select("*", { count: 'exact', head: true }).eq("id", data.teamId).eq("owner_id", user.id);

    if (!count && !ownerCount) return { error: "権限がありません" };

    const id = formData.get("id") as string;
    const parentGroupId = (data.parentId === "none" || !data.parentId) ? null : data.parentId;

    const dbData = {
        team_id: data.teamId,
        name: data.name,
        parent_group_id: parentGroupId,
        target_grad_offsets: data.targetGradOffsets
    };

    const { error } = id
        ? await supabase.from("groups").update(dbData).eq("id", id)
        : await supabase.from("groups").insert(dbData);

    if (error) return { error: "グループの保存に失敗しました" };

    revalidatePath(`/teams/${data.teamId}/members`);
    return { success: true };
}

// グループ削除
export async function deleteGroup(id: string, teamId: string): Promise<ActionResponse> {
    const supabase = await createClient();
    const { error } = await supabase.from("groups").delete().eq("id", id);
    if (error) return { error: "削除に失敗しました" };
    revalidatePath(`/teams/${teamId}/members`);
    return { success: true };
}

// --- グループ自動同期ロジック ---
export async function ensureDefaultGroups(teamId: string) {
    const supabase = createAdminClient();
    const { data: groups } = await supabase.from("groups").select("name").eq("team_id", teamId);
    const names = new Set(groups?.map((g) => g.name));

    const toCreate = [];
    if (!names.has("選手")) toCreate.push({ team_id: teamId, name: "選手" });
    if (!names.has("スタッフ")) toCreate.push({ team_id: teamId, name: "スタッフ" });

    if (toCreate.length > 0) {
        await supabase.from("groups").insert(toCreate);
    }
}

export async function syncMemberGroups(teamId: string, memberId: string) {
    const supabase = createAdminClient();

    const [memberRes, groupsRes, currentGroupsRes, teamRes] = await Promise.all([
        supabase.from("members").select("role, graduation_year, birthday").eq("id", memberId).single(),
        supabase.from("groups").select("*").eq("team_id", teamId),
        supabase.from("group_members").select("group_id").eq("member_id", memberId),
        supabase.from("teams").select("fiscal_year_start_month, fiscal_year_start_day").eq("id", teamId).single()
    ]);

    if (!memberRes.data || !groupsRes.data || !teamRes.data) return;

    const member = memberRes.data;
    const allGroups = groupsRes.data;
    const currentGroupIds = new Set(currentGroupsRes.data?.map((g) => g.group_id) || []);

    const autoRoleGroups = new Set<string>();
    const autoGradeGroups = new Set<string>();

    let playerGroupId = "";
    let staffGroupId = "";

    allGroups.forEach((g) => {
        if (g.name === "選手") {
            autoRoleGroups.add(g.id);
            playerGroupId = g.id;
        } else if (g.name === "スタッフ") {
            autoRoleGroups.add(g.id);
            staffGroupId = g.id;
        }

        if (g.target_grad_offsets && Array.isArray(g.target_grad_offsets) && g.target_grad_offsets.length > 0) {
            autoGradeGroups.add(g.id);
        }
    });

    const nextGroupIds = new Set<string>();
    currentGroupIds.forEach(id => {
        if (!autoRoleGroups.has(id) && !autoGradeGroups.has(id)) {
            nextGroupIds.add(id);
        }
    });

    const role = member.role || "general";
    if (role === "general") {
        if (playerGroupId) nextGroupIds.add(playerGroupId);
    } else {
        if (staffGroupId) nextGroupIds.add(staffGroupId);
    }

    if (member.graduation_year) {
        const fMonth = teamRes.data.fiscal_year_start_month || 4;
        const fDay = teamRes.data.fiscal_year_start_day || 1;
        const currentFY = getCurrentFiscalYear(fMonth, fDay);
        const offset = member.graduation_year - currentFY;

        allGroups.forEach((g) => {
            if (g.target_grad_offsets && Array.isArray(g.target_grad_offsets) && g.target_grad_offsets.includes(offset)) {
                nextGroupIds.add(g.id);
            }
        });
    }

    const resolveParents = (groupId: string) => {
        const group = allGroups.find((g) => g.id === groupId);
        if (group && group.parent_group_id) {
            if (!nextGroupIds.has(group.parent_group_id)) {
                nextGroupIds.add(group.parent_group_id);
                resolveParents(group.parent_group_id);
            }
        }
    };
    Array.from(nextGroupIds).forEach(id => resolveParents(id));

    await supabase.from("group_members").delete().eq("member_id", memberId);

    if (nextGroupIds.size > 0) {
        const records = Array.from(nextGroupIds).map(gid => ({
            member_id: memberId,
            group_id: gid
        }));
        await supabase.from("group_members").insert(records);
    }
}

export async function syncAllTeamMembersGroups(teamId: string): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };
    if (!(await requireAdminRole(supabase, teamId, user.id))) return { error: "権限がありません" };

    try {
        await ensureDefaultGroups(teamId);

        const { data: members } = await supabase.from("members").select("id").eq("team_id", teamId);
        if (!members) return { success: true, count: 0 };

        for (const m of members) {
            await syncMemberGroups(teamId, m.id);
        }

        revalidatePath(`/teams/${teamId}/members`);
        return { success: true, count: members.length };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (e: any) {
        console.error(e);
        return { error: "同期処理中にエラーが発生しました" };
    }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function saveManualGroups(supabaseAdmin: any, memberId: string, groupIds: string[]) {
    await supabaseAdmin.from("group_members").delete().eq("member_id", memberId);
    if (groupIds.length > 0) {
        const records = groupIds.map((gid: string) => ({ group_id: gid, member_id: memberId }));
        await supabaseAdmin.from("group_members").insert(records);
    }
}

// --- メンバー追加 ---
export async function addMemberSimple(formData: FormData): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const teamId = formData.get("teamId") as string;
    if (!(await requireAdminRole(supabase, teamId, user.id))) return { error: "権限がありません" };

    const rawName = formData.get("name");
    const rawBirthday = formData.get("birthday") as string;
    const rawRole = formData.get("role") as string;
    const email = formData.get("email") as string;
    const expiresIn = formData.get("expiresIn") as string || "30";

    let calculatedBirthMonth = 4;
    if (rawBirthday) {
        const d = new Date(rawBirthday);
        if (!isNaN(d.getTime())) {
            calculatedBirthMonth = d.getMonth() + 1;
        }
    }

    const validationTarget = {
        teamId,
        name: rawName,
        birthMonth: calculatedBirthMonth,
        birthday: rawBirthday || undefined,
        role: rawRole,
    };

    if (email) {
        const emailResult = z.string().email().safeParse(email);
        if (!emailResult.success) {
            return {
                error: "メールアドレスの形式が正しくありません",
                fieldErrors: { email: ["有効なメールアドレスを入力してください"] }
            };
        }
    }

    const validatedFields = memberSchema.safeParse(validationTarget);

    if (!validatedFields.success) {
        return {
            error: "入力内容に誤りがあります",
            fieldErrors: validatedFields.error.flatten().fieldErrors as Record<string, string[]>
        };
    }

    const data = validatedFields.data;
    const avatarUrl = formData.get("avatar_url") as string;
    const manualGroupIds = formData.getAll("groups") as string[];

    const { data: team } = await supabase.from("teams").select("*").eq("id", teamId).single();
    const fMonth = team?.fiscal_year_start_month || 4;
    const fDay = team?.fiscal_year_start_day || 1;
    const baseAge = team?.base_graduation_age || 12;

    let graduationYear: number | null = null;

    if (data.birthday && team?.category === 'school') {
        graduationYear = calculateGraduationYearFromDob(data.birthday, baseAge, fMonth, fDay);
    }

    const supabaseAdmin = createAdminClient();

    let retryCount = 0;
    let insertedId: string | null = null;
    const finalBirthMonth: number = data.birthMonth ?? calculatedBirthMonth;

    while (retryCount < 3 && !insertedId) {
        // ★修正: crypto.randomBytes を使用して安全なコードを生成
        const claimCode = randomBytes(3).toString("hex").toUpperCase(); // 6文字

        const { data: inserted, error } = await supabaseAdmin.from("members").insert({
            team_id: teamId,
            name: data.name,
            birth_month: finalBirthMonth,
            birthday: data.birthday || null,
            graduation_year: graduationYear,
            avatar_url: avatarUrl || null,
            claim_code: claimCode,
            role: data.role || "general",
            email: email || null,
        }).select().single();

        if (!error && inserted) {
            insertedId = inserted.id;
        } else if (error && error.code === '23505') {
            retryCount++;
        } else {
            return { error: "メンバー追加に失敗しました: " + error?.message }; // eslint-disable-line @typescript-eslint/no-explicit-any
        }
    }

    if (!insertedId) return { error: "コード生成エラー" };

    if (manualGroupIds.length > 0) {
        await saveManualGroups(supabaseAdmin, insertedId, manualGroupIds);
    }
    await ensureDefaultGroups(teamId);
    await syncMemberGroups(teamId, insertedId);

    // 自動招待作成 (Code + PIN)
    try {
        let expiresAt: Date;
        if (expiresIn === "forever") {
            expiresAt = new Date();
            expiresAt.setFullYear(expiresAt.getFullYear() + 100);
        } else {
            const days = parseInt(expiresIn);
            expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
        }

        const { data: existingInvite } = await supabaseAdmin
            .from("member_invitations")
            .select("*")
            .eq("team_id", teamId)
            .eq("email", email)
            .is("used_at", null)
            .gt("expires_at", new Date().toISOString())
            .maybeSingle();

        if (existingInvite && email) {
            const mergedTargets = Array.from(new Set([...existingInvite.target_member_ids, insertedId]));
            const roles = ['general', 'coach', 'manager', 'admin'];
            const currentRole = data.role || 'general';
            const existingRoleIdx = roles.indexOf(existingInvite.role || 'general');
            const newRoleIdx = roles.indexOf(currentRole);
            const finalRole = newRoleIdx > existingRoleIdx ? currentRole : existingInvite.role;

            await supabaseAdmin.from("member_invitations").update({
                target_member_ids: mergedTargets,
                role: finalRole,
                expires_at: expiresAt.toISOString()
            }).eq("id", existingInvite.id);

        } else {
            const token = crypto.randomUUID();
            // ★修正: cryptoを使用して安全なコードとPINを生成
            const code = randomBytes(3).toString("hex").toUpperCase(); // 6桁
            const pin = randomInt(1000, 10000).toString(); // 1000-9999の乱数

            await supabaseAdmin.from("member_invitations").insert({
                token,
                team_id: teamId,
                target_member_ids: [insertedId],
                role: data.role || "general",
                created_by: user.id,
                expires_at: expiresAt.toISOString(),
                email: email || null,
                code: code,
                pin: pin
            });
        }
    } catch (e) {
        console.error("Invite Creation Exception:", e);
    }

    revalidatePath(`/teams/${teamId}/members`);
    return { success: true };
}

export const addMember = addMemberSimple;

// --- メンバー更新 ---
export async function updateMember(formData: FormData): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const teamId = formData.get("teamId") as string;
    if (!(await requireAdminRole(supabase, teamId, user.id))) return { error: "権限がありません" };

    const id = formData.get("id") as string;
    const rawName = formData.get("name");
    const rawBirthday = formData.get("birthday") as string;
    const rawRole = formData.get("role") as string;
    const email = formData.get("email") as string;

    let calculatedBirthMonth = 4;
    if (rawBirthday) {
        const d = new Date(rawBirthday);
        if (!isNaN(d.getTime())) calculatedBirthMonth = d.getMonth() + 1;
    }

    const validationTarget = {
        teamId,
        name: rawName,
        birthMonth: calculatedBirthMonth,
        birthday: rawBirthday || undefined,
        role: rawRole,
    };

    if (email) {
        const emailResult = z.string().email().safeParse(email);
        if (!emailResult.success) {
            return {
                error: "メールアドレスの形式が正しくありません",
                fieldErrors: { email: ["有効なメールアドレスを入力してください"] }
            };
        }
    }

    const validatedFields = memberSchema.safeParse(validationTarget);

    if (!validatedFields.success) {
        return {
            error: "入力内容に誤りがあります",
            fieldErrors: validatedFields.error.flatten().fieldErrors as Record<string, string[]>
        };
    }
    const data = validatedFields.data;
    const avatarUrl = formData.get("avatar_url") as string;
    const manualGroupIds = formData.getAll("groups") as string[];

    const { data: team } = await supabase.from("teams").select("*").eq("id", teamId).single();
    const fMonth = team?.fiscal_year_start_month || 4;
    const fDay = team?.fiscal_year_start_day || 1;
    const baseAge = team?.base_graduation_age || 12;

    let graduationYear: number | null = null;

    if (data.birthday && team?.category === 'school') {
        graduationYear = calculateGraduationYearFromDob(data.birthday, baseAge, fMonth, fDay);
    }

    const supabaseAdmin = createAdminClient();

    if (data.role) {
        const { data: member } = await supabaseAdmin.from("members").select("family_id").eq("id", id).single();
        if (member?.family_id) {
            const { data: familyUsers } = await supabaseAdmin.from("family_users").select("user_id").eq("family_id", member.family_id);
            if (familyUsers) {
                for (const fu of familyUsers) {
                    if (data.role === 'general') {
                        await supabaseAdmin.from("team_admins").delete().eq("team_id", teamId).eq("user_id", fu.user_id);
                    } else {
                        await supabaseAdmin.from("team_admins").upsert({
                            team_id: teamId,
                            user_id: fu.user_id,
                            role: data.role as any // eslint-disable-line @typescript-eslint/no-explicit-any
                        }, { onConflict: 'team_id, user_id' });
                    }
                }
            }
        }
    }

    const finalBirthMonth: number = data.birthMonth ?? calculatedBirthMonth;

    const { error } = await supabaseAdmin.from("members").update({
        name: data.name,
        birth_month: finalBirthMonth,
        birthday: data.birthday || null,
        graduation_year: graduationYear,
        avatar_url: avatarUrl || null,
        role: data.role || "general",
        email: email || null,
    }).eq("id", id);

    if (error) return { error: "更新に失敗しました: " + error.message };

    await saveManualGroups(supabaseAdmin, id, manualGroupIds);
    await ensureDefaultGroups(teamId);
    await syncMemberGroups(teamId, id);

    revalidatePath(`/teams/${teamId}/members`);
    return { success: true };
}

// --- メンバー削除 ---
export async function deleteMember(memberId: string, teamId: string): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };
    if (!(await requireAdminRole(supabase, teamId, user.id))) return { error: "権限がありません" };

    const { data: member } = await supabase.from("members").select("avatar_url").eq("id", memberId).single();
    if (member?.avatar_url) {
        try {
            const match = member.avatar_url.match(/\/images\/(.+)$/);
            const path = match ? match[1] : null;
            if (path) await supabase.storage.from("images").remove([path]);
        } catch (e) { console.error(e); }
    }

    const supabaseAdmin = createAdminClient();

    const { data: invitations } = await supabaseAdmin
        .from("member_invitations")
        .select("id, target_member_ids")
        .contains("target_member_ids", [memberId]);

    if (invitations) {
        for (const invite of invitations) {
            const newTargets = invite.target_member_ids.filter(id => id !== memberId);

            if (newTargets.length === 0) {
                await supabaseAdmin.from("member_invitations").delete().eq("id", invite.id);
            } else {
                await supabaseAdmin.from("member_invitations").update({ target_member_ids: newTargets }).eq("id", invite.id);
            }
        }
    }

    await supabaseAdmin.from("group_members").delete().eq("member_id", memberId);
    await supabaseAdmin.from("attendances").delete().eq("member_id", memberId);
    const { error } = await supabaseAdmin.from("members").delete().eq("id", memberId);
    if (error) return { error: "削除に失敗しました" };

    revalidatePath(`/teams/${teamId}/members`);
    return { success: true };
}

export async function unarchiveMember(memberId: string, teamId: string): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };
    if (!(await requireAdminRole(supabase, teamId, user.id))) return { error: "権限がありません" };
    const { error } = await supabase.from("members").update({ status: 'active' }).eq("id", memberId);
    if (error) return { error: "復元に失敗しました" };
    revalidatePath(`/teams/${teamId}/members`);
    return { success: true };
}

// ★追加: 単体アーカイブ機能
export async function archiveMember(memberId: string, teamId: string): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };
    if (!(await requireAdminRole(supabase, teamId, user.id))) return { error: "権限がありません" };

    const { error } = await supabase
        .from("members")
        .update({ status: 'archived' })
        .eq("id", memberId);

    if (error) return { error: "アーカイブに失敗しました" };

    revalidatePath(`/teams/${teamId}/members`);
    return { success: true };
}

export async function updateUserRole(teamId: string, userId: string, newRole: string): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };
    if (!(await requireAdminRole(supabase, teamId, user.id))) return { error: "権限がありません" };

    const { data: team } = await supabase.from("teams").select("owner_id").eq("id", teamId).single();
    if (team?.owner_id === userId) return { error: "オーナーの権限は変更できません" };

    if (newRole === ROLES.GENERAL) {
        const { error } = await supabase.from("team_admins").delete().eq("team_id", teamId).eq("user_id", userId);
        if (error) return { error: "権限の削除に失敗しました" };
    } else {
        const { error } = await supabase.from("team_admins").upsert({
            team_id: teamId,
            user_id: userId,
            role: newRole as any // eslint-disable-line @typescript-eslint/no-explicit-any
        }, { onConflict: 'team_id, user_id' });

        if (error) return { error: "権限の更新に失敗しました" };
    }
    revalidatePath(`/teams/${teamId}/members`);
    return { success: true };
}

export async function getArchivableMembers(teamId: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };
    if (!(await requireAdminRole(supabase, teamId, user.id))) return { error: "権限がありません" };

    const { data: team } = await supabase.from("teams").select("fiscal_year_start_month, fiscal_year_start_day").eq("id", teamId).single();
    if (!team) return { error: "チームが見つかりません" };

    const fMonth = team.fiscal_year_start_month ?? 4;
    const fDay = team.fiscal_year_start_day ?? 1;
    const currentFY = getCurrentFiscalYear(fMonth, fDay);

    const { data: members, error } = await supabase
        .from("members")
        .select("id, name, graduation_year, avatar_url")
        .eq("team_id", teamId)
        .eq("status", "active")
        .lt("graduation_year", currentFY)
        .order("graduation_year", { ascending: true });

    if (error) return { error: error.message };

    return { success: true, members: members || [] };
}

export async function bulkArchiveMembers(teamId: string, memberIds: string[]): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };
    if (!(await requireAdminRole(supabase, teamId, user.id))) return { error: "権限がありません" };

    if (memberIds.length === 0) return { success: true, count: 0 };

    const { error, count } = await supabase
        .from("members")
        .update({ status: 'archived' })
        .in("id", memberIds)
        .eq("team_id", teamId);

    if (error) return { error: "アーカイブに失敗しました" };

    revalidatePath(`/teams/${teamId}/members`);
    revalidatePath(`/teams/${teamId}/dashboard`);

    return { success: true, count: count ?? memberIds.length };
}

export async function bulkUnarchiveMembers(teamId: string, memberIds: string[]): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };
    if (!(await requireAdminRole(supabase, teamId, user.id))) return { error: "権限がありません" };

    if (memberIds.length === 0) return { success: true, count: 0 };

    const { error, count } = await supabase
        .from("members")
        .update({ status: 'active' })
        .in("id", memberIds)
        .eq("team_id", teamId);

    if (error) return { error: "復元に失敗しました" };

    revalidatePath(`/teams/${teamId}/members`);
    return { success: true, count: count ?? memberIds.length };
}

export async function getMemberFamilyDetails(teamId: string, targetId: string, type: 'member' | 'user'): Promise<FamilyDetails | null> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    const { error } = await supabase.from("teams").select("id").eq("id", teamId).single();
    if (error) return null;

    const adminClient = createAdminClient();
    let familyId: string | null = null;
    const result: FamilyDetails = {
        self: { id: targetId, name: "", avatar_url: null },
        parents: [],
        children: []
    };

    if (type === 'member') {
        const { data: member } = await adminClient
            .from("members")
            .select("id, name, avatar_url, family_id")
            .eq("id", targetId)
            .single();

        if (!member) return null;
        result.self = { id: member.id, name: member.name, avatar_url: member.avatar_url, role: '選手' };
        familyId = member.family_id;

    } else {
        const { data: profile } = await adminClient
            .from("profiles")
            .select("id, name, avatar_url, email")
            .eq("id", targetId)
            .single();

        if (!profile) return null;
        result.self = { id: profile.id, name: profile.name || "名称未設定", avatar_url: profile.avatar_url, email: profile.email, role: '保護者/スタッフ' };

        const { data: fu } = await adminClient
            .from("family_users")
            .select("family_id")
            .eq("user_id", targetId)
            .single();
        familyId = fu?.family_id || null;
    }

    if (familyId) {
        const { data: parents } = await adminClient
            .from("family_users")
            .select("user_id, profiles(name, avatar_url, email)")
            .eq("family_id", familyId);

        if (parents) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            result.parents = parents.map((p: any) => {
                const profile = Array.isArray(p.profiles) ? p.profiles[0] : p.profiles;
                return {
                    id: p.user_id,
                    name: profile?.name || "名称未設定",
                    avatar_url: profile?.avatar_url || null,
                    email: profile?.email || null
                };
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            }).filter((p: any) => p.id !== (type === 'user' ? targetId : ''));
        }

        const { data: children } = await adminClient
            .from("members")
            .select("id, name, avatar_url, graduation_year")
            .eq("family_id", familyId)
            .eq("team_id", teamId);

        if (children) {
            result.children = children.map(c => ({
                id: c.id,
                name: c.name,
                avatar_url: c.avatar_url,
                graduation_year: c.graduation_year
            })).filter(c => c.id !== (type === 'member' ? targetId : ''));
        }
    }

    return result;
}

export async function getArchivedMembersForDownload(teamId: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };
    if (!(await requireAdminRole(supabase, teamId, user.id))) return { error: "権限がありません" };

    const { data: members } = await supabase
        .from("members")
        .select(`
            id, name, birthday, email, role, graduation_year, claim_code, family_id,
            group_members(groups(name))
        `)
        .eq("team_id", teamId)
        .eq("status", "archived")
        .order("graduation_year", { ascending: false });

    return { success: true, members: members || [] };
}