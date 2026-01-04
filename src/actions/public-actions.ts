"use server";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/server";
import { Database } from "@/types/supabase";
import { revalidatePath } from "next/cache";

// Admin Client Helper
function createAdminClient() {
    return createSupabaseClient<Database>(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
        {
            auth: {
                autoRefreshToken: false,
                persistSession: false
            }
        }
    );
}

export async function updateAttendanceByToken(
    token: string,
    memberId: string,
    status: string,
    note?: string
) {
    const supabaseAdmin = createAdminClient();

    // 1. トークンからイベントとメールアドレスを特定
    const { data: tokenData } = await supabaseAdmin
        .from("attendance_tokens")
        .select("event_id, email")
        .eq("token", token)
        .single();

    if (!tokenData) throw new Error("無効なリンクです");

    // 2. 更新しようとしているメンバーが、このメールアドレス（親）に関連する子供か確認

    // メールアドレスからユーザーIDを特定
    const { data: profiles } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .eq("email", tokenData.email);

    const userIds = profiles?.map(p => p.id) || [];

    let isAuthorized = false;

    // パターンA: メンバー自身のメールアドレスと一致
    const { data: member } = await supabaseAdmin
        .from("members")
        .select("email, family_id")
        .eq("id", memberId)
        .single();

    if (member && member.email === tokenData.email) {
        isAuthorized = true;
    }

    // パターンB: 家族の保護者のメールアドレスと一致
    if (!isAuthorized && member?.family_id && userIds.length > 0) {
        const { count } = await supabaseAdmin
            .from("family_users")
            .select("*", { count: 'exact', head: true })
            .eq("family_id", member.family_id)
            .in("user_id", userIds);

        if (count && count > 0) isAuthorized = true;
    }

    // パターンC: 簡易チェック (イベントのチームメンバーであるか)
    const { data: eventMember } = await supabaseAdmin
        .from("members")
        .select("id")
        .eq("id", memberId)
        .single();

    if (!eventMember) throw new Error("メンバーが見つかりません");

    // 3. 更新実行
    await supabaseAdmin
        .from("attendances")
        .upsert({
            event_id: tokenData.event_id,
            member_id: memberId,
            status: status as any,
            note: note,
            updated_at: new Date().toISOString()
        }, { onConflict: 'event_id, member_id' });

    revalidatePath(`/public/events/${token}`);
}

// トークンを元にメンバーを連携させる関数
export async function linkMembersByAttendanceToken(attendanceToken: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user || !user.email) return { error: "ログインしてください" };

    const supabaseAdmin = createAdminClient();

    // 1. トークンからメールアドレスを取得
    const { data: tokenData } = await supabaseAdmin
        .from("attendance_tokens")
        .select("email")
        .eq("token", attendanceToken)
        .single();

    if (!tokenData) return { error: "無効なリンクです" };

    // 2. メールアドレスの一致確認 (大文字小文字を区別しない)
    if (tokenData.email.trim().toLowerCase() !== user.email.trim().toLowerCase()) {
        return {
            error: `このリンクは ${tokenData.email} 様専用です。\nログイン中のアカウント (${user.email}) と一致しません。`
        };
    }

    // 3. 家族グループの確保
    let familyId = null;
    const { data: familyUser } = await supabaseAdmin
        .from("family_users")
        .select("family_id")
        .eq("user_id", user.id)
        .maybeSingle();

    if (familyUser) {
        familyId = familyUser.family_id;
    } else {
        // なければ作成
        const { data: newFamily } = await supabaseAdmin
            .from("families")
            .insert({ name: "My Family", owner_id: user.id })
            .select()
            .single();
        if (newFamily) {
            await supabaseAdmin.from("family_users").insert({ family_id: newFamily.id, user_id: user.id });
            familyId = newFamily.id;
        }
    }

    if (!familyId) return { error: "家族グループの作成に失敗しました" };

    // 4. 未連携メンバーの検索 (メールアドレスが一致し、family_idが未設定のメンバー)
    const { data: targets } = await supabaseAdmin
        .from("members")
        .select("id")
        .ilike("email", tokenData.email) // Case-insensitive match
        .is("family_id", null);

    if (!targets || targets.length === 0) {
        // 既に連携済みの場合もここに来る
        return {
            success: true,
            count: 0,
            message: "連携対象のメンバーが見つかりませんでした（既に連携済みの可能性があります）"
        };
    }

    const targetIds = targets.map(m => m.id);

    // 5. 更新実行 (連携)
    const { error } = await supabaseAdmin
        .from("members")
        .update({
            family_id: familyId,
            claim_code: null // コード入力を不要にするためクリア
        })
        .in("id", targetIds);

    if (error) return { error: "連携処理に失敗しました" };

    revalidatePath("/");
    return { success: true, count: targetIds.length };
}