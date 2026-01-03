import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

export async function GET(request: Request) {
    const { searchParams, origin } = new URL(request.url);
    const code = searchParams.get("code");
    const next = searchParams.get("next") ?? "/";

    // Supabaseから返されるエラーパラメータを取得
    const error = searchParams.get("error");
    const errorDescription = searchParams.get("error_description");

    if (error) {
        // エラーがある場合はログイン画面へリダイレクトし、詳細を表示
        return NextResponse.redirect(
            `${origin}/login?error=${encodeURIComponent(error)}&message=${encodeURIComponent(errorDescription || "認証に失敗しました")}`
        );
    }

    if (code) {
        const supabase = await createClient();
        const { error: sessionError } = await supabase.auth.exchangeCodeForSession(code);

        if (!sessionError) {
            // パスワードリセット（type=recovery）の場合は、リセットページへ強制
            if (next === "/reset-password" || request.url.includes("type=recovery")) {
                return NextResponse.redirect(`${origin}/reset-password`);
            }
            return NextResponse.redirect(`${origin}${next}`);
        } else {
            console.error("Session Exchange Error:", sessionError);
            return NextResponse.redirect(
                `${origin}/login?error=session_error&message=${encodeURIComponent("セッションの確立に失敗しました。もう一度お試しください。")}`
            );
        }
    }

    // コードもエラーもない場合
    return NextResponse.redirect(`${origin}/login?error=auth_code_error&message=${encodeURIComponent("認証コードが見つかりませんでした。リンクが無効か期限切れの可能性があります。")}`);
}