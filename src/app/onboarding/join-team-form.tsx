"use client";

import { useState } from "react";
import { acceptMemberInviteByCode } from "@/actions/member-invite-actions";
import { Card, CardContent, CardDescription, CardFooter, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, KeyRound, Lock, Info } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { QrScannerDialog } from "@/components/qr-scanner-dialog";

type Props = {
    initialCode?: string;
    initialPin?: string;
};

export function JoinTeamForm({ initialCode = "", initialPin = "" }: Props) {
    const router = useRouter();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [code, setCode] = useState(initialCode);
    const [pin, setPin] = useState(initialPin);

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const handleSubmit = async (_formData: FormData) => {
        setIsSubmitting(true);
        setError(null);

        const codeValue = code;
        const pinValue = pin;

        if (!codeValue || !pinValue) {
            setError("コードとPINを入力してください");
            setIsSubmitting(false);
            return;
        }

        try {
            // Claimアクションは廃止し、常にInviteアクションを使用する
            const res = await acceptMemberInviteByCode(codeValue, pinValue);

            if (!res.success) {
                setError(res.message || "エラーが発生しました");
                toast.error(res.message);
            } else {
                toast.success("連携に成功しました！");
                router.push("/");
                router.refresh();
            }
        } catch (e) { // eslint-disable-line @typescript-eslint/no-unused-vars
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
                        招待状に記載された<br />「連携コード」と「PIN」を入力してください。
                    </CardDescription>
                </div>

                <form action={handleSubmit}>
                    <CardContent className="p-8 space-y-6">
                        <div className="space-y-2">
                            <Label htmlFor="code" className="text-left font-bold text-slate-700 flex items-center gap-2">
                                <KeyRound className="h-4 w-4" /> 連携コード (6桁)
                            </Label>
                            <div className="flex gap-2">
                                <Input
                                    id="code"
                                    name="code"
                                    placeholder="コード"
                                    value={code}
                                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                                    className={cn(
                                        "font-mono uppercase text-xl sm:text-2xl tracking-widest rounded-xl h-14 text-center font-bold",
                                        error && "border-red-300 bg-red-50"
                                    )}
                                    maxLength={6}
                                    required
                                    autoFocus={!initialCode}
                                />
                                <QrScannerDialog onScan={setCode} />
                            </div>
                        </div>

                        {/* PIN入力欄に変更 */}
                        <div className="space-y-2">
                            <Label htmlFor="pin" className="text-left font-bold text-slate-700 flex items-center gap-2">
                                <Lock className="h-4 w-4" /> 認証PIN (4桁)
                            </Label>
                            <Input
                                id="pin"
                                name="pin"
                                placeholder="PIN"
                                value={pin}
                                onChange={(e) => setPin(e.target.value.replace(/[^0-9]/g, ''))}
                                className="font-mono text-xl sm:text-2xl tracking-widest rounded-xl h-14 text-center font-bold bg-white"
                                maxLength={4}
                                inputMode="numeric"
                                required
                            />
                            <p className="text-[10px] text-slate-400 text-center">
                                ※招待状に記載されている4桁の数字です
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