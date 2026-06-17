import { type NextRequest, NextResponse } from "next/server";
import { updateSession } from "@/utils/supabase/middleware";

// 簡易的なインメモリ保存用マップ (IP: [timestamp, count])
// ※注意: サーバーレス環境(Vercel等)では厳密ではありません。本番はWAF推奨。
const rateLimitMap = new Map<string, { count: number; lastReset: number }>();

// 設定
const WINDOW_SIZE = 60 * 1000; // 1分間
const MAX_REQUESTS_DEFAULT = 100;
const MAX_REQUESTS_AUTH = 10; // 認証ページは厳しく

// 制限対象外
const WHITELIST_PATHS = ["/_next", "/favicon.ico", "/api/calendar"];

function checkRateLimit(request: NextRequest): boolean {
  const ip = request.headers.get("x-forwarded-for") ?? "unknown";
  const path = request.nextUrl.pathname;

  if (WHITELIST_PATHS.some(p => path.startsWith(p))) return true;
  if (path.match(/\.(svg|png|jpg|jpeg|gif|webp|ico|css|js)$/)) return true;

  const now = Date.now();
  const record = rateLimitMap.get(ip) ?? { count: 0, lastReset: now };

  if (now - record.lastReset > WINDOW_SIZE) {
    record.count = 0;
    record.lastReset = now;
  }

  const limit = path.startsWith("/public/events/auth") 
    ? MAX_REQUESTS_AUTH 
    : MAX_REQUESTS_DEFAULT;

  record.count += 1;
  rateLimitMap.set(ip, record);

  return record.count <= limit;
}

export async function middleware(request: NextRequest) {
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