"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

// --- 家族作成 (内部利用用ヘルパー) ---
async function ensureFamilyExists(supabase: any, userId: string) {
    const { data: familyUser } = await supabase.from("family_users").select("family_id").eq("user_id", userId).single();

    if (familyUser) return familyUser.family_id;

    const { data: family, error: familyError } = await supabase
        .from("families")
        .insert({ name: "My Family", owner_id: userId })
        .select()
        .single();

    if (familyError) throw new Error("家族グループの自動作成に失敗しました");

    const { error: linkError } = await supabase
        .from("family_users")
        .insert({ family_id: family.id, user_id: userId });

    if (linkError) throw new Error("ユーザーの紐付けに失敗しました");

    return family.id;
}

// --- 既存のcreateFamily (手動作成用) ---
// ★修正: 戻り値をvoidにするため、return文を削除しました
// ★修正: 引数を必須のFormData型にしました（form actionの型定義に合わせるため）
export async function createFamily(_formData: FormData) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    await ensureFamilyExists(supabase, user.id);
    revalidatePath("/");
    // return { success: true }; // ← 削除
}

// --- メンバー連携 (Claim) ---
export async function claimMemberAction(formData: FormData) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    await ensureFamilyExists(supabase, user.id);

    const code = formData.get("code") as string;
    const birthMonth = parseInt(formData.get("birthMonth") as string);
    const formattedCode = code.toUpperCase().trim();

    const { error } = await supabase.rpc("claim_member", {
        p_claim_code: formattedCode,
        p_birth_month: birthMonth,
    });

    if (error) {
        console.error("Claim Error:", error);
        throw new Error("連携に失敗しました。コードまたは誕生月が間違っています。");
    }

    revalidatePath("/");
    return { success: true };
}

// --- 出欠更新 ---
type AttendanceStatus = 'present' | 'absent' | 'late' | 'early_leave' | 'undecided';

export async function updateAttendance(eventId: string, memberId: string, status: string, note?: string) {
    const supabase = await createClient();
    const updateData: any = {
        event_id: eventId,
        member_id: memberId,
        status: status as AttendanceStatus,
        updated_at: new Date().toISOString(),
    };
    if (note !== undefined) updateData.note = note;

    const { error } = await supabase
        .from("attendances")
        .upsert(updateData, { onConflict: 'event_id, member_id' });

    if (error) throw new Error("出欠の更新に失敗しました");

    revalidatePath("/");
    revalidatePath(`/events/${eventId}`);
    revalidatePath(`/teams`);
}

// --- 家族名変更 ---
export async function updateFamilyName(formData: FormData) {
    const supabase = await createClient();
    const name = formData.get("name") as string;
    const familyId = formData.get("familyId") as string;
    const { error } = await supabase.from("families").update({ name }).eq("id", familyId);
    if (error) throw new Error("更新に失敗しました");
    revalidatePath("/family/settings");
}

// --- 家族招待リンク生成 ---
export async function createInviteLink(familyId: string) {
    const supabase = await createClient();
    const token = crypto.randomUUID();
    const { error } = await supabase.from("family_invitations").insert({ family_id: familyId, token: token });
    if (error) throw new Error("招待リンクの生成に失敗しました");
    return token;
}

// --- 家族参加 (Join) ---
export async function joinFamily(token: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    const { data: invite } = await supabase.from("family_invitations").select("*").eq("token", token).gt("expires_at", new Date().toISOString()).is("used_at", null).single();
    if (!invite) return { success: false, message: "招待リンクが無効か、期限切れです。" };

    const { data: existing } = await supabase.from("family_users").select("*").eq("family_id", invite.family_id).eq("user_id", user.id).single();
    if (existing) return { success: false, message: "すでにこの家族に参加しています。" };

    const { error } = await supabase.from("family_users").insert({ family_id: invite.family_id, user_id: user.id });
    if (error) throw new Error("参加に失敗しました");

    await supabase.from("family_invitations").update({ used_at: new Date().toISOString() }).eq("id", invite.id);
    revalidatePath("/");
    return { success: true };
}