import { joinFamily } from "@/actions/family-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Home, CheckCircle2, AlertCircle } from "lucide-react"; // アイコン変更
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function InvitePage({
    params,
}: {
    params: Promise<{ token: string }>;
}) {
    const { token } = await params;

    return (
        <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] p-4">
            <Card className="w-full max-w-md border-0 shadow-soft rounded-2xl overflow-hidden">
                <div className="bg-primary/5 p-6 text-center border-b border-primary/10">
                    <div className="mx-auto bg-white p-3 rounded-full w-fit mb-3 shadow-sm text-primary">
                        <Home className="h-8 w-8" />
                    </div>
                    <CardTitle className="text-xl font-poppins text-primary">Family Invitation</CardTitle>
                    <CardDescription className="mt-2 text-slate-600">
                        家族グループへの招待が届いています。<br />
                        参加すると、お子様の予定を共有できます。
                    </CardDescription>
                </div>

                <CardContent className="p-6">
                    <form action={async () => {
                        "use server";
                        const result = await joinFamily(token);
                        if (result.success) {
                            redirect("/");
                        } else {
                            // エラー表示 (簡易)
                            redirect(`/invite/family/${token}?error=${encodeURIComponent(result.message || "")}`);
                        }
                    }}>
                        <Button className="w-full h-12 rounded-xl bg-primary hover:bg-primary/90 text-white font-bold text-base shadow-md transition-transform active:scale-[0.98]">
                            <CheckCircle2 className="mr-2 h-5 w-5" />
                            参加する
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