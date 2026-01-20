"use server";

import { createClient, TypedSupabaseClient } from "@/utils/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireCoachRole } from "@/lib/auth-check";
import { ATTENDANCE_STATUS } from "@/lib/constants";
import { Database } from "@/types/supabase";
import { syncMemberGroups } from "@/actions/member-actions";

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
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
        console.error("Missing Env Vars for Admin Client");
        throw new Error("Server configuration error: Missing Supabase Keys");
    }

    return createSupabaseClient<Database>(
        supabaseUrl,
        serviceRoleKey,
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

    const supabaseAdmin = createAdminClient();

    // 自分の家族IDを取得
    const { data: familyUser } = await supabaseAdmin
        .from("family_users")
        .select("family_id")
        .eq("user_id", user.id)
        .single();

    if (!familyUser) return { error: "家族グループが見つかりません" };

    // 現在のリストを取得
    const { data: family } = await supabaseAdmin
        .from("families")
        .select("additional_emails")
        .eq("id", familyUser.family_id)
        .single();

    const currentEmails: string[] = family?.additional_emails || [];

    if (currentEmails.includes(validated.data.email)) {
        return { error: "このメールアドレスは既に登録されています" };
    }

    const newEmails = [...currentEmails, validated.data.email];

    const { error } = await supabaseAdmin
        .from("families")
        .update({ additional_emails: newEmails })
        .eq("id", familyUser.family_id);

    if (error) {
        console.error("Add Email Error:", error);
        return { error: "追加に失敗しました" };
    }

    revalidatePath("/settings");
    return { success: true };
}

export async function removeFamilyEmail(targetEmail: string): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const supabaseAdmin = createAdminClient();

    const { data: familyUser } = await supabaseAdmin
        .from("family_users")
        .select("family_id")
        .eq("user_id", user.id)
        .single();

    if (!familyUser) return { error: "家族グループが見つかりません" };

    const { data: family } = await supabaseAdmin
        .from("families")
        .select("additional_emails")
        .eq("id", familyUser.family_id)
        .single();

    const currentEmails: string[] = family?.additional_emails || [];
    const newEmails = currentEmails.filter(e => e !== targetEmail);

    const { error } = await supabaseAdmin
        .from("families")
        .update({ additional_emails: newEmails })
        .eq("id", familyUser.family_id);

    if (error) return { error: "削除に失敗しました" };

    revalidatePath("/settings");
    return { success: true };
}

// ---------------------------
// 既存アクションの続き
// ---------------------------

export async function updateAttendance(eventId: string, memberId: string, status: string, note?: string): Promise<void> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Unauthorized");

    if (!Object.values(ATTENDANCE_STATUS).includes(status as any)) throw new Error("無効なステータスです"); // eslint-disable-line @typescript-eslint/no-explicit-any

    const { data: member } = await supabase
        .from("members")
        .select("family_id, team_id")
        .eq("id", memberId)
        .single();

    if (!member) throw new Error("メンバーが見つかりません");

    const isStaff = await requireCoachRole(supabase, member.team_id, user.id);
    let isParent = false;

    if (member.family_id) {
        const { count } = await supabase
            .from("family_users")
            .select("*", { count: 'exact', head: true })
            .eq("user_id", user.id)
            .eq("family_id", member.family_id);
        if (count && count > 0) isParent = true;
    }

    if (!isStaff && !isParent) throw new Error("権限がありません");

    if (!isStaff) {
        const { data: event } = await supabase
            .from("events")
            .select("response_deadline, allow_late_answer")
            .eq("id", eventId)
            .single();
        
        if (event && event.response_deadline && !event.allow_late_answer) {
            if (new Date() > new Date(event.response_deadline)) {
                throw new Error("回答期限を過ぎています。変更が必要な場合はコーチへ連絡してください。");
            }
        }
    }

    const supabaseAdmin = createAdminClient();
    const updateData: any = { // eslint-disable-line @typescript-eslint/no-explicit-any
        event_id: eventId,
        member_id: memberId,
        status: status,
        is_verified: false,
        updated_at: new Date().toISOString(),
    };
    if (note !== undefined) updateData.note = note;

    const { error } = await supabaseAdmin
        .from("attendances")
        .upsert(updateData, { onConflict: 'event_id, member_id' })
        .select();

    if (error) throw new Error("更新に失敗しました: " + error.message);

    revalidatePath("/");
    revalidatePath(`/events/${eventId}`);
}

export async function createInviteLink(familyId: string): Promise<string> {
    const supabase = await createClient();
    const token = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    await supabase.from("family_invitations").insert({ family_id: familyId, token, expires_at: expiresAt });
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
    const rawData = { familyId: formData.get("familyId"), name: formData.get("name") };
    const validated = familyNameSchema.safeParse(rawData);
    if (!validated.success) return { error: "不正な入力です" };
    const { error } = await supabase.from("families").update({ name: validated.data.name }).eq("id", validated.data.familyId);
    if (error) return { error: "更新に失敗しました" };
    revalidatePath("/settings");
    return { success: true };
}

export async function deleteFamilyAction(familyId: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };
    const { data: f } = await supabase.from("families").select("owner_id").eq("id", familyId).single();
    if (f?.owner_id !== user.id) return { error: "権限がありません" };
    await supabase.from("families").delete().eq("id", familyId);
    revalidatePath("/");
    revalidatePath("/settings");
    return { success: true };
}

export async function createFamilyAction() {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await ensureFamilyExists(supabase, user.id);
    revalidatePath("/");
    revalidatePath("/settings");
}

export async function unlinkMemberAction(memberId: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };
    const { data: m } = await supabase.from("members").select("family_id").eq("id", memberId).single();
    const { data: fu } = await supabase.from("family_users").select("family_id").eq("user_id", user.id).single();
    if (!m || !fu || m.family_id !== fu.family_id) return { error: "権限がありません" };
    const supabaseAdmin = createAdminClient();
    const { error } = await supabaseAdmin.from("members").update({ family_id: null, claim_code: null }).eq("id", memberId);
    if (error) return { error: "解除に失敗しました" };
    revalidatePath("/settings");
    return { success: true };
}

export async function leaveFamilyAction() {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };
    const supabaseAdmin = createAdminClient();
    const { data: familyUser } = await supabaseAdmin.from("family_users").select("family_id, families(owner_id)").eq("user_id", user.id).single();
    if (!familyUser) return { error: "家族グループに所属していません" };
    const family = familyUser.families as any; // eslint-disable-line @typescript-eslint/no-explicit-any
    if (family.owner_id === user.id) return { error: "家族の代表者は脱退できません。グループを削除するか、他のメンバーに権限を譲渡してください。" };
    const { error: deleteError } = await supabaseAdmin.from("family_users").delete().eq("family_id", familyUser.family_id).eq("user_id", user.id);
    if (deleteError) return { error: "脱退に失敗しました" };
    await ensureFamilyExists(supabase, user.id);
    revalidatePath("/");
    revalidatePath("/settings");
    return { success: true };
}

export async function removeFamilyMemberAction(targetUserId: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };
    const supabaseAdmin = createAdminClient();
    const { data: myFamilyUser } = await supabaseAdmin.from("family_users").select("family_id, families(owner_id)").eq("user_id", user.id).single();
    if (!myFamilyUser) return { error: "家族情報が見つかりません" };
    const myFamily = myFamilyUser.families as any; // eslint-disable-line @typescript-eslint/no-explicit-any
    if (!myFamily || myFamily.owner_id !== user.id) return { error: "権限がありません" };
    const { data: targetUser } = await supabaseAdmin.from("family_users").select("family_id").eq("user_id", targetUserId).eq("family_id", myFamilyUser.family_id).single();
    if (!targetUser) return { error: "対象のメンバーが見つかりません" };
    if (targetUserId === user.id) return { error: "自分自身を削除することはできません" };
    const { error: deleteError } = await supabaseAdmin.from("family_users").delete().eq("family_id", myFamilyUser.family_id).eq("user_id", targetUserId);
    if (deleteError) return { error: "削除に失敗しました" };
    try {
        const { data: newFamily } = await supabaseAdmin.from("families").insert({ name: "My Family", owner_id: targetUserId }).select().single();
        if (newFamily) await supabaseAdmin.from("family_users").insert({ family_id: newFamily.id, user_id: targetUserId });
    } catch (e) { console.error("Rescue failed:", e); }
    revalidatePath("/settings");
    return { success: true };
}

export async function transferFamilyOwnership(familyId: string, newOwnerId: string): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };
    const supabaseAdmin = createAdminClient();
    const { data: family } = await supabaseAdmin.from("families").select("owner_id").eq("id", familyId).single();
    if (!family || family.owner_id !== user.id) return { error: "権限がありません" };
    if (newOwnerId === user.id) return { error: "既にあなたがオーナーです" };
    const { data: newOwner } = await supabaseAdmin.from("family_users").select("user_id").eq("family_id", familyId).eq("user_id", newOwnerId).single();
    if (!newOwner) return { error: "指定されたメンバーはこの家族グループに所属していません" };
    const { error } = await supabaseAdmin.from("families").update({ owner_id: newOwnerId }).eq("id", familyId);
    if (error) return { error: "譲渡に失敗しました" };
    revalidatePath("/settings");
    return { success: true };
}