import { createClient } from "@/utils/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { acceptMemberInvite } from "@/actions/member-invite-actions";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from "@/components/ui/card";
import { UserPlus, CheckCircle2, AlertCircle } from "lucide-react";
import Link from "next/link";
import { Metadata } from "next";
import { Database } from "@/types/supabase";

type Props = {
    params: Promise<{ token: string }>;
};

// Adminクライアント作成ヘルパー
function createAdminClient() {
    return createSupabaseClient<Database>(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
        { auth: { persistSession: false } }
    );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { token } = await params;
    const supabaseAdmin = createAdminClient();

    const { data: invite } = await supabaseAdmin
        .from("member_invitations")
        .select("teams(name)")
        .eq("token", token)
        .single();

    const teamName = (invite?.teams as any)?.name || "チーム";

    return {
        title: `${teamName} からの招待 | Attendance`,
        description: `${teamName} のメンバーとして招待されています。リンクを開いて参加してください。`,
    };
}

export default async function MemberInvitePage({ params }: Props) {
    const { token } = await params;
    const supabase = await createClient(); // 認証状態の確認用
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
        redirect(`/login?next=/invite/member/${token}`);
    }

    const supabaseAdmin = createAdminClient(); // データ取得用

    // ★修正: Adminクライアントで招待情報を取得 (RLS回避)
    const { data: invite } = await supabaseAdmin
        .from("member_invitations")
        .select("*, teams(name)")
        .eq("token", token)
        .gt("expires_at", new Date().toISOString())
        .is("used_at", null)
        .single();

    if (!invite) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] p-4">
                <Card className="w-full max-w-md text-center p-8 border-0 shadow-soft rounded-[2rem]">
                    <div className="mx-auto bg-red-50 p-4 rounded-full w-fit mb-4 text-red-500"><AlertCircle className="h-10 w-10" /></div>
                    <h2 className="text-xl font-bold text-slate-800 mb-2">リンクが無効です</h2>
                    <p className="text-slate-500 mb-8">期限切れか、既に使用されています。</p>
                    <Button asChild variant="outline" className="rounded-xl font-bold h-12 w-full"><Link href="/">トップへ戻る</Link></Button>
                </Card>
            </div>
        );
    }

    // 対象メンバー名の取得もAdminクライアントで
    const { data: targets } = await supabaseAdmin
        .from("members")
        .select("name")
        .in("id", invite.target_member_ids);

    const memberNames = targets?.map(m => m.name).join("、") || "スタッフとしての参加";

    const roleLabel = (invite.role || 'general').toUpperCase();

    return (
        <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] p-4">
            <Card className="w-full max-w-md border-0 shadow-soft rounded-[2rem] overflow-hidden">
                <div className="bg-primary/5 p-8 text-center border-b border-primary/10">
                    <div className="mx-auto bg-white p-4 rounded-full w-fit mb-4 shadow-sm text-primary"><UserPlus className="h-10 w-10" /></div>
                    <div className="text-xs font-bold text-primary tracking-widest uppercase mb-2">INVITATION</div>
                    <CardTitle className="text-2xl font-extrabold text-slate-800">{(invite.teams as any).name}</CardTitle>
                    <CardDescription className="mt-2 text-slate-600">チームへの招待が届いています。</CardDescription>
                </div>

                <CardContent className="space-y-6 p-8">
                    <div className="bg-slate-50 p-5 rounded-2xl border border-slate-100 text-center space-y-1">
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">対象メンバー / 権限</p>
                        <p className="text-lg font-bold text-slate-800">{memberNames}</p>
                        {invite.role && invite.role !== 'general' && (
                            <p className="text-xs text-primary font-bold bg-primary/10 py-1 px-2 rounded-lg inline-block mt-1">
                                {roleLabel}
                            </p>
                        )}
                    </div>

                    <form action={async () => {
                        "use server";
                        const res = await acceptMemberInvite(token);
                        if (res.success) redirect("/");
                        else redirect(`/invite/member/${token}?error=${encodeURIComponent(res.message || "エラー")}`);
                    }}>
                        <Button className="w-full h-14 rounded-2xl bg-primary hover:bg-primary/90 text-white font-bold text-lg shadow-lg transition-transform active:scale-[0.98]">
                            <CheckCircle2 className="mr-2 h-6 w-6" /> 参加する
                        </Button>
                    </form>
                </CardContent>

                <CardFooter className="justify-center pb-8 pt-0">
                    <Button variant="link" size="sm" asChild className="text-slate-400 hover:text-slate-600"><Link href="/">キャンセルして戻る</Link></Button>
                </CardFooter>
            </Card>
        </div>
    );
}