"use server";

import { createClient, TypedSupabaseClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireCoachRole } from "@/lib/auth-check";

export type ActionResponse = {
    success?: boolean;
    error?: string;
    fieldErrors?: Record<string, string[]>;
    message?: string;
};

const claimSchema = z.object({
    code: z.string().length(6, "コードは6桁です").regex(/^[A-Za-z0-9]+$/),
    birthMonth: z.number().min(1).max(12),
});

const familyNameSchema = z.object({
    familyId: z.string().uuid(),
    name: z.string().min(1, "家族名を入力してください").max(30),
});

async function ensureFamilyExists(supabase: TypedSupabaseClient, userId: string) {
    const { data: familyUser } = await supabase
        .from("family_users")
        .select("family_id")
        .eq("user_id", userId)
        .maybeSingle();

    if (familyUser) return { familyId: familyUser.family_id, created: false };

    const { data: family, error } = await supabase
        .from("families")
        .insert({ name: "My Family", owner_id: userId })
        .select()
        .single();

    if (error) throw new Error("家族グループの作成に失敗しました");

    await supabase.from("family_users").insert({ family_id: family.id, user_id: userId });
    return { familyId: family.id, created: true };
}

export async function claimMemberAction(formData: FormData): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "ログインしてください" };

    const rawData = {
        code: (formData.get("code") as string)?.trim().toUpperCase(),
        birthMonth: parseInt(formData.get("birthMonth") as string)
    };

    const validated = claimSchema.safeParse(rawData);
    if (!validated.success) {
        return {
            error: "入力内容に誤りがあります",
            fieldErrors: validated.error.flatten().fieldErrors
        };
    }

    try {
        await ensureFamilyExists(supabase, user.id);
        const { error } = await supabase.rpc("claim_member", {
            p_claim_code: validated.data.code,
            p_birth_month: validated.data.birthMonth
        });

        if (error) return { error: error.message };

        revalidatePath("/");
        revalidatePath("/family/settings");
        return { success: true };
    } catch (e: unknown) {
        if (e instanceof Error) {
            return { error: e.message };
        }
        return { error: "予期せぬエラーが発生しました" };
    }
}

export async function updateAttendance(eventId: string, memberId: string, status: string, note?: string): Promise<void> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Unauthorized");

    const { data: member } = await supabase
        .from("members")
        .select("family_id, team_id")
        .eq("id", memberId)
        .single();

    if (!member) throw new Error("メンバーが見つかりません");

    const { data: familyUser } = await supabase
        .from("family_users")
        .select("id")
        .eq("user_id", user.id)
        .eq("family_id", member.family_id || "")
        .maybeSingle();

    if (!familyUser) {
        const hasPermission = await requireCoachRole(supabase, member.team_id, user.id);
        if (!hasPermission) throw new Error("権限がありません");
    }

    // statusをDBのEnum型としてキャスト（文字列が一致していればany経由で安全に渡せます）
    const updateData = {
        event_id: eventId,
        member_id: memberId,
        status: status as any,
        is_verified: false,
        updated_at: new Date().toISOString(),
        note: note // undefinedの場合は無視される
    };

    if (note !== undefined) {
        updateData.note = note;
    }

    const { error } = await supabase
        .from("attendances")
        .upsert(updateData, { onConflict: 'event_id, member_id' });

    if (error) throw new Error("更新に失敗しました: " + error.message);

    revalidatePath("/");
    revalidatePath(`/events/${eventId}`);
}

export async function createInviteLink(familyId: string): Promise<string> {
    const supabase = await createClient();
    const token = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    await supabase
        .from("family_invitations")
        .insert({ family_id: familyId, token, expires_at: expiresAt });

    return token;
}

export async function joinFamily(token: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    const { data: invite } = await supabase
        .from("family_invitations")
        .select("*")
        .eq("token", token)
        .gt("expires_at", new Date().toISOString())
        .is("used_at", null)
        .maybeSingle();

    if (!invite) return { success: false, message: "無効な招待リンクです" };

    const { error } = await supabase
        .from("family_users")
        .insert({ family_id: invite.family_id, user_id: user.id });

    if (error) return { success: false, message: "既に参加しているか、エラーが発生しました" };

    await supabase
        .from("family_invitations")
        .update({ used_at: new Date().toISOString() })
        .eq("id", invite.id);

    revalidatePath("/");
    return { success: true };
}

export async function updateFamilyNameAction(formData: FormData): Promise<ActionResponse> {
    const supabase = await createClient();
    const rawData = { familyId: formData.get("familyId"), name: formData.get("name") };

    const validated = familyNameSchema.safeParse(rawData);
    if (!validated.success) return { error: "不正な入力です" };

    const { error } = await supabase
        .from("families")
        .update({ name: validated.data.name })
        .eq("id", validated.data.familyId);

    if (error) return { error: "更新に失敗しました" };

    revalidatePath("/family/settings");
    return { success: true };
}

export async function deleteFamilyAction(familyId: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const { data: f } = await supabase
        .from("families")
        .select("owner_id")
        .eq("id", familyId)
        .single();

    if (f?.owner_id !== user.id) return { error: "権限がありません" };

    await supabase.from("families").delete().eq("id", familyId);

    revalidatePath("/");
    return { success: true };
}

export async function createFamilyAction() {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    await ensureFamilyExists(supabase, user.id);
    revalidatePath("/");
}

export async function unlinkMemberAction(memberId: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const { data: m } = await supabase.from("members").select("family_id").eq("id", memberId).single();
    const { data: fu } = await supabase.from("family_users").select("family_id").eq("user_id", user.id).single();

    if (!m || !fu || m.family_id !== fu.family_id) return { error: "権限がありません" };

    await supabase.from("members").update({ family_id: null }).eq("id", memberId);

    revalidatePath("/family/settings");
}