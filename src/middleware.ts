import { type NextRequest } from "next/server";
import { updateSession } from "@/utils/supabase/middleware";

export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    // 修正: 除外するパスにルート(/)自体は含めないが、
    // updateSession 内でパスに応じたリダイレクト制御を行うため、
    // ここは全リクエストをマッチさせてOK。
    // 静的ファイルだけ除外する。
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};