import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { acceptMemberInvite } from "@/app/admin/members/invite-actions";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from "@/components/ui/card";
import { UserPlus } from "lucide-react";
import Link from "next/link";

export default async function MemberInvitePage({
    params,
}: {
    params: Promise<{ token: string }>;
}) {
    const { token } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    // 未ログインならログインページへ (リダイレクト先を修正)
    // ★修正: リダイレクト先も /invite/member/... に合わせる
    if (!user) {
        redirect(`/login?next=/invite/member/${token}`);
    }

    // 招待情報の確認
    const { data: invite } = await supabase
        .from("member_invitations")
        .select("*, teams(name)")
        .eq("token", token)
        .gt("expires_at", new Date().toISOString())
        .is("used_at", null)
        .single();

    if (!invite) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
                <Card className="w-full max-w-md text-center p-6">
                    <h2 className="text-xl font-bold text-red-600 mb-2">リンクが無効です</h2>
                    <p className="text-gray-500 mb-4">招待リンクが期限切れか、既に使用されています。</p>
                    <Button asChild><Link href="/">トップへ戻る</Link></Button>
                </Card>
            </div>
        );
    }

    // 対象メンバー名の取得
    const { data: targets } = await supabase
        .from("members")
        .select("name")
        .in("id", invite.target_member_ids);

    const memberNames = targets?.map(m => m.name).join("、") || "不明なメンバー";

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
            <Card className="w-full max-w-md">
                <CardHeader className="text-center">
                    <div className="mx-auto bg-blue-100 p-3 rounded-full w-fit mb-2">
                        <UserPlus className="h-8 w-8 text-blue-600" />
                    </div>
                    <CardTitle>選手連携の招待</CardTitle>
                    <CardDescription>
                        チーム <strong>{(invite.teams as any).name}</strong> から招待が届いています。
                    </CardDescription>
                </CardHeader>

                <CardContent className="space-y-4">
                    <div className="bg-slate-50 p-4 rounded-lg border text-center">
                        <p className="text-xs text-gray-500 mb-1">以下の選手の保護者として登録します</p>
                        <p className="text-lg font-bold text-gray-900">{memberNames}</p>
                    </div>

                    <form action={async () => {
                        "use server";
                        const res = await acceptMemberInvite(token);

                        if (res.success) redirect("/");
                        // ★修正: エラー時のリダイレクト先も合わせる
                        else redirect(`/invite/member/${token}?error=${encodeURIComponent(res.message || "エラー")}`);
                    }}>
                        <Button className="w-full bg-blue-600 hover:bg-blue-700" size="lg">
                            連携して始める
                        </Button>
                    </form>
                </CardContent>

                <CardFooter className="justify-center">
                    <Button variant="link" size="sm" asChild>
                        <Link href="/" className="text-gray-400">キャンセルして戻る</Link>
                    </Button>
                </CardFooter>
            </Card>
        </div>
    );
}