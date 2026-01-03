"use client";

import { useState } from "react";
import { acceptMemberInviteByCode } from "@/actions/member-invite-actions";
import { claimMemberAction, type ActionResponse as ClaimActionResponse } from "@/actions/family-actions";
import { Card, CardContent, CardDescription, CardFooter, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, KeyRound, Calendar, Info } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { QrScannerDialog } from "@/components/qr-scanner-dialog"; // ★追加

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
    // ★追加: コードの状態管理 (スキャナーから更新するため)
    const [code, setCode] = useState(initialCode);

    const handleSubmit = async (formData: FormData) => {
        setIsSubmitting(true);
        setError(null);

        // formDataから直接取るのではなく、stateのcodeを使う
        // (inputのname属性もあるのでformDataには入るが、state管理の方が確実)
        const codeValue = formData.get("code") as string;
        const month = formData.get("birthMonth") as string;

        if (!codeValue) {
            setIsSubmitting(false);
            return;
        }

        try {
            let res: ClaimActionResponse | InviteActionResponse;

            if (month) {
                res = await claimMemberAction(formData);
            } else {
                res = await acceptMemberInviteByCode(codeValue);
            }

            if (!res.success) {
                let msg = "エラーが発生しました";
                if ('error' in res && res.error) {
                    msg = res.error;
                } else if ('message' in res && res.message) {
                    msg = res.message;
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
        <div className="space-y-6">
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

                            {/* ★修正: 入力欄とスキャナーボタンを横並びにする */}
                            <div className="flex gap-2">
                                <Input
                                    id="code"
                                    name="code"
                                    placeholder="コードを入力"
                                    value={code} // Stateで管理
                                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                                    className={cn(
                                        "font-mono uppercase text-xl sm:text-3xl tracking-widest rounded-xl h-14 sm:h-16 text-center font-bold",
                                        "placeholder:text-slate-300 placeholder:text-base placeholder:tracking-normal placeholder:font-normal",
                                        error && "border-red-300 bg-red-50"
                                    )}
                                    maxLength={6}
                                    required
                                    autoFocus={!initialCode}
                                />
                                <QrScannerDialog onScan={setCode} />
                            </div>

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

            <div className="bg-blue-50/50 border-2 border-blue-100 rounded-3xl p-6 text-left space-y-3">
                <div className="flex items-center gap-2 text-blue-700 font-bold">
                    <Info className="h-5 w-5" />
                    <span>ご家族がすでに利用中の場合</span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                    すでに配偶者などご家族の方がアプリを利用している場合は、ここでの入力は不要です。
                </p>
                <div className="bg-white p-4 rounded-xl border border-blue-100 text-xs text-slate-500 space-y-2">
                    <p className="font-bold text-slate-700">手順:</p>
                    <ol className="list-decimal pl-4 space-y-1">
                        <li>ご家族の方にアプリを開いてもらう</li>
                        <li>メニューの<strong>「家族設定」</strong>を開く</li>
                        <li><strong>「新しいメンバーを招待」</strong>から招待リンクを送ってもらう</li>
                        <li>届いたリンクを開いて参加する</li>
                    </ol>
                </div>
            </div>
        </div>
    );
}