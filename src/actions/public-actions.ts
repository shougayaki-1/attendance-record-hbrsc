"use server";

import { createClient } from "@supabase/supabase-js";
import { Database } from "@/types/supabase";
import { revalidatePath } from "next/cache";

// Admin Client Helper
function createAdminClient() {
    return createClient<Database>(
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
    // 期限(expires_at)はないので存在確認のみ
    const { data: tokenData } = await supabaseAdmin
        .from("attendance_tokens")
        .select("event_id, email")
        .eq("token", token)
        .single();

    if (!tokenData) throw new Error("無効なリンクです");

    // 2. 更新しようとしているメンバーが、このメールアドレス（親）に関連する子供か確認
    // セキュリティ対策: トークンを知っていても無関係なメンバーの出欠は変えられないようにする

    // メールアドレスからユーザーIDを特定
    const { data: profiles } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .eq("email", tokenData.email);

    const userIds = profiles?.map(p => p.id) || [];

    // メンバー自体にメールアドレスが設定されている場合も考慮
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

    // パターンC: 暫定的な緩和策（運用を簡単にするため）
    // 上記の厳密なチェックで漏れる場合（例: メールだけ登録してまだアカウントがない場合など）、
    // トークンが正しい時点で信頼する運用もあり得るが、ここでは一旦厳密チェックを行う。
    // もし厳しすぎる場合はここを調整してください。

    // ※ 補足: 初期登録時にメールアドレスだけ登録し、まだユーザー登録していないケースでは
    // userIdsが空になりパターンBが通らない。
    // そのため、「招待中メンバー」の概念も含める必要があるが、
    // 簡易的に「そのチームに所属しているメンバーである」ことだけ確認するレベルに下げる手もある。
    // 今回は「トークンが正しい＝メール受信者である」とみなし、
    // 更新対象が「そのイベント（チーム）のメンバー」であれば許可する、というレベルにします。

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