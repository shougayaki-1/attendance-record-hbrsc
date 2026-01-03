"use server";

import { createClient, TypedSupabaseClient } from "@/utils/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireCoachRole } from "@/lib/auth-check";
import { ATTENDANCE_STATUS } from "@/lib/constants";
import { Database } from "@/types/supabase";

export type ActionResponse = {
    success?: boolean;
    error?: string;
    fieldErrors?: Record<string, string[]>;
    message?: string;
};

// 誕生月(birthMonth)を追加
const claimSchema = z.object({
    code: z.string().length(6, "コードは6桁です").regex(/^[A-Za-z0-9]+$/),
    birthMonth: z.coerce.number().min(1, "誕生月を選択してください").max(12),
});

const familyNameSchema = z.object({
    familyId: z.string().uuid(),
    name: z.string().min(1, "家族名を入力してください").max(30),
});

// 管理者権限クライアントの作成ヘルパー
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

export async function claimMemberAction(formData: FormData): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "ログインしてください" };

    const rawData = {
        code: (formData.get("code") as string)?.trim().toUpperCase(),
        birthMonth: formData.get("birthMonth"),
    };

    const validated = claimSchema.safeParse(rawData);
    if (!validated.success) {
        return {
            error: "入力内容を確認してください",
            fieldErrors: validated.error.flatten().fieldErrors
        };
    }

    try {
        await ensureFamilyExists(supabase, user.id);

        // RPCにbirth_monthも渡す
        const { error } = await supabase.rpc("claim_member", {
            p_claim_code: validated.data.code,
            p_birth_month: validated.data.birthMonth,
        });

        if (error) {
            console.error("RPC Error:", error);
            // エラーメッセージを親切にする
            if (error.message.includes("無効") || error.message.includes("間違って")) {
                return { error: "コードまたは誕生月が正しくないか、既に連携済みです" };
            }
            if (error.message.includes("上限")) {
                return { error: "試行回数が多すぎます。しばらく時間を置いてからお試しください。" };
            }
            return { error: error.message };
        }

        revalidatePath("/");
        revalidatePath("/family/settings");
        return { success: true };
    } catch (e: unknown) {
        console.error("Exception:", e);
        return { error: "予期せぬエラーが発生しました" };
    }
}

// 型ガード
type AttendanceStatus = Database['public']['Enums']['attendance_status'];
type AttendanceInsert = Database['public']['Tables']['attendances']['Insert'];

function isValidStatus(status: string): status is AttendanceStatus {
    return Object.values(ATTENDANCE_STATUS).includes(status as any);
}

export async function updateAttendance(eventId: string, memberId: string, status: string, note?: string): Promise<void> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
        throw new Error("Unauthorized");
    }

    if (!isValidStatus(status)) {
        throw new Error("無効なステータスです");
    }

    const { data: member } = await supabase
        .from("members")
        .select("family_id, team_id")
        .eq("id", memberId)
        .single();

    if (!member) {
        throw new Error("メンバーが見つかりません");
    }

    let hasPermission = false;

    // 1. 保護者権限チェック
    if (member.family_id) {
        const { count } = await supabase
            .from("family_users")
            .select("*", { count: 'exact', head: true })
            .eq("user_id", user.id)
            .eq("family_id", member.family_id);

        if (count && count > 0) {
            hasPermission = true;
        }
    }

    // 2. コーチ権限チェック
    if (!hasPermission) {
        hasPermission = await requireCoachRole(supabase, member.team_id, user.id);
    }

    if (!hasPermission) {
        throw new Error("権限がありません");
    }

    // 実際の書き込みはAdminクライアントで行う
    const supabaseAdmin = createAdminClient();

    const updateData: AttendanceInsert = {
        event_id: eventId,
        member_id: memberId,
        status: status,
        is_verified: false,
        updated_at: new Date().toISOString(),
    };

    if (note !== undefined) {
        updateData.note = note;
    }

    const { error } = await supabaseAdmin
        .from("attendances")
        .upsert(updateData, { onConflict: 'event_id, member_id' })
        .select();

    if (error) {
        throw new Error("更新に失敗しました: " + error.message);
    }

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

    const supabaseAdmin = createAdminClient();

    const { data: invite } = await supabaseAdmin
        .from("family_invitations")
        .select("*")
        .eq("token", token)
        .gt("expires_at", new Date().toISOString())
        .is("used_at", null)
        .maybeSingle();

    if (!invite) return { success: false, message: "無効な招待リンクです" };

    const targetFamilyId = invite.family_id;

    // 1. 現在参加している家族グループを確認
    const { data: currentFamilyUser } = await supabaseAdmin
        .from("family_users")
        .select("family_id")
        .eq("user_id", user.id)
        .maybeSingle();

    if (currentFamilyUser) {
        const sourceFamilyId = currentFamilyUser.family_id;

        // 既に同じ家族に参加している場合
        if (sourceFamilyId === targetFamilyId) {
            return { success: false, message: "既にこの家族グループに参加しています" };
        }

        // --- マージ処理 (古い家族のデータを新しい家族へ移動) ---

        // A. 子供(Members)を移動
        const { error: memberError } = await supabaseAdmin
            .from("members")
            .update({ family_id: targetFamilyId })
            .eq("family_id", sourceFamilyId);

        if (memberError) {
            console.error("Merge Members Error:", memberError);
            return { success: false, message: "メンバーデータの統合に失敗しました" };
        }

        // B. 保護者(FamilyUsers)を移動
        const { data: sourceUsers } = await supabaseAdmin
            .from("family_users")
            .select("user_id")
            .eq("family_id", sourceFamilyId);

        if (sourceUsers && sourceUsers.length > 0) {
            // 1. 古い家族との紐付けを削除
            await supabaseAdmin
                .from("family_users")
                .delete()
                .eq("family_id", sourceFamilyId);

            // 2. 新しい家族へ紐付け (重複時は無視)
            const newLinks = sourceUsers.map(u => ({
                family_id: targetFamilyId,
                user_id: u.user_id
            }));

            const { error: userError } = await supabaseAdmin
                .from("family_users")
                .upsert(newLinks, { onConflict: 'family_id, user_id', ignoreDuplicates: true });

            if (userError) {
                console.error("Merge Users Error:", userError);
                return { success: false, message: "ユーザーデータの統合に失敗しました" };
            }
        }

        // C. 古い家族グループ(箱)自体を削除
        await supabaseAdmin
            .from("families")
            .delete()
            .eq("id", sourceFamilyId);

    } else {
        // 現在どの家族にも属していない場合
        const { error } = await supabaseAdmin
            .from("family_users")
            .insert({ family_id: targetFamilyId, user_id: user.id });

        if (error) {
            console.error("Join Family Error:", error);
            return { success: false, message: "参加処理中にエラーが発生しました" };
        }
    }

    // 招待を使用済みにする
    await supabaseAdmin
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

    if (!m || !fu || m.family_id !== fu.family_id) {
        return { error: "権限がありません" };
    }

    const supabaseAdmin = createAdminClient();

    const newCode = Math.random().toString(36).substring(2, 8).toUpperCase();

    const { error } = await supabaseAdmin
        .from("members")
        .update({
            family_id: null,
            claim_code: newCode
        })
        .eq("id", memberId);

    if (error) {
        console.error("Unlink Error:", error);
        return { error: "解除に失敗しました" };
    }

    revalidatePath("/family/settings");
    return { success: true };
}

// --- 家族からの脱退 ---
export async function leaveFamilyAction() {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const supabaseAdmin = createAdminClient();

    // 1. 現在の家族情報を取得
    const { data: familyUser } = await supabaseAdmin
        .from("family_users")
        .select("family_id, families(owner_id)")
        .eq("user_id", user.id)
        .single();

    if (!familyUser) return { error: "家族グループに所属していません" };

    const family = familyUser.families as any;

    // オーナーは脱退できない（削除か譲渡が必要）
    if (family.owner_id === user.id) {
        return { error: "家族の代表者は脱退できません。グループを削除するか、他のメンバーに作り直してもらってください。" };
    }

    // 2. 脱退処理
    const { error: deleteError } = await supabaseAdmin
        .from("family_users")
        .delete()
        .eq("family_id", familyUser.family_id)
        .eq("user_id", user.id);

    if (deleteError) return { error: "脱退に失敗しました" };

    // 3. 新しい家族グループを作成して割り当て (難民化防止)
    await ensureFamilyExists(supabase, user.id);

    revalidatePath("/");
    return { success: true };
}

// --- メンバーの強制削除 (オーナーのみ) ---
export async function removeFamilyMemberAction(targetUserId: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const supabaseAdmin = createAdminClient();

    // 1. 権限チェック (自分がオーナーであること)
    const { data: myFamilyUser } = await supabaseAdmin
        .from("family_users")
        .select("family_id, families(owner_id)")
        .eq("user_id", user.id)
        .single();

    // ★修正: myFamilyUser の null チェックを追加
    if (!myFamilyUser) return { error: "家族情報が見つかりません" };

    const myFamily = myFamilyUser.families as any;
    if (!myFamily || myFamily.owner_id !== user.id) {
        return { error: "権限がありません" };
    }

    // 2. 対象が同じ家族にいるか確認
    const { data: targetUser } = await supabaseAdmin
        .from("family_users")
        .select("family_id")
        .eq("user_id", targetUserId)
        .eq("family_id", myFamilyUser.family_id)
        .single();

    if (!targetUser) return { error: "対象のメンバーが見つかりません" };
    if (targetUserId === user.id) return { error: "自分自身を削除することはできません" };

    // 3. 削除実行
    const { error: deleteError } = await supabaseAdmin
        .from("family_users")
        .delete()
        .eq("family_id", myFamilyUser.family_id)
        .eq("user_id", targetUserId);

    if (deleteError) return { error: "削除に失敗しました" };

    // 4. 削除されたユーザー用に新しい家族を作成 (難民化防止)
    // ensureFamilyExistsはsessionユーザーを見るため使えない。手動で作成する。
    try {
        const { data: newFamily } = await supabaseAdmin
            .from("families")
            .insert({ name: "My Family", owner_id: targetUserId })
            .select()
            .single();

        if (newFamily) {
            await supabaseAdmin
                .from("family_users")
                .insert({ family_id: newFamily.id, user_id: targetUserId });
        }
    } catch (e) {
        console.error("Rescue family creation failed:", e);
        // ここでのエラーは呼び出し元には返さない（削除自体は成功しているため）
    }

    revalidatePath("/family/settings");
    return { success: true };
}