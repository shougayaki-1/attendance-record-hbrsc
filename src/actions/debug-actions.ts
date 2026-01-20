"use server";

import { createClient } from "@/utils/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import webpush from 'web-push';
import { Database } from "@/types/supabase";

// Admin Client
function createAdminClient() {
    return createSupabaseClient<Database>(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
        { auth: { persistSession: false } }
    );
}

// テスト通知を自分自身に送る
export async function sendTestNotification() {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "ログインしてください" };

    const supabaseAdmin = createAdminClient();

    // 自分の購読情報を取得
    const { data: subs } = await supabaseAdmin
        .from("push_subscriptions")
        .select("*")
        .eq("user_id", user.id);

    if (!subs || subs.length === 0) {
        return { error: "プッシュ通知の登録が見つかりません。設定を「有効」にしてください。" };
    }

    // VAPID設定
    webpush.setVapidDetails(
        'mailto:app.admin@hbrsc.org',
        process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
        process.env.VAPID_PRIVATE_KEY!
    );

    const payload = JSON.stringify({
        title: "🔔 通知テスト",
        body: "これが届けば設定は成功しています！",
        url: "/"
    });

    let successCount = 0;
    let failCount = 0;

    const results = await Promise.allSettled(subs.map(async (sub) => {
        try {
            await webpush.sendNotification({
                endpoint: sub.endpoint,
                keys: { p256dh: sub.p256dh, auth: sub.auth_key }
            }, payload);
            return "success";
        } catch (e: any) { // eslint-disable-line @typescript-eslint/no-explicit-any
            console.error("Test Push Error:", e);
            if (e.statusCode === 410 || e.statusCode === 404) {
                // 無効なものは削除
                await supabaseAdmin.from("push_subscriptions").delete().eq("id", sub.id);
            }
            throw e;
        }
    }));

    results.forEach(r => {
        if (r.status === 'fulfilled') successCount++;
        else failCount++;
    });

    if (successCount === 0) {
        return { error: `送信に失敗しました (${failCount}件のエラー)。通知設定をリセットしてください。` };
    }

    return { success: true, message: `${successCount}件の端末に送信しました` };
}

// 自分の購読情報を全削除する（リセット用）
export async function resetMySubscriptions() {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const supabaseAdmin = createAdminClient();
    await supabaseAdmin.from("push_subscriptions").delete().eq("user_id", user.id);
    return { success: true };
}