"use server";

import { createClient, TypedSupabaseClient } from "@/utils/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Database } from "@/types/supabase";
import { syncMemberGroups } from "@/actions/member-actions";
import { env } from "@/env";
import { updateAttendanceForUser } from "@/server/attendance-service";
import { createFamilyForUser, deleteFamilyForUser, mutateFamilyForUser } from "@/server/family-service";

export type ActionResponse = {
    success?: boolean;
    error?: string;
    fieldErrors?: Record<string, string[]>;
    message?: string;
};

// スキーマ定義
const claimSchema = z.object({
    code: z.string().length(6, "コードは6桁です").regex(/^[A-Za-z0-9]+$/),
    pin: z.string().length(4, "PINは4桁の数字です").regex(/^[0-9]+$/),
});

const familyNameSchema = z.object({
    familyId: z.string().uuid(),
    name: z.string().min(1, "家族名を入力してください").max(30),
});

const emailInputSchema = z.object({
    email: z.string().email("正しいメールアドレス形式で入力してください"),
});

// Admin Client Helper
function createAdminClient() {
    return createSupabaseClient<Database>(
        env.NEXT_PUBLIC_SUPABASE_URL,
        env.SUPABASE_SERVICE_ROLE_KEY,
        {
            auth: {
                autoRefreshToken: false,
                persistSession: false
            }
        }
    );
}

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

// ---------------------------
// 既存のアクション群
// ---------------------------

export async function claimMemberAction(formData: FormData): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "ログインしてください" };

    const rawData = {
        code: (formData.get("code") as string)?.trim().toUpperCase(),
        pin: (formData.get("pin") as string)?.trim(),
    };

    const validated = claimSchema.safeParse(rawData);
    if (!validated.success) {
        return {
            error: "入力内容を確認してください",
            fieldErrors: validated.error.flatten().fieldErrors
        };
    }

    const supabaseAdmin = createAdminClient();

    try {
        const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
        const { count: failCount } = await supabaseAdmin
            .from("claim_attempts")
            .select("*", { count: 'exact', head: true })
            .eq("user_id", user.id)
            .eq("success", false)
            .gt("attempted_at", tenMinutesAgo);

        if (failCount && failCount >= 5) {
            return { error: "試行回数が上限を超えました。しばらく時間を置いてから再試行してください。" };
        }

        const { familyId } = await ensureFamilyExists(supabase, user.id);

        const { data: invite } = await supabaseAdmin
            .from("member_invitations")
            .select("*")
            .eq("code", validated.data.code)
            .eq("pin", validated.data.pin)
            .gt("expires_at", new Date().toISOString())
            .is("used_at", null)
            .maybeSingle();

        if (!invite) {
            await supabaseAdmin.from("claim_attempts").insert({ user_id: user.id, success: false });
            return { error: "コードまたはPINが正しくないか、期限切れです" };
        }

        let successCount = 0;
        if (invite.target_member_ids && invite.target_member_ids.length > 0) {
            for (const memberId of invite.target_member_ids) {
                const { data: existing } = await supabaseAdmin
                    .from("members")
                    .select("family_id")
                    .eq("id", memberId)
                    .single();
                
                if (existing?.family_id) continue;

                const { error: updateError } = await supabaseAdmin
                    .from("members")
                    .update({
                        family_id: familyId,
                        claim_code: null
                    })
                    .eq("id", memberId);
                
                if (!updateError) {
                    await syncMemberGroups(invite.team_id, memberId);
                    successCount++;
                }
            }
        }

        if (successCount > 0) {
            await supabaseAdmin.from("claim_attempts").insert({ user_id: user.id, success: true });
            await supabaseAdmin
                .from("member_invitations")
                .update({ used_at: new Date().toISOString() })
                .eq("id", invite.id);

            if (invite.role && invite.role !== 'general') {
                await supabaseAdmin
                    .from("team_admins")
                    .upsert(
                        { team_id: invite.team_id, user_id: user.id, role: invite.role as any }, // eslint-disable-line @typescript-eslint/no-explicit-any
                        { onConflict: 'team_id, user_id' }
                    );
            }

            revalidatePath("/");
            revalidatePath("/settings");
            return { success: true, message: `${successCount}件のメンバーと連携しました` };
        } else {
            return { error: "連携可能なメンバーが見つかりませんでした（既に連携済みの可能性があります）" };
        }

    } catch (e: any) { // eslint-disable-line @typescript-eslint/no-explicit-any
        console.error("Claim Error:", e);
        return { error: "予期せぬエラーが発生しました: " + e.message };
    }
}

// ---------------------------
// 新規追加: メール通知専用アドレス管理
// ---------------------------

export async function addFamilyEmail(formData: FormData): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const email = formData.get("email") as string;
    const validated = emailInputSchema.safeParse({ email });
    if (!validated.success) {
        return { error: "有効なメールアドレスを入力してください" };
    }

    try {
        await mutateFamilyForUser(user.id, { action: "addEmail", email: validated.data.email });
        revalidatePath("/settings");
        return { success: true };
    } catch (error) { return { error: error instanceof Error ? error.message : "追加に失敗しました" }; }
}

export async function removeFamilyEmail(targetEmail: string): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    try {
        await mutateFamilyForUser(user.id, { action: "removeEmail", email: targetEmail });
        revalidatePath("/settings");
        return { success: true };
    } catch (error) { return { error: error instanceof Error ? error.message : "削除に失敗しました" }; }
}

// ---------------------------
// 既存アクションの続き
// ---------------------------

export async function updateAttendance(eventId: string, memberId: string, status: string, note?: string): Promise<void> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Unauthorized");

    await updateAttendanceForUser(user.id, eventId, { memberId, status, note });

    revalidatePath("/");
    revalidatePath(`/events/${eventId}`);
}

export async function createInviteLink(familyId: string): Promise<string> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Unauthorized");
    void familyId;
    const result = await mutateFamilyForUser(user.id, { action: "createInvite" }) as { invitePath?: string };
    const token = result.invitePath?.split("/").pop();
    if (!token) throw new Error("招待リンクを作成できませんでした");
    return token;
}

export async function joinFamily(token: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    // RPC呼び出し
    const { data: rpcData, error } = await supabase.rpc('join_family_transaction', {
        p_invite_token: token,
        p_user_id: user.id
    });

    if (error) {
        console.error("Join Family Error:", error);
        return { success: false, message: "処理に失敗しました" };
    }

    // RPC戻り値の型キャスト
    const result = rpcData as { success: boolean; message?: string } | null;

    if (!result || !result.success) {
        return { success: false, message: result?.message || "無効な招待またはエラーが発生しました" };
    }

    revalidatePath("/");
    return { success: true };
}

export async function updateFamilyNameAction(formData: FormData): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };
    const rawData = { familyId: formData.get("familyId"), name: formData.get("name") };
    const validated = familyNameSchema.safeParse(rawData);
    if (!validated.success) return { error: "不正な入力です" };
    try {
        await mutateFamilyForUser(user.id, { action: "rename", name: validated.data.name });
        revalidatePath("/settings");
        return { success: true };
    } catch (error) { return { error: error instanceof Error ? error.message : "更新に失敗しました" }; }
}

export async function deleteFamilyAction(familyId: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };
    void familyId;
    try {
        await deleteFamilyForUser(user.id);
        revalidatePath("/"); revalidatePath("/settings");
        return { success: true };
    } catch (error) { return { error: error instanceof Error ? error.message : "削除に失敗しました" }; }
}

export async function createFamilyAction() {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await createFamilyForUser(user.id);
    revalidatePath("/");
    revalidatePath("/settings");
}

export async function unlinkMemberAction(memberId: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };
    try {
        await mutateFamilyForUser(user.id, { action: "unlinkMember", memberId });
        revalidatePath("/settings"); return { success: true };
    } catch (error) { return { error: error instanceof Error ? error.message : "解除に失敗しました" }; }
}

export async function leaveFamilyAction() {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };
    try {
        await mutateFamilyForUser(user.id, { action: "leave" });
        revalidatePath("/"); revalidatePath("/settings"); return { success: true };
    } catch (error) { return { error: error instanceof Error ? error.message : "脱退に失敗しました" }; }
}

export async function removeFamilyMemberAction(targetUserId: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };
    try {
        await mutateFamilyForUser(user.id, { action: "removeUser", userId: targetUserId });
        revalidatePath("/settings"); return { success: true };
    } catch (error) { return { error: error instanceof Error ? error.message : "削除に失敗しました" }; }
}

export async function transferFamilyOwnership(familyId: string, newOwnerId: string): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };
    void familyId;
    try {
        await mutateFamilyForUser(user.id, { action: "transfer", userId: newOwnerId });
        revalidatePath("/settings"); return { success: true };
    } catch (error) { return { error: error instanceof Error ? error.message : "譲渡に失敗しました" }; }
}
