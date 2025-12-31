import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

export async function GET(request: Request) {
    const { searchParams, origin } = new URL(request.url);
    const code = searchParams.get("code");
    // リダイレクト先 (デフォルトは /)
    const next = searchParams.get("next") ?? "/";

    if (code) {
        const supabase = await createClient();
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (!error) {
            // ログイン成功したら指定されたページへリダイレクト
            return NextResponse.redirect(`${origin}${next}`);
        }
    }

    // エラー時
    return NextResponse.redirect(`${origin}/login?error=auth_code_error`);
}