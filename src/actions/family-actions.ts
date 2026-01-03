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

// ★修正: 誕生月(birthMonth)を追加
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

        // ★修正: RPCにbirth_monthも渡す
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

function isValidStatus(status: string): status is AttendanceStatus {
    return Object.values(ATTENDANCE_STATUS).includes(status as any);
}

export async function updateAttendance(eventId: string, memberId: string, status: string, note?: string): Promise<void> {
    console.log(`>>> updateAttendance: event=${eventId}, member=${memberId}, status=${status}`);

    // 1. 認証と権限チェックは通常のクライアントで行う
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
        console.error("Unauthorized: No user");
        throw new Error("Unauthorized");
    }

    if (!isValidStatus(status)) {
        console.error("Invalid status:", status);
        throw new Error("無効なステータスです");
    }

    const { data: member } = await supabase
        .from("members")
        .select("family_id, team_id")
        .eq("id", memberId)
        .single();

    if (!member) {
        console.error("Member not found:", memberId);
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
        console.error("Permission denied for user:", user.id);
        throw new Error("権限がありません");
    }

    // 2. 実際の書き込みはAdminクライアントで行う (RLS回避のため)
    console.log(">>> Permission granted. Updating with Admin Client...");
    const supabaseAdmin = createAdminClient();

    const updateData: any = {
        event_id: eventId,
        member_id: memberId,
        status: status,
        is_verified: false,
        updated_at: new Date().toISOString(),
    };

    if (note !== undefined) {
        updateData.note = note;
    }

    // Upsert実行
    const { error, data } = await supabaseAdmin
        .from("attendances")
        .upsert(updateData, { onConflict: 'event_id, member_id' })
        .select();

    if (error) {
        console.error("Attendance Update Error:", error);
        throw new Error("更新に失敗しました: " + error.message);
    }

    console.log(">>> Update Success:", data);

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

    const { error } = await supabaseAdmin
        .from("family_users")
        .insert({ family_id: invite.family_id, user_id: user.id });

    if (error) {
        console.error("Join Family Error:", error);
        return { success: false, message: "既に参加しているか、エラーが発生しました" };
    }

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

    if (!m || !fu || m.family_id !== fu.family_id) return { error: "権限がありません" };

    await supabase.from("members").update({ family_id: null }).eq("id", memberId);

    revalidatePath("/family/settings");
}