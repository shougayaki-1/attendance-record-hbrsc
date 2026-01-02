import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { Database } from "@/types/supabase";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          cookiesToSet.forEach(({ name, value, options }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // ユーザー情報の取得（セッション更新）
  const { data: { user } } = await supabase.auth.getUser();

  const url = request.nextUrl.clone();
  const path = url.pathname;

  // 公開ルート設定
  const publicRoutes = ["/login", "/auth/callback", "/reset-password", "/terms", "/privacy"];
  const isPublicRoute = publicRoutes.some(route => path.startsWith(route));

  // 除外ルート設定
  const isInviteRoute = path.startsWith("/invite/");
  const isApiRoute = path.startsWith("/api/");
  const isStaticAsset = path.match(/\.(svg|png|jpg|jpeg|gif|webp|ico)$/);

  // 未ログインユーザーのリダイレクト処理
  if (!user && !isPublicRoute && !isInviteRoute && !isApiRoute && !isStaticAsset) {
    url.pathname = "/login";
    url.searchParams.set("next", path);
    return NextResponse.redirect(url);
  }

  // ログイン済みユーザーのリダイレクト処理
  if (user && path === "/login") {
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}