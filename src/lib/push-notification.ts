import webpush from 'web-push';
import { createClient } from "@/utils/supabase/server";

// VAPIDキーの設定 (環境変数から読み込み)
const vapidKeys = {
    publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '',
    privateKey: process.env.VAPID_PRIVATE_KEY || '',
};

if (vapidKeys.publicKey && vapidKeys.privateKey) {
    webpush.setVapidDetails(
        'mailto:example@yourdomain.com',
        vapidKeys.publicKey,
        vapidKeys.privateKey
    );
}

type PushPayload = {
    title: string;
    body: string;
    url: string;
};

export async function sendNotificationToTeam(teamId: string, payload: PushPayload) {
    const supabase = await createClient();

    // 1. そのチームに関係する全ユーザーのIDを取得
    // A. 管理者
    const { data: admins } = await supabase.from("team_admins").select("user_id").eq("team_id", teamId);
    // B. メンバーの家族
    const { data: members } = await supabase.from("members").select("family_users(user_id)").eq("team_id", teamId);

    const userIds = new Set<string>();
    admins?.forEach(a => userIds.add(a.user_id));
    members?.forEach((m: any) => {
        const familyUsers = Array.isArray(m.family_users) ? m.family_users : [m.family_users];
        familyUsers.forEach((fu: any) => fu && userIds.add(fu.user_id));
    });

    if (userIds.size === 0) return;

    // 2. 購読情報を取得
    const { data: subs } = await supabase
        .from("push_subscriptions")
        .select("*")
        .in("user_id", Array.from(userIds));

    if (!subs || subs.length === 0) return;

    // 3. 全購読先に送信
    const notifications = subs.map(async (sub) => {
        const pushSubscription = {
            endpoint: sub.endpoint,
            keys: {
                p256dh: sub.p256dh,
                auth: sub.auth_key
            }
        };

        try {
            await webpush.sendNotification(pushSubscription, JSON.stringify(payload));
        } catch (error: any) {
            if (error.statusCode === 410 || error.statusCode === 404) {
                // 期限切れ、または無効な購読情報を削除
                await supabase.from("push_subscriptions").delete().eq("id", sub.id);
            }
        }
    });

    await Promise.allSettled(notifications);
}