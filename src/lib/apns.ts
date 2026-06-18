import http2 from "http2";
import jwt from "jsonwebtoken";
import { SupabaseClient } from "@supabase/supabase-js";
import { Database } from "@/types/supabase";
import { env } from "@/env";

export type ApnsPayload = {
    title: string;
    body: string;
    url: string;
    badge?: number;
};

type AdminClient = SupabaseClient<Database>;

// APNs 認証 JWT は 20〜60 分有効。50 分キャッシュして再利用する。
let cachedToken: { value: string; expiresAt: number } | null = null;

function isConfigured(): boolean {
    return Boolean(env.APNS_KEY && env.APNS_KEY_ID && env.APNS_TEAM_ID && env.APNS_BUNDLE_ID);
}

function getProviderToken(): string {
    const now = Date.now();
    if (cachedToken && cachedToken.expiresAt > now) {
        return cachedToken.value;
    }
    // \n がエスケープされた環境変数に対応
    const key = env.APNS_KEY!.replace(/\\n/g, "\n");
    const token = jwt.sign({}, key, {
        algorithm: "ES256",
        keyid: env.APNS_KEY_ID,
        issuer: env.APNS_TEAM_ID,
        expiresIn: "50m",
    });
    cachedToken = { value: token, expiresAt: now + 50 * 60 * 1000 };
    return token;
}

function apnsHost(): string {
    return env.APNS_ENV === "sandbox"
        ? "https://api.sandbox.push.apple.com"
        : "https://api.push.apple.com";
}

/**
 * 単一デバイストークンへ送信。結果のステータスコードと reason を返す。
 */
function sendToDevice(
    deviceToken: string,
    payload: ApnsPayload,
    providerToken: string
): Promise<{ status: number; reason?: string }> {
    return new Promise((resolve) => {
        const client = http2.connect(apnsHost());
        client.on("error", () => resolve({ status: 0, reason: "connection_error" }));

        const body = JSON.stringify({
            aps: {
                alert: { title: payload.title, body: payload.body },
                sound: "default",
                ...(payload.badge !== undefined ? { badge: payload.badge } : {}),
            },
            url: payload.url,
        });

        const req = client.request({
            ":method": "POST",
            ":path": `/3/device/${deviceToken}`,
            "authorization": `bearer ${providerToken}`,
            "apns-topic": env.APNS_BUNDLE_ID!,
            "apns-push-type": "alert",
            "content-type": "application/json",
        });

        let status = 0;
        let data = "";
        req.on("response", (headers) => {
            status = Number(headers[":status"]) || 0;
        });
        req.setEncoding("utf8");
        req.on("data", (chunk) => (data += chunk));
        req.on("end", () => {
            client.close();
            let reason: string | undefined;
            if (data) {
                try { reason = JSON.parse(data).reason; } catch { /* noop */ }
            }
            resolve({ status, reason });
        });
        req.on("error", () => {
            client.close();
            resolve({ status: 0, reason: "request_error" });
        });

        req.write(body);
        req.end();
    });
}

/**
 * 指定ユーザー群の全 APNs デバイスへ送信。
 * 無効トークン (410 / BadDeviceToken) は apns_tokens から削除する。
 * APNs 未設定時は何もしない（Web-Push のみで動作する）。
 */
export async function sendApnsToUsers(
    supabase: AdminClient,
    userIds: string[],
    payload: ApnsPayload
): Promise<void> {
    if (!isConfigured()) {
        console.warn("APNs keys are missing. APNs push skipped.");
        return;
    }
    if (userIds.length === 0) return;

    const { data: tokens } = await supabase
        .from("apns_tokens")
        .select("id, device_token")
        .in("user_id", userIds);

    if (!tokens || tokens.length === 0) return;

    const providerToken = getProviderToken();

    await Promise.allSettled(
        tokens.map(async (t) => {
            const { status, reason } = await sendToDevice(t.device_token, payload, providerToken);
            if (status === 410 || reason === "BadDeviceToken" || reason === "Unregistered") {
                await supabase.from("apns_tokens").delete().eq("id", t.id);
            } else if (status !== 200) {
                console.error(`APNs error for token ${t.id}: ${status} ${reason ?? ""}`);
            }
        })
    );
}
