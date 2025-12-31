import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

export async function GET(request: Request) {
    const { searchParams, origin } = new URL(request.url);
    const code = searchParams.get("code");
    const next = searchParams.get("next") ?? "/";

    if (code) {
        const supabase = await createClient();
        const { error } = await supabase.auth.exchangeCodeForSession(code);

        if (!error) {
            // パスワードリセット（type=recovery）の場合は、リセットページへ強制
            if (next === "/reset-password" || request.url.includes("type=recovery")) {
                return NextResponse.redirect(`${origin}/reset-password`);
            }
            return NextResponse.redirect(`${origin}${next}`);
        }
    }

    // エラー時はログインへ。エラーメッセージを付与
    return NextResponse.redirect(`${origin}/login?error=auth_code_error`);
}