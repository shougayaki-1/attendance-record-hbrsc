import { headers } from "next/headers";
import { env } from "@/env";

type LogPayload = {
  action: string;
  userId?: string;
  teamId?: string;
  // any を避けるため unknown に変更 (JSON化可能なオブジェクトを想定)
  details?: Record<string, unknown>;
  status?: "success" | "failure" | "warning";
  error?: string;
};

export async function logActivity(payload: LogPayload) {
  // 環境変数 (Cloudflare WorkerのURLと認証キー)
  const WORKER_URL = env.CLOUDFLARE_LOGGER_URL;
  const AUTH_KEY = env.CLOUDFLARE_LOGGER_KEY;

  // 設定がない場合（ローカル開発環境など）はコンソールに出力して終了
  if (!WORKER_URL || !AUTH_KEY) {
    if (process.env.NODE_ENV === "development") {
      // eslint-disable-next-line no-console
      console.log("[Audit Log Skipped]", payload);
    }
    return;
  }

  try {
    const headersList = await headers();
    const ip = headersList.get("x-forwarded-for") || "unknown";
    const userAgent = headersList.get("user-agent") || "unknown";

    // Cloudflare Workerへ非同期送信 (fire-and-forget)
    // ユーザーへのレスポンスをブロックしないよう、awaitせずに実行し、catchのみしておく
    fetch(WORKER_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Auth-Key": AUTH_KEY,
      },
      body: JSON.stringify({
        ...payload,
        ip,
        environment: process.env.NODE_ENV,
        details: {
          ...payload.details,
          userAgent: userAgent,
        }
      }),
    }).catch(err => console.error("Logger Fetch Error:", err));

  } catch (e) {
    // ロガー自体のエラーでアプリを止めない
    console.error("Logger Internal Error:", e);
  }
}