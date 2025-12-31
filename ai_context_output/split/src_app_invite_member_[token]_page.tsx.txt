import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
// ★修正: パスを変更 (admin配下から共通アクションへ)
import { acceptMemberInvite } from "@/actions/member-invite-actions";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from "@/components/ui/card";
import { UserPlus, CheckCircle2, AlertCircle } from "lucide-react";
import Link from "next/link";

export default async function MemberInvitePage({
    params,
}: {
    params: Promise<{ token: string }>;
}) {
    const { token } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    // 未ログインならログインページへ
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

    // 無効な場合
    if (!invite) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] p-4">
                <Card className="w-full max-w-md text-center p-6 border-0 shadow-soft rounded-2xl">
                    <div className="mx-auto bg-red-50 p-4 rounded-full w-fit mb-4 text-red-500">
                        <AlertCircle className="h-8 w-8" />
                    </div>
                    <h2 className="text-xl font-bold text-slate-800 mb-2">リンクが無効です</h2>
                    <p className="text-slate-500 mb-6">招待リンクが期限切れか、既に使用されています。</p>
                    <Button asChild variant="outline" className="rounded-xl"><Link href="/">トップへ戻る</Link></Button>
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
        <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] p-4">
            <Card className="w-full max-w-md border-0 shadow-soft rounded-2xl overflow-hidden">
                <div className="bg-primary/5 p-6 text-center border-b border-primary/10">
                    <div className="mx-auto bg-white p-3 rounded-full w-fit mb-3 shadow-sm text-primary">
                        <UserPlus className="h-8 w-8" />
                    </div>
                    <CardTitle className="text-xl font-poppins text-primary">Invitation</CardTitle>
                    <CardDescription className="mt-2 text-slate-600">
                        チーム <strong>{(invite.teams as any).name}</strong> から<br />選手連携の招待が届いています。
                    </CardDescription>
                </div>

                <CardContent className="space-y-6 p-6">
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 text-center">
                        <p className="text-xs text-slate-400 mb-1 font-bold uppercase tracking-wider">Target Members</p>
                        <p className="text-lg font-bold text-slate-800">{memberNames}</p>
                    </div>

                    <form action={async () => {
                        "use server";
                        const res = await acceptMemberInvite(token);
                        if (res.success) redirect("/");
                        else redirect(`/invite/member/${token}?error=${encodeURIComponent(res.message || "エラー")}`);
                    }}>
                        <Button className="w-full h-12 rounded-xl bg-primary hover:bg-primary/90 text-white font-bold text-base shadow-md transition-transform active:scale-[0.98]">
                            <CheckCircle2 className="mr-2 h-5 w-5" />
                            連携して始める
                        </Button>
                    </form>
                </CardContent>

                <CardFooter className="justify-center pb-6 bg-slate-50/50 pt-4">
                    <Button variant="link" size="sm" asChild className="text-slate-400 hover:text-slate-600">
                        <Link href="/">キャンセルして戻る</Link>
                    </Button>
                </CardFooter>
            </Card>
        </div>
    );
}