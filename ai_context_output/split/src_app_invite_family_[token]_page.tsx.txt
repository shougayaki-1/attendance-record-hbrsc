import { createClient } from "@/utils/supabase/server";
import { joinFamily } from "@/actions/family-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Home, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Metadata } from "next";

type Props = {
    params: Promise<{ token: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { token } = await params;
    const supabase = await createClient();
    const { data } = await supabase.from("family_invitations").select("families(name)").eq("token", token).single();
    const familyName = (data?.families as any)?.name || "家族グループ";

    return {
        title: `${familyName} への招待 | Attendance`,
        description: "家族グループに参加して、子供の予定を共有しましょう。",
    };
}

export default async function InvitePage({ params }: Props) {
    const { token } = await params;

    return (
        <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] p-4">
            <Card className="w-full max-w-md border-0 shadow-soft rounded-[2rem] overflow-hidden">
                <div className="bg-blue-50/50 p-8 text-center border-b border-blue-100">
                    <div className="mx-auto bg-white p-4 rounded-full w-fit mb-4 shadow-sm text-blue-600"><Home className="h-10 w-10" /></div>
                    <div className="text-xs font-bold text-blue-600 tracking-widest uppercase mb-2">FAMILY INVITE</div>
                    <CardTitle className="text-2xl font-extrabold text-slate-800">家族グループへの招待</CardTitle>
                    <CardDescription className="mt-2 text-slate-600">参加すると、お子様の予定や出欠状況を共有できます。</CardDescription>
                </div>

                <CardContent className="p-8">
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