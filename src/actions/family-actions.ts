"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

// 家族作成（内部利用ヘルパー）
async function ensureFamilyExists(supabase: any, userId: string) {
    const { data: familyUser } = await supabase.from("family_users").select("family_id").eq("user_id", userId).single();
    if (familyUser) return familyUser.family_id;

    const { data: family, error: familyError } = await supabase
        .from("families")
        .insert({ name: "My Family", owner_id: userId })
        .select().single();

    if (familyError) throw new Error("家族グループの作成に失敗しました");
    await supabase.from("family_users").insert({ family_id: family.id, user_id: userId });
    return family.id;
}

// フォームから直接呼ばれる用（戻り値 void）
export async function createFamilyAction(_formData: FormData): Promise<void> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await ensureFamilyExists(supabase, user.id);
    revalidatePath("/");
}

export async function claimMemberAction(formData: FormData): Promise<{ success?: boolean; error?: string }> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "ログインしてください" };

    const code = (formData.get("code") as string).toUpperCase().trim();
    const birthMonth = parseInt(formData.get("birthMonth") as string);

    try {
        await ensureFamilyExists(supabase, user.id);
        const { error } = await supabase.rpc("claim_member", {
            p_claim_code: code,
            p_birth_month: birthMonth,
        });

        if (error) throw new Error("コードまたは誕生月が間違っています");

        revalidatePath("/");
        revalidatePath("/family/settings");
        return { success: true };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function updateAttendance(eventId: string, memberId: string, status: string, note?: string): Promise<void> {
    const supabase = await createClient();
    const updateData: any = {
        event_id: eventId,
        member_id: memberId,
        status: status,
        updated_at: new Date().toISOString(),
    };
    if (note !== undefined) updateData.note = note;

    const { error } = await supabase.from("attendances").upsert(updateData, { onConflict: 'event_id, member_id' });
    if (error) throw new Error("更新に失敗しました");

    revalidatePath("/");
    revalidatePath(`/events/${eventId}`);
}

// フォームから呼ばれる用（戻り値 void）
export async function updateFamilyNameAction(formData: FormData): Promise<void> {
    const supabase = await createClient();
    const name = formData.get("name") as string;
    const familyId = formData.get("familyId") as string;
    await supabase.from("families").update({ name }).eq("id", familyId);
    revalidatePath("/family/settings");
}

export async function createInviteLink(familyId: string): Promise<string> {
    const supabase = await createClient();
    const token = crypto.randomUUID();
    const { error } = await supabase.from("family_invitations").insert({ family_id: familyId, token: token });
    if (error) throw new Error("招待リンクの生成に失敗しました");
    return token;
}

export async function joinFamily(token: string): Promise<{ success: boolean; message?: string }> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    const { data: invite } = await supabase.from("family_invitations").select("*").eq("token", token).gt("expires_at", new Date().toISOString()).is("used_at", null).single();
    if (!invite) return { success: false, message: "招待リンクが無効です。" };

    const { error } = await supabase.from("family_users").insert({ family_id: invite.family_id, user_id: user.id });
    if (error) return { success: false, message: "既に参加しているか、エラーが発生しました。" };

    await supabase.from("family_invitations").update({ used_at: new Date().toISOString() }).eq("id", invite.id);
    revalidatePath("/");
    return { success: true };
}