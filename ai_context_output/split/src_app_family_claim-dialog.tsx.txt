"use client";

import { useState, Suspense } from "react";
import { acceptMemberInviteByCode } from "@/actions/member-invite-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { UserPlus, Loader2, KeyRound, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSearchParams } from "next/navigation";
import { QrScannerDialog } from "@/components/qr-scanner-dialog";

function ClaimFormContent({ onSuccess }: { onSuccess: () => void }) {
    const searchParams = useSearchParams();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // URLパラメータから初期値を取得
    const defaultCode = searchParams.get("code") || "";
    // month パラメータは廃止、pin パラメータがあれば取得（QRコード移行期用）
    const defaultPin = searchParams.get("pin") || "";

    const [code, setCode] = useState(defaultCode);
    const [pin, setPin] = useState(defaultPin);

    const handleAction = async () => {
        if (!code || !pin) {
            setError("コードとPINを入力してください");
            return;
        }

        setIsSubmitting(true);
        setError(null);

        // ★追加: 処理中のToastを表示
        const toastId = toast.loading("連携処理中...", {
            description: "情報を確認しています"
        });

        try {
            // ClaimActionは廃止し、InviteActionを使用
            const res = await acceptMemberInviteByCode(code, pin);

            if (!res.success) {
                setError(res.message || "エラーが発生しました");
                // ★修正: エラーToastに更新
                toast.error(res.message, { id: toastId });
            } else {
                // ★修正: 成功Toastに更新
                toast.success("連携に成功しました！", { id: toastId });
                onSuccess();
            }
        } catch (e) {
            // ★修正: 例外エラーToastに更新
            toast.error("予期せぬエラーが発生しました", { id: toastId });
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="grid gap-6 py-4">
            <div className="space-y-2">
                <Label htmlFor="code" className="text-left font-bold text-slate-700 flex items-center gap-2">
                    <KeyRound className="h-4 w-4" /> 連携コード
                </Label>

                <div className="flex gap-2">
                    <Input
                        id="code"
                        placeholder="コード"
                        className={cn(
                            "font-mono uppercase text-xl sm:text-2xl tracking-widest rounded-xl h-14 text-center font-bold",
                            error && "border-red-300"
                        )}
                        maxLength={6}
                        value={code}
                        onChange={(e) => setCode(e.target.value.toUpperCase())}
                    />
                    <QrScannerDialog onScan={setCode} />
                </div>
                <p className="text-xs text-slate-400 text-center">
                    ※大文字・小文字は区別されません
                </p>
            </div>

            <div className="space-y-2">
                <Label htmlFor="pin" className="text-left font-bold text-slate-700 flex items-center gap-2">
                    <Lock className="h-4 w-4" /> 認証PIN
                </Label>
                <Input
                    id="pin"
                    placeholder="PIN"
                    className={cn(
                        "font-mono text-xl sm:text-2xl tracking-widest rounded-xl h-14 text-center font-bold",
                        error && "border-red-300"
                    )}
                    maxLength={4}
                    inputMode="numeric"
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/[^0-9]/g, ''))}
                />
            </div>

            {error && (
                <p className="text-sm font-bold text-red-500 text-center bg-red-50 p-2 rounded-lg">
                    {error}
                </p>
            )}

            <DialogFooter>
                <Button onClick={handleAction} disabled={isSubmitting} className="w-full rounded-xl bg-primary hover:bg-primary/90 font-bold h-12">
                    {isSubmitting ? <Loader2 className="animate-spin mr-2 h-4 w-4" /> : null}
                    連携する
                </Button>
            </DialogFooter>
        </div>
    );
}

export function ClaimMemberDialog({ children }: { children?: React.ReactNode }) {
    const [open, setOpen] = useState(false);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                {children ? children : (
                    <Button className="rounded-xl bg-primary hover:bg-primary/90 font-bold shadow-soft gap-2">
                        <UserPlus className="h-4 w-4" /> メンバー連携
                    </Button>
                )}
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>メンバー連携</DialogTitle>
                    <DialogDescription>
                        チームから配布されたコードとPINを入力してください。
                    </DialogDescription>
                </DialogHeader>

                <Suspense fallback={<div className="py-10 text-center"><Loader2 className="animate-spin h-8 w-8 mx-auto text-slate-400" /></div>}>
                    <ClaimFormContent onSuccess={() => setOpen(false)} />
                </Suspense>
            </DialogContent>
        </Dialog>
    );
}