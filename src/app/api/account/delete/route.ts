import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { Database } from "@/types/supabase";
import { env } from "@/env";

// iOS ネイティブ版からのアカウント削除。
// auth.admin.deleteUser は Admin API（service role）でしか実行できないため、
// Supabase アクセストークン(Bearer)で本人を検証したうえで、Web の deleteAccount と同じガード・処理を行う。

const supabaseAdmin = createClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { autoRefreshToken: false, persistSession: false } }
);

export async function POST(request: Request) {
    const authHeader = request.headers.get("Authorization") ?? "";
    const token = authHeader.replace(/^Bearer\s+/i, "");
    if (!token) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { data: { user }, error: userErr } = await supabaseAdmin.auth.getUser(token);
    if (userErr || !user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 1. オーナーのチームがあると削除不可
    const { count: ownedTeams } = await supabaseAdmin
        .from("teams").select("*", { count: "exact", head: true }).eq("owner_id", user.id);
    if (ownedTeams && ownedTeams > 0) {
        return NextResponse.json(
            { error: `${ownedTeams} 個のチームのオーナーです。退会前にチームを削除するか権限を譲渡してください。` },
            { status: 400 }
        );
    }

    // 2. 家族グループの管理者だと削除不可
    const { count: ownedFamilies } = await supabaseAdmin
        .from("families").select("*", { count: "exact", head: true }).eq("owner_id", user.id);
    if (ownedFamilies && ownedFamilies > 0) {
        return NextResponse.json(
            { error: "家族グループの管理者です。退会前に家族設定からグループを削除してください。" },
            { status: 400 }
        );
    }

    // 3. プロフィール画像を削除
    const { data: profile } = await supabaseAdmin
        .from("profiles").select("avatar_url").eq("id", user.id).single();
    if (profile?.avatar_url) {
        try {
            const match = profile.avatar_url.match(/\/images\/(.+)$/);
            const path = match ? match[1] : null;
            if (path) await supabaseAdmin.storage.from("images").remove([path]);
        } catch (e) {
            console.error("Image delete failed during account deletion:", e);
        }
    }

    // 4. Admin API でユーザー削除
    const { error } = await supabaseAdmin.auth.admin.deleteUser(user.id);
    if (error) {
        console.error("Delete user error:", error);
        const msg = error.message.includes("violates foreign key constraint")
            ? "関連データが存在するため削除できません。管理者にお問い合わせください。"
            : "アカウント削除に失敗しました";
        return NextResponse.json({ error: msg }, { status: 500 });
    }

    return NextResponse.json({ success: true });
}
