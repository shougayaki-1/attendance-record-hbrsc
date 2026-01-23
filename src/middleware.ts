import { type NextRequest, NextResponse } from "next/server";
import { updateSession } from "@/utils/supabase/middleware";

// 簡易的なインメモリ保存用マップ (IP: [timestamp, count])
const rateLimitMap = new Map<string, { count: number; lastReset: number }>();

// 設定
const WINDOW_SIZE = 60 * 1000; // 1分間
const MAX_REQUESTS_AUTH = 100; // 認証系 (テスト用に緩和中)
const MAX_REQUESTS_DEFAULT = 100; // その他

// 制限対象外
const WHITELIST_PATHS = [
  "/events",       // イベント一覧・詳細
  "/public",       // 公開イベント
  "/information",  // お知らせ
  "/api/calendar", // カレンダー同期
];

function checkRateLimit(request: NextRequest): boolean {
  const ip = request.headers.get("x-forwarded-for") ?? "unknown";
  const path = request.nextUrl.pathname;

  // ホワイトリストのパスは制限なし
  if (WHITELIST_PATHS.some(p => path.startsWith(p))) {
    return true;
  }

  // 静的ファイルは制限なし
  if (path.match(/\.(svg|png|jpg|jpeg|gif|webp|ico|css|js)$/)) {
    return true;
  }

  const now = Date.now();
  const record = rateLimitMap.get(ip) ?? { count: 0, lastReset: now };

  // ウィンドウのリセット
  if (now - record.lastReset > WINDOW_SIZE) {
    record.count = 0;
    record.lastReset = now;
  }

  // 制限値の決定
  const limit = (path.startsWith("/login") || path.startsWith("/auth") || path.startsWith("/onboarding"))
    ? MAX_REQUESTS_AUTH
    : MAX_REQUESTS_DEFAULT;

  record.count += 1;
  rateLimitMap.set(ip, record);

  return record.count <= limit;
}

export async function middleware(request: NextRequest) {
  // レートリミットチェック
  if (!checkRateLimit(request)) {
    // ユーザーフレンドリーなHTMLレスポンスを返す
    return new NextResponse(
      `<!DOCTYPE html>
      <html lang="ja">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <title>アクセス制限中 | Attendance</title>
          <style>
            body {
              font-family: sans-serif;
              background-color: #F8F9FA;
              color: #334155;
              display: flex;
              align-items: center;
              justify-content: center;
              height: 100vh;
              margin: 0;
              padding: 20px;
            }
            .container {
              background: white;
              padding: 40px;
              border-radius: 24px;
              box-shadow: 0 4px 20px rgba(0, 0, 0, 0.05);
              text-align: center;
              max-width: 400px;
              width: 100%;
              border: 1px solid #e2e8f0;
            }
            .icon {
              background-color: #FEF2F2;
              color: #EF4444;
              width: 64px;
              height: 64px;
              border-radius: 50%;
              display: flex;
              align-items: center;
              justify-content: center;
              margin: 0 auto 20px auto;
            }
            h1 {
              font-size: 20px;
              margin: 0 0 12px 0;
              font-weight: 800;
              color: #1e293b;
            }
            p {
              font-size: 14px;
              line-height: 1.6;
              color: #64748b;
              margin-bottom: 24px;
            }
            button {
              background-color: #2255CC;
              color: white;
              border: none;
              padding: 12px 24px;
              border-radius: 12px;
              font-weight: bold;
              cursor: pointer;
              font-size: 14px;
              width: 100%;
              transition: opacity 0.2s;
            }
            button:hover {
              opacity: 0.9;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="icon">
              <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>
            </div>
            <h1>アクセスが制限されています</h1>
            <p>
              短時間に多数のアクセスがあったため、一時的に利用を制限しています。<br />
              恐れ入りますが、1分ほど時間をおいてから再読み込みしてください。
            </p>
            <button onclick="window.location.reload()">再読み込み</button>
          </div>
        </body>
      </html>`,
      {
        status: 429,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Retry-After": "60",
        },
      }
    );
  }

  return await updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|custom-sw.js).*)",
  ],
};