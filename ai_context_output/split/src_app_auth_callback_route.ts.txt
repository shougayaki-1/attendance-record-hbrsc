import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

export async function GET(request: Request) {
    const { searchParams, origin } = new URL(request.url);
    const code = searchParams.get("code");
    const next = searchParams.get("next") ?? "/";

    const error = searchParams.get("error");
    const errorDescription = searchParams.get("error_description");

    if (error) {
        return NextResponse.redirect(
            `${origin}/login?error=${encodeURIComponent(error)}&message=${encodeURIComponent(errorDescription || "認証に失敗しました")}`
        );
    }

    if (code) {
        const supabase = await createClient();
        const { error: sessionError } = await supabase.auth.exchangeCodeForSession(code);

        if (!sessionError) {
            const isRecovery = next === "/reset-password" || request.url.includes("type=recovery");
            const finalRedirectUrl = isRecovery ? `${origin}/reset-password` : `${origin}${next}`;

            // --- iOS PWA / Android TWA 対応: HTTPリダイレクト(302)を避け、JSで遷移させる ---
            // これにより、インアップブラウザのコンテキストからPWA本体へ制御を戻しやすくします
            return new Response(
                `<!DOCTYPE html>
                <html>
                    <head>
                        <title>Redirecting...</title>
                        <meta charset="utf-8" />
                        <meta name="viewport" content="width=device-width, initial-scale=1" />
                    </head>
                    <body style="background: #F8F9FA; font-family: sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0;">
                        <div style="text-align: center;">
                            <div style="border: 3px solid #f3f3f3; border-top: 3px solid #2255CC; border-radius: 50%; width: 30px; height: 30px; animation: spin 1s linear infinite; margin: 0 auto 20px;"></div>
                            <p style="color: #666; font-size: 14px;">読み込み中...</p>
                        </div>
                        <style>
                            @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
                        </style>
                        <script>
                            // 少し遅延させることでiOSのWebView処理を安定させる
                            setTimeout(function() {
                                window.location.replace("${finalRedirectUrl}");
                            }, 100);
                        </script>
                    </body>
                </html>`,
                {
                    headers: { "Content-Type": "text/html" },
                }
            );
        } else {
            console.error("Session Exchange Error:", sessionError);
            return NextResponse.redirect(
                `${origin}/login?error=session_error&message=${encodeURIComponent("セッションの確立に失敗しました。")}`
            );
        }
    }

    return NextResponse.redirect(`${origin}/login?error=auth_code_error`);
}