import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { joinFamily } from "@/actions/family-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Home, CheckCircle2, AlertCircle } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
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

    const { data } = await supabaseAdmin
        .from("family_invitations")
        .select("families(name)")
        .eq("token", token)
        .single();

    const familyName = (data?.families as any)?.name || "家族グループ";

    return {
        title: `${familyName} への招待 | Attendance`,
        description: "家族グループに参加して、子供の予定を共有しましょう。",
    };
}

export default async function InvitePage({ params }: Props) {
    const { token } = await params;
    const supabaseAdmin = createAdminClient();

    // 招待情報と家族情報、オーナーIDを取得
    const { data: invite } = await supabaseAdmin
        .from("family_invitations")
        .select("*, families(name, owner_id)")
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

    const family = invite.families as any;

    // オーナーのプロフィール情報を取得
    let ownerProfile = null;
    if (family.owner_id) {
        const { data } = await supabaseAdmin
            .from("profiles")
            .select("name, avatar_url")
            .eq("id", family.owner_id)
            .single();
        ownerProfile = data;
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] p-4">
            <Card className="w-full max-w-md border-0 shadow-soft rounded-[2rem] overflow-hidden">
                <div className="bg-blue-50/50 p-8 text-center border-b border-blue-100">
                    <div className="mx-auto bg-white p-4 rounded-full w-fit mb-4 shadow-sm text-blue-600">
                        <Home className="h-10 w-10" />
                    </div>
                    <div className="text-xs font-bold text-blue-600 tracking-widest uppercase mb-2">FAMILY INVITE</div>
                    <CardTitle className="text-2xl font-extrabold text-slate-800">{family.name}</CardTitle>
                    <CardDescription className="mt-2 text-slate-600">家族グループへの招待が届いています。</CardDescription>
                </div>

                <CardContent className="p-8 space-y-8">
                    {ownerProfile && (
                        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 flex items-center gap-4">
                            <Avatar className="h-12 w-12 border-2 border-white shadow-sm">
                                <AvatarImage src={ownerProfile.avatar_url || ""} />
                                <AvatarFallback className="bg-slate-200 text-slate-500 font-bold">
                                    {ownerProfile.name?.[0]}
                                </AvatarFallback>
                            </Avatar>
                            <div>
                                <div className="text-xs text-slate-400 font-bold mb-0.5">INVITED BY</div>
                                <div className="text-sm font-bold text-slate-800">{ownerProfile.name}</div>
                            </div>
                        </div>
                    )}

                    <div className="text-center text-sm text-slate-600 leading-relaxed">
                        <p>参加すると、この家族グループ内の子供の予定や出欠状況を共有・管理できるようになります。</p>
                    </div>

                    <form action={async () => {
                        "use server";
                        const result = await joinFamily(token);
                        if (result.success) redirect("/");
                        else redirect(`/invite/family/${token}?error=${encodeURIComponent(result.message || "")}`);
                    }}>
                        <Button className="w-full h-14 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-lg shadow-lg transition-transform active:scale-[0.98]">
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