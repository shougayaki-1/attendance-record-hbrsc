import "server-only";

import { z } from "zod";
import { ApiError } from "@/server/api-errors";
import { createAdminClient } from "@/server/admin-client";

const mutationSchema = z.discriminatedUnion("action", [
    z.object({ action: z.literal("rename"), name: z.string().trim().min(1).max(30) }),
    z.object({ action: z.literal("addEmail"), email: z.string().email() }),
    z.object({ action: z.literal("removeEmail"), email: z.string().email() }),
    z.object({ action: z.literal("transfer"), userId: z.string().uuid() }),
    z.object({ action: z.literal("removeUser"), userId: z.string().uuid() }),
    z.object({ action: z.literal("unlinkMember"), memberId: z.string().uuid() }),
    z.object({ action: z.literal("createInvite") }),
    z.object({ action: z.literal("leave") }),
]);

async function membership(userId: string) {
    const admin = createAdminClient();
    const { data } = await admin.from("family_users").select("family_id").eq("user_id", userId).maybeSingle();
    return data;
}

async function createPersonalFamily(userId: string) {
    const admin = createAdminClient();
    const { data: family, error } = await admin.from("families")
        .insert({ name: "My Family", owner_id: userId }).select("id").single();
    if (error || !family) throw new ApiError("個人用の家族グループを作成できませんでした", 500);
    const { error: linkError } = await admin.from("family_users").insert({ family_id: family.id, user_id: userId });
    if (linkError) throw new ApiError("個人用の家族グループを作成できませんでした", 500);
}

export async function getFamilyForUser(userId: string) {
    const admin = createAdminClient();
    const member = await membership(userId);
    if (!member) return null;
    const { data: family } = await admin.from("families")
        .select("id,name,owner_id,additional_emails").eq("id", member.family_id).single();
    if (!family) return null;
    const [{ data: links }, { data: children }] = await Promise.all([
        admin.from("family_users").select("user_id").eq("family_id", family.id),
        admin.from("members")
            .select("id,name,avatar_url,team_id,graduation_year,status,teams(name),group_members(group_id)")
            .eq("family_id", family.id),
    ]);
    const ids = (links ?? []).map(link => link.user_id);
    const { data: profiles } = ids.length
        ? await admin.from("profiles").select("id,name,email,avatar_url").in("id", ids)
        : { data: [] };
    return {
        id: family.id, name: family.name, ownerId: family.owner_id,
        additionalEmails: family.additional_emails ?? [], users: profiles ?? [],
        children: (children ?? []).map(child => ({
            id: child.id, name: child.name, avatarUrl: child.avatar_url, teamId: child.team_id,
            teamName: (child.teams as { name?: string } | null)?.name ?? "",
            graduationYear: child.graduation_year, status: child.status,
            groupIds: ((child.group_members as { group_id: string }[] | null) ?? []).map(row => row.group_id),
        })),
    };
}

export async function createFamilyForUser(userId: string) {
    if (await membership(userId)) throw new ApiError("既に家族グループに所属しています", 422);
    const admin = createAdminClient();
    const { data: family, error } = await admin.from("families")
        .insert({ name: "My Family", owner_id: userId }).select("id").single();
    if (error || !family) throw new ApiError("家族グループを作成できませんでした", 500);
    const { error: linkError } = await admin.from("family_users").insert({ family_id: family.id, user_id: userId });
    if (linkError) {
        await admin.from("families").delete().eq("id", family.id);
        throw new ApiError("家族グループを作成できませんでした", 500);
    }
    return getFamilyForUser(userId);
}

export async function mutateFamilyForUser(userId: string, input: unknown) {
    const parsed = mutationSchema.safeParse(input);
    if (!parsed.success) throw new ApiError("入力内容に誤りがあります", 422);
    const admin = createAdminClient();
    const link = await membership(userId);
    if (!link) throw new ApiError("家族グループに所属していません", 404);
    const { data: family } = await admin.from("families")
        .select("id,owner_id,additional_emails").eq("id", link.family_id).single();
    if (!family) throw new ApiError("家族グループが見つかりません", 404);

    if (parsed.data.action === "leave") {
        if (family.owner_id === userId) throw new ApiError("代表者は譲渡または削除後に脱退してください", 422);
        await admin.from("family_users").delete().eq("family_id", family.id).eq("user_id", userId);
        await createPersonalFamily(userId);
        return { success: true };
    }
    if (family.owner_id !== userId) throw new ApiError("代表者のみ操作できます", 403);

    switch (parsed.data.action) {
        case "rename":
            await admin.from("families").update({ name: parsed.data.name }).eq("id", family.id);
            break;
        case "addEmail": {
            const emails = Array.from(new Set([...(family.additional_emails ?? []), parsed.data.email.toLowerCase()]));
            await admin.from("families").update({ additional_emails: emails }).eq("id", family.id);
            break;
        }
        case "removeEmail": {
            const email = parsed.data.email;
            await admin.from("families").update({
                additional_emails: (family.additional_emails ?? []).filter(value => value !== email),
            }).eq("id", family.id);
            break;
        }
        case "transfer": {
            if (parsed.data.userId === userId) throw new ApiError("既に代表者です", 422);
            const { data: target } = await admin.from("family_users").select("user_id")
                .eq("family_id", family.id).eq("user_id", parsed.data.userId).maybeSingle();
            if (!target) throw new ApiError("対象ユーザーが家族に所属していません", 422);
            await admin.from("families").update({ owner_id: parsed.data.userId }).eq("id", family.id);
            break;
        }
        case "removeUser": {
            if (parsed.data.userId === userId) throw new ApiError("自分自身は削除できません", 422);
            const { data: target } = await admin.from("family_users").select("user_id")
                .eq("family_id", family.id).eq("user_id", parsed.data.userId).maybeSingle();
            if (!target) throw new ApiError("対象ユーザーが見つかりません", 404);
            await admin.from("family_users").delete().eq("family_id", family.id).eq("user_id", parsed.data.userId);
            await createPersonalFamily(parsed.data.userId);
            break;
        }
        case "unlinkMember":
            await admin.from("members").update({ family_id: null, claim_code: null })
                .eq("id", parsed.data.memberId).eq("family_id", family.id);
            break;
        case "createInvite": {
            const token = crypto.randomUUID();
            const { error } = await admin.from("family_invitations").insert({ family_id: family.id, token });
            if (error) throw new ApiError("招待リンクを作成できませんでした", 500);
            return { success: true, invitePath: `/invite/family/${token}` };
        }
    }
    return { success: true };
}

export async function deleteFamilyForUser(userId: string) {
    const admin = createAdminClient();
    const link = await membership(userId);
    if (!link) throw new ApiError("家族グループが見つかりません", 404);
    const { data: family } = await admin.from("families").select("owner_id").eq("id", link.family_id).single();
    if (family?.owner_id !== userId) throw new ApiError("代表者のみ削除できます", 403);
    await admin.from("members").update({ family_id: null }).eq("family_id", link.family_id);
    const { error } = await admin.from("families").delete().eq("id", link.family_id);
    if (error) throw new ApiError("家族グループを削除できませんでした", 500);
    return { success: true };
}
