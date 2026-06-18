import webpush from 'web-push';
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { Database } from "@/types/supabase";
import { env } from "@/env";
import { sendApnsToUsers } from "@/lib/apns";

type PushPayload = {
    title: string;
    body: string;
    url: string;
    targetGradYears?: number[] | null;
    targetGroupIds?: string[] | null;
};

// Admin Client (RLS回避用)
function createAdminClient() {
    return createClient<Database>(
        env.NEXT_PUBLIC_SUPABASE_URL,
        env.SUPABASE_SERVICE_ROLE_KEY,
        {
            auth: {
                autoRefreshToken: false,
                persistSession: false
            }
        }
    );
}

/**
 * 通知対象ユーザーIDを解決する。Web-Push / APNs の両方で共用。
 * 管理者は常に対象。メンバー(家族)は targetGradYears / targetGroupIds で絞り込む
 * (どちらも未指定なら全員)。
 */
export async function resolveTargetUserIds(
    supabase: SupabaseClient<Database>,
    teamId: string,
    targetGradYears?: number[] | null,
    targetGroupIds?: string[] | null
): Promise<string[]> {
    const { data: admins } = await supabase.from("team_admins").select("user_id").eq("team_id", teamId);

    const { data: members } = await supabase.from("members")
        .select("id, graduation_year, family_users(user_id), group_members(group_id)")
        .eq("team_id", teamId);

    const userIds = new Set<string>();
    admins?.forEach(a => userIds.add(a.user_id));

    // 現在の年度を計算（簡易的に4月始まり）
    const now = new Date();
    const currentFY = now.getMonth() + 1 < 4 ? now.getFullYear() - 1 : now.getFullYear();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    members?.forEach((m: any) => {
        const familyUsers = Array.isArray(m.family_users) ? m.family_users : [m.family_users];

        let isTarget = true;
        if ((targetGradYears?.length || 0) > 0 || (targetGroupIds?.length || 0) > 0) {
            isTarget = false;

            if (targetGradYears?.length && m.graduation_year) {
                const offset = m.graduation_year - currentFY;
                if (targetGradYears.includes(offset)) isTarget = true;
            }

            if (!isTarget && targetGroupIds?.length && m.group_members) {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const myGroups = m.group_members.map((gm: any) => gm.group_id);
                if (myGroups.some((gid: string) => targetGroupIds!.includes(gid))) {
                    isTarget = true;
                }
            }
        }

        if (isTarget) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            familyUsers.forEach((fu: any) => fu && userIds.add(fu.user_id));
        }
    });

    return Array.from(userIds);
}

// VAPID設定を行う関数
function setupVapid() {
    const publicKey = env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    const privateKey = env.VAPID_PRIVATE_KEY;

    if (publicKey && privateKey) {
        try {
            webpush.setVapidDetails(
                'mailto:app.admin@hbrsc.org',
                publicKey,
                privateKey
            );
            return true;
        } catch (e) {
            console.error("VAPID setup failed:", e);
            return false;
        }
    }
    return false;
}

export async function sendNotificationToTeam(teamId: string, payload: PushPayload) {
    // 全員の購読情報を取得する必要があるため、Admin権限を使用する
    const supabase = createAdminClient();

    // 1. 対象となるユーザーIDを特定する（Web-Push / APNs 共通）
    const targetUserIds = await resolveTargetUserIds(
        supabase, teamId, payload.targetGradYears, payload.targetGroupIds
    );

    if (targetUserIds.length === 0) return;

    // 2. APNs (iOS ネイティブ) へ送信（未設定時は内部で no-op、VAPID とは独立）
    await sendApnsToUsers(supabase, targetUserIds, {
        title: payload.title,
        body: payload.body,
        url: payload.url,
    });

    // 3. Web-Push: VAPID 設定が無ければここで終了（APNs は上で送信済み）
    if (!setupVapid()) {
        console.warn("VAPID keys are missing. Web push skipped.");
        return;
    }

    // 4. Web-Push の購読情報を取得
    const { data: subs } = await supabase
        .from("push_subscriptions")
        .select("*")
        .in("user_id", targetUserIds);

    if (!subs || subs.length === 0) return;

    // 5. 全購読先に Web-Push 送信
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
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } catch (error: any) {
            // ★追加: エラーログを出力して原因を特定する
            console.error(`Push Error for user ${sub.user_id}:`, error.statusCode, error.body || error.message);

            if (error.statusCode === 410 || error.statusCode === 404) {
                // 期限切れ、または無効な購読情報を削除
                await supabase.from("push_subscriptions").delete().eq("id", sub.id);
            }
        }
    });

    await Promise.allSettled(notifications);
}