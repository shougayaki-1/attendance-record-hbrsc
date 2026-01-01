"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

// 家族作成（内部利用ヘルパー）
// 戻り値: { familyId: string, created: boolean }
async function ensureFamilyExists(supabase: any, userId: string) {
    const { data: familyUser } = await supabase.from("family_users").select("family_id").eq("user_id", userId).single();
    if (familyUser) return { familyId: familyUser.family_id, created: false };

    const { data: family, error: familyError } = await supabase
        .from("families")
        .insert({ name: "My Family", owner_id: userId })
        .select()
        .single();

    if (familyError) throw new Error("家族グループの作成に失敗しました");
    await supabase.from("family_users").insert({ family_id: family.id, user_id: userId });
    return { familyId: family.id, created: true };
}

// フォームから直接呼ばれる用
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

    let createdFamilyId: string | null = null;

    try {
        // 家族グループ取得または作成
        const { familyId, created } = await ensureFamilyExists(supabase, user.id);
        if (created) createdFamilyId = familyId;

        // 連携実行 (DB関数)
        const { error } = await supabase.rpc("claim_member", {
            p_claim_code: code,
            p_birth_month: birthMonth,
        });

        if (error) throw new Error("コードまたは誕生月が間違っています");

        revalidatePath("/");
        revalidatePath("/family/settings");
        return { success: true };

    } catch (e: any) {
        // Zombie Family対策: エラー時、新規作成された空家族を削除
        if (createdFamilyId) {
            const { count } = await supabase.from("members").select("*", { count: 'exact', head: true }).eq("family_id", createdFamilyId);
            if (count === 0) {
                await supabase.from("family_users").delete().eq("family_id", createdFamilyId);
                await supabase.from("families").delete().eq("id", createdFamilyId);
            }
        }
        return { error: e.message };
    }
}

export async function updateAttendance(eventId: string, memberId: string, status: string, note?: string): Promise<void> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Unauthorized");

    // 1. 権限チェック
    const { data: member } = await supabase.from("members").select("family_id, team_id").eq("id", memberId).single();
    if (!member) throw new Error("メンバーが見つかりません");

    const { data: isParent } = await supabase.from("family_users")
        .select("id")
        .eq("user_id", user.id)
        .eq("family_id", member.family_id)
        .single();

    let isStaff = false;
    if (!isParent) {
        const { data: team } = await supabase.from("teams").select("owner_id").eq("id", member.team_id).single();
        if (team?.owner_id === user.id) {
            isStaff = true;
        } else {
            const { data: admin } = await supabase.from("team_admins")
                .select("role")
                .eq("team_id", member.team_id)
                .eq("user_id", user.id)
                .single();
            if (admin && ['admin', 'manager', 'coach'].includes(admin.role)) isStaff = true;
        }
    }

    if (!isParent && !isStaff) throw new Error("権限がありません");

    // 2. 更新実行 (is_verifiedをリセット)
    const updateData: any = {
        event_id: eventId,
        member_id: memberId,
        status: status,
        is_verified: false,
        updated_at: new Date().toISOString(),
    };
    if (note !== undefined) updateData.note = note;

    const { error } = await supabase.from("attendances").upsert(updateData, { onConflict: 'event_id, member_id' });
    if (error) throw new Error("更新に失敗しました");

    revalidatePath("/");
    revalidatePath(`/events/${eventId}`);
}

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
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    const { error } = await supabase.from("family_invitations").insert({ family_id: familyId, token: token, expires_at: expiresAt });
    if (error) throw new Error("招待リンクの生成に失敗しました");
    return token;
}

export async function joinFamily(token: string): Promise<{ success: boolean; message?: string }> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    const { data: invite } = await supabase.from("family_invitations").select("*").eq("token", token).gt("expires_at", new Date().toISOString()).is("used_at", null).single();
    if (!invite) return { success: false, message: "招待リンクが無効です。" };

    // 現在の所属を確認
    const { data: currentLink } = await supabase.from("family_users").select("family_id").eq("user_id", user.id).single();

    if (currentLink) {
        if (currentLink.family_id === invite.family_id) {
            return { success: false, message: "既にこの家族グループに参加しています。" };
        }

        // 別の家族グループにいる場合 -> 統合・移動プロセス
        try {
            const { data: oldFamily } = await supabase.from("families").select("owner_id").eq("id", currentLink.family_id).single();
            const isOldOwner = oldFamily?.owner_id === user.id;

            // 旧グループの人数確認
            const { count } = await supabase.from("family_users").select("*", { count: 'exact', head: true }).eq("family_id", currentLink.family_id);
            const isSolo = count === 1;

            // ★修正: オーナーかつ他メンバーがいる場合は移動不可（データ孤児化防止）
            if (isOldOwner && !isSolo) {
                return {
                    success: false,
                    message: "あなたは現在の家族グループの管理者であり、他のメンバーが残っています。移動する前に、他のメンバーを削除するか、管理権限を移譲してください。"
                };
            }

            // ★修正: オーナー権限を持つ場合のみ、子供(members)を連れて行く
            // 一般メンバーが移動する場合は、子供は旧オーナーの元に残る
            if (isOldOwner) {
                await supabase.from("members").update({ family_id: invite.family_id }).eq("family_id", currentLink.family_id);
            }

            // 旧グループから脱退
            await supabase.from("family_users").delete().eq("user_id", user.id).eq("family_id", currentLink.family_id);

            // 自分一人だった（空になった）場合は、旧グループ自体を削除
            if (isSolo && isOldOwner) {
                await supabase.from("family_invitations").delete().eq("family_id", currentLink.family_id);
                await supabase.from("families").delete().eq("id", currentLink.family_id);
            }
        } catch (e) {
            console.error("Family merge error:", e);
            return { success: false, message: "家族グループの移動に失敗しました。" };
        }
    }

    // 新グループに参加
    const { error } = await supabase.from("family_users").insert({ family_id: invite.family_id, user_id: user.id });
    if (error) return { success: false, message: "既に参加しているか、エラーが発生しました。" };

    await supabase.from("family_invitations").update({ used_at: new Date().toISOString() }).eq("id", invite.id);
    revalidatePath("/");
    return { success: true };
}

export async function deleteFamilyAction(familyId: string): Promise<{ success?: boolean; error?: string }> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "ログインしてください" };

    const { data: family } = await supabase.from("families").select("owner_id").eq("id", familyId).single();
    if (family?.owner_id !== user.id) return { error: "削除権限がありません（オーナーのみ削除可能です）" };

    try {
        await supabase.from("family_invitations").delete().eq("family_id", familyId);
        await supabase.from("members").delete().eq("family_id", familyId);
        await supabase.from("family_users").delete().eq("family_id", familyId);

        const { error } = await supabase.from("families").delete().eq("id", familyId);
        if (error) throw error;

        revalidatePath("/");
        return { success: true };
    } catch (e: any) {
        return { error: "削除に失敗しました: " + e.message };
    }
}

// ★追加: 子供の連携解除
export async function unlinkMemberAction(memberId: string): Promise<{ success?: boolean; error?: string }> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    // 1. ユーザーがそのメンバーの保護者であるか確認
    const { data: familyUser } = await supabase.from("family_users").select("family_id").eq("user_id", user.id).single();
    if (!familyUser) return { error: "家族グループが見つかりません" };

    const { data: member } = await supabase.from("members").select("family_id").eq("id", memberId).single();
    if (!member) return { error: "メンバーが見つかりません" };

    if (member.family_id !== familyUser.family_id) {
        return { error: "このメンバーの連携を解除する権限がありません" };
    }

    // 2. 連携解除 (family_id = null)
    const { error } = await supabase.from("members").update({ family_id: null }).eq("id", memberId);

    if (error) return { error: "解除に失敗しました" };

    revalidatePath("/family/settings");
    revalidatePath("/");
    return { success: true };
}