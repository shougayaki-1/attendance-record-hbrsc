"use client";

import { useState } from "react";
// ★修正: 新しいアクションを使用
import { acceptMemberInviteByCode } from "@/actions/member-invite-actions";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

export function JoinTeamForm() {
    const router = useRouter();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async (formData: FormData) => {
        setIsSubmitting(true);
        setError(null);

        const code = formData.get("code") as string;
        if (!code) return;

        try {
            // ★修正: 新しいコード承認アクション
            const res = await acceptMemberInviteByCode(code);

            if (!res.success) {
                setError(res.message || "エラーが発生しました");
            } else {
                toast.success("連携に成功しました！");
                router.push("/");
                router.refresh();
            }
        } catch (e) {
            setError("予期せぬエラーが発生しました");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Card className="border-0 shadow-xl rounded-3xl overflow-hidden">
            <div className="bg-green-50 p-6 text-center border-b border-green-100">
                <CardTitle className="text-xl text-green-700">チームに参加・連携</CardTitle>
                <CardDescription className="mt-2 text-slate-600">
                    チーム管理者からメールで配布された<br />「6桁の連携コード」を入力してください。
                </CardDescription>
            </div>

            <form action={handleSubmit}>
                <CardContent className="p-8 space-y-6">
                    <div className="space-y-2">
                        <Label htmlFor="code" className="text-left font-bold text-slate-700 flex items-center gap-2">
                            <KeyRound className="h-4 w-4" /> 連携コード
                        </Label>
                        <Input
                            id="code"
                            name="code"
                            placeholder="A1B2C3"
                            className={cn(
                                "font-mono uppercase text-3xl tracking-widest rounded-xl h-16 text-center font-bold",
                                error && "border-red-300 bg-red-50"
                            )}
                            maxLength={6}
                            required
                            autoFocus
                        />
                        {error && (
                            <p className="text-sm font-bold text-red-500 animate-pulse text-center">
                                {error}
                            </p>
                        )}
                        <p className="text-xs text-slate-400 text-center">
                            ※大文字・小文字は区別されません
                        </p>
                    </div>
                </CardContent>

                <CardFooter className="p-6 pt-0">
                    <Button type="submit" disabled={isSubmitting} className="w-full h-14 rounded-2xl bg-green-600 hover:bg-green-700 font-bold text-lg shadow-lg">
                        {isSubmitting ? <Loader2 className="animate-spin mr-2 h-6 w-6" /> : null}
                        連携する
                    </Button>
                </CardFooter>
            </form>
        </Card>
    );
}