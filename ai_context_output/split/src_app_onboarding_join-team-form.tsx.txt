"use client";

import { useState } from "react";
import { acceptMemberInviteByCode } from "@/actions/member-invite-actions";
import { claimMemberAction, type ActionResponse as ClaimActionResponse } from "@/actions/family-actions";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, KeyRound, Calendar } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

type Props = {
    initialCode?: string;
    initialMonth?: string;
};

// 招待アクションの戻り値型を定義
type InviteActionResponse = {
    success: boolean;
    message?: string;
};

export function JoinTeamForm({ initialCode = "", initialMonth = "" }: Props) {
    const router = useRouter();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [birthMonth, setBirthMonth] = useState(initialMonth);

    const handleSubmit = async (formData: FormData) => {
        setIsSubmitting(true);
        setError(null);

        const code = formData.get("code") as string;
        const month = formData.get("birthMonth") as string;

        if (!code) {
            setIsSubmitting(false);
            return;
        }

        try {
            // 変数 res に適切なユニオン型を指定
            let res: ClaimActionResponse | InviteActionResponse;

            // 分岐ロジック
            if (month) {
                // 誕生月がある -> メンバー連携 (Claim)
                res = await claimMemberAction(formData);
            } else {
                // 誕生月がない -> 招待コード承認 (Invite)
                res = await acceptMemberInviteByCode(code);
            }

            // 成功判定
            if (!res.success) {
                let msg = "エラーが発生しました";

                // 型ガード ('in' 演算子) を使ってプロパティの存在を確認
                if ('error' in res && res.error) {
                    msg = res.error; // ClaimActionResponseのエラー
                } else if ('message' in res && res.message) {
                    msg = res.message; // InviteActionResponseのエラー
                }

                setError(msg);
                toast.error(msg);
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
                    チーム管理者から配布された<br />「連携コード」を入力してください。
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
                            defaultValue={initialCode}
                            className={cn(
                                "font-mono uppercase text-3xl tracking-widest rounded-xl h-16 text-center font-bold",
                                error && "border-red-300 bg-red-50"
                            )}
                            maxLength={6}
                            required
                            autoFocus={!initialCode}
                        />
                        <p className="text-xs text-slate-400 text-center">
                            ※大文字・小文字は区別されません
                        </p>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="birthMonth" className="text-left font-bold text-slate-700 flex items-center gap-2">
                            <Calendar className="h-4 w-4" /> お子様の誕生月 (メンバー連携のみ)
                        </Label>
                        <Select name="birthMonth" value={birthMonth} onValueChange={setBirthMonth}>
                            <SelectTrigger className="rounded-xl h-12 bg-white">
                                <SelectValue placeholder="選択してください（招待の場合は不要）" />
                            </SelectTrigger>
                            <SelectContent>
                                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                                    <SelectItem key={m} value={m.toString()}>
                                        {m}月生まれ
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <p className="text-[10px] text-slate-400">
                            ※ お子様のアカウントと連携する場合は必須です。<br />
                            ※ スタッフとしての招待コードの場合は選択不要です。
                        </p>
                    </div>

                    {error && (
                        <p className="text-sm font-bold text-red-500 animate-pulse text-center bg-red-50 p-2 rounded-lg">
                            {error}
                        </p>
                    )}
                </CardContent>

                <CardFooter className="p-6 pt-0">
                    <Button type="submit" disabled={isSubmitting} className="w-full h-14 rounded-2xl bg-green-600 hover:bg-green-700 font-bold text-lg shadow-lg transition-transform active:scale-[0.98]">
                        {isSubmitting ? <Loader2 className="animate-spin mr-2 h-6 w-6" /> : null}
                        連携する
                    </Button>
                </CardFooter>
            </form>
        </Card>
    );
}