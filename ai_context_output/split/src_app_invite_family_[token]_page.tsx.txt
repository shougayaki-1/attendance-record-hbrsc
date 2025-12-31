import { joinFamily } from "@/app/family/settings/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { CheckCircle2, XCircle } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

// クライアントコンポーネントとして実装して、ボタンアクションで参加させる形でも良いですが、
// シンプルにフォームアクションで実装します。

export default async function InvitePage({
    params,
}: {
    params: Promise<{ token: string }>;
}) {
    const { token } = await params;

    // 自動的に参加処理を走らせるか、ボタンを押させるか。
    // 安全のため「ボタンを押して参加」にします。

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
            <Card className="w-full max-w-md text-center">
                <CardHeader>
                    <CardTitle>家族への招待</CardTitle>
                    <CardDescription>
                        家族グループへの招待が届いています。
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form action={async () => {
                        "use server";
                        const result = await joinFamily(token);
                        if (result.success) {
                            redirect("/");
                        } else {
                            // エラー表示 (簡易)
                            return redirect(`/invite/${token}?error=${encodeURIComponent(result.message || "")}`);
                        }
                    }}>
                        <Button className="w-full bg-blue-600 hover:bg-blue-700">
                            参加する
                        </Button>
                    </form>

                    <div className="mt-4">
                        <Button variant="link" asChild>
                            <Link href="/">トップへ戻る</Link>
                        </Button>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}