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

  const { data: { user } } = await supabase.auth.getUser();

  const url = request.nextUrl.clone();
  const path = url.pathname;

  // 公開ルート設定
  // ★修正: "/" (ルート) を公開ルートに追加
  const publicRoutes = ["/", "/login", "/auth/callback", "/reset-password", "/terms", "/privacy"];
  const isPublicRoute = publicRoutes.some(route => path === route || path.startsWith("/terms") || path.startsWith("/privacy"));

  // 除外ルート設定
  const isInviteRoute = path.startsWith("/invite/");
  const isApiRoute = path.startsWith("/api/");
  const isStaticAsset = path.match(/\.(svg|png|jpg|jpeg|gif|webp|ico)$/);

  // 未ログインユーザーのリダイレクト処理
  // ★修正: ルートへのアクセスは許可する（LandingPageを表示するため）
  if (!user && !isPublicRoute && !isInviteRoute && !isApiRoute && !isStaticAsset) {
    url.pathname = "/login";
    url.searchParams.set("next", path);
    return NextResponse.redirect(url);
  }

  // ログイン済みユーザーが /login にアクセスした場合のリダイレクトは維持
  // ただし、トップページ(/) はログイン済みならダッシュボード表示(page.tsx内で分岐)なのでリダイレクト不要
  if (user && path === "/login") {
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}