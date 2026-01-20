import { type NextRequest, NextResponse } from "next/server";
import { updateSession } from "@/utils/supabase/middleware";

// 簡易的なインメモリ保存用マップ (IP: [timestamp, count])
const rateLimitMap = new Map<string, { count: number; lastReset: number }>();

// 設定
const WINDOW_SIZE = 60 * 1000; // 1分間
const MAX_REQUESTS_AUTH = 10; // 認証系: 1分間に10回まで (厳しめ)
const MAX_REQUESTS_DEFAULT = 100; // その他: 1分間に100回まで

// 制限対象外（保護者が集まる場所など）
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
    return new NextResponse("Too Many Requests", { status: 429 });
  }

  return await updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|custom-sw.js).*)",
  ],
};