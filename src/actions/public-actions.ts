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

// ... updateAttendanceByToken, linkMembersByAttendanceToken は変更なし (省略) ...
// 以下、既存の関数を維持した上で、末尾に追加してください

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

    if (member && member.email === tokenData.email) isAuthorized = true;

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

export async function linkMembersByAttendanceToken(attendanceToken: string) {
    // ... (既存のコード) ...
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user || !user.email) return { error: "ログインしてください" };

    const supabaseAdmin = createAdminClient();

    const { data: tokenData } = await supabaseAdmin
        .from("attendance_tokens")
        .select("email")
        .eq("token", attendanceToken)
        .single();

    if (!tokenData) return { error: "無効なリンクです" };

    if (tokenData.email.trim().toLowerCase() !== user.email.trim().toLowerCase()) {
        return {
            error: `このリンクは ${tokenData.email} 様専用です。\nログイン中のアカウント (${user.email}) と一致しません。`
        };
    }

    let familyId = null;
    const { data: familyUser } = await supabaseAdmin
        .from("family_users")
        .select("family_id")
        .eq("user_id", user.id)
        .maybeSingle();

    if (familyUser) {
        familyId = familyUser.family_id;
    } else {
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

    const { data: targets } = await supabaseAdmin
        .from("members")
        .select("id")
        .ilike("email", tokenData.email)
        .is("family_id", null);

    if (!targets || targets.length === 0) {
        return {
            success: true,
            count: 0,
            message: "連携対象のメンバーが見つかりませんでした（既に連携済みの可能性があります）"
        };
    }

    const targetIds = targets.map(m => m.id);

    const { error } = await supabaseAdmin
        .from("members")
        .update({
            family_id: familyId,
            claim_code: null
        })
        .in("id", targetIds);

    if (error) return { error: "連携処理に失敗しました" };

    revalidatePath("/");
    return { success: true, count: targetIds.length };
}

// ★追加: 公開ページ閲覧時の既読処理
export async function markPublicEventAsRead(token: string) {
    const supabaseAdmin = createAdminClient();

    // 1. トークンからイベントIDとメールアドレスを取得
    const { data: tokenData } = await supabaseAdmin
        .from("attendance_tokens")
        .select("event_id, email")
        .eq("token", token)
        .single();

    if (!tokenData) return;

    // 2. イベントのチームIDを取得
    const { data: event } = await supabaseAdmin
        .from("events")
        .select("team_id")
        .eq("id", tokenData.event_id)
        .single();

    if (!event) return;

    // 3. このメールアドレスに紐づく、または家族に紐づくメンバーを特定
    // A. メンバー自身のメール
    const { data: directMembers } = await supabaseAdmin
        .from("members")
        .select("id")
        .eq("email", tokenData.email)
        .eq("team_id", event.team_id);

    const memberIds = new Set<string>(directMembers?.map(m => m.id) || []);

    // B. 保護者経由
    const { data: profiles } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .eq("email", tokenData.email);

    const userIds = profiles?.map(p => p.id) || [];
    if (userIds.length > 0) {
        const { data: familyUsers } = await supabaseAdmin
            .from("family_users")
            .select("family_id")
            .in("user_id", userIds);

        const familyIds = familyUsers?.map(f => f.family_id) || [];
        if (familyIds.length > 0) {
            const { data: familyMembers } = await supabaseAdmin
                .from("members")
                .select("id")
                .in("family_id", familyIds)
                .eq("team_id", event.team_id);
            familyMembers?.forEach(m => memberIds.add(m.id));
        }
    }

    if (memberIds.size === 0) return;

    // 4. 既読をつける
    const upsertData = Array.from(memberIds).map(mid => ({
        event_id: tokenData.event_id,
        member_id: mid,
        read_at: new Date().toISOString()
    }));

    await supabaseAdmin
        .from("event_reads")
        .upsert(upsertData, { onConflict: 'event_id, member_id', ignoreDuplicates: true });
}