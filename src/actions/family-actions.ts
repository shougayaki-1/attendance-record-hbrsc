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
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Unauthorized");

    // 1. 権限チェック
    // A. そのメンバーの親であるか？
    const { data: member } = await supabase.from("members").select("family_id, team_id").eq("id", memberId).single();
    if (!member) throw new Error("メンバーが見つかりません");

    const { data: isParent } = await supabase.from("family_users")
        .select("id")
        .eq("user_id", user.id)
        .eq("family_id", member.family_id)
        .single();

    // B. そのチームのスタッフ(Coach以上)であるか？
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
            // Coach以上ならOK
            if (admin && ['admin', 'manager', 'coach'].includes(admin.role)) isStaff = true;
        }
    }

    if (!isParent && !isStaff) throw new Error("権限がありません");

    // 2. 更新実行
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
    // 24時間有効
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

        // 別の家族グループにいる場合 -> 統合プロセス
        try {
            // 1. 旧グループのオーナー権限確認
            const { data: oldFamily } = await supabase.from("families").select("owner_id").eq("id", currentLink.family_id).single();
            const isOldOwner = oldFamily?.owner_id === user.id;

            // 2. 子供（メンバー）を新グループに移動
            await supabase.from("members").update({ family_id: invite.family_id }).eq("family_id", currentLink.family_id);

            // 3. 旧グループから脱退
            await supabase.from("family_users").delete().eq("user_id", user.id).eq("family_id", currentLink.family_id);

            // 4. 旧グループが自分一人の所有物だったなら、空になったグループを削除
            if (isOldOwner) {
                const { count } = await supabase.from("family_users").select("*", { count: 'exact', head: true }).eq("family_id", currentLink.family_id);
                if (count === 0) {
                    await supabase.from("families").delete().eq("id", currentLink.family_id);
                }
            }
        } catch (e) {
            console.error("Family merge error:", e);
            return { success: false, message: "家族グループの統合に失敗しました。" };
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

    // オーナー権限チェック
    const { data: family } = await supabase.from("families").select("owner_id").eq("id", familyId).single();
    if (family?.owner_id !== user.id) return { error: "削除権限がありません（オーナーのみ削除可能です）" };

    try {
        // 関連データの削除
        await supabase.from("family_invitations").delete().eq("family_id", familyId);
        // メンバーを削除すると、それに紐づくAttendanceも消える想定(Cascade)だが念のためメンバー削除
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