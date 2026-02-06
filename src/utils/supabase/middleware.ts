import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { Database } from "@/types/supabase";
import { env } from "@/env";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          cookiesToSet.forEach(({ name, value, options }) =>
            request.cookies.set({
              name,
              value,
              ...options,
            })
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

  // 公開ルート設定 (about, helpを追加)
  const publicRoutes = [
    "/",
    "/login",
    "/auth/callback",
    "/reset-password",
    "/terms",
    "/privacy",
    "/about", // 追加
    "/help",  // 追加
    "/sitemap.xml",
    "/robots.txt"
  ];

  const isPublicRoute = publicRoutes.some(route => path === route || path.startsWith("/terms") || path.startsWith("/privacy") || path.startsWith("/help"));

  // 除外ルート設定
  const isInviteRoute = path.startsWith("/invite/");
  const isPublicPageRoute = path.startsWith("/public/");
  const isApiRoute = path.startsWith("/api/");
  const isStaticAsset = path.match(/\.(svg|png|jpg|jpeg|gif|webp|ico)$/);

  // 未ログインユーザーのリダイレクト処理
  if (!user && !isPublicRoute && !isInviteRoute && !isPublicPageRoute && !isApiRoute && !isStaticAsset) {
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