"use client";

import { useState, useEffect, Suspense } from "react";
import { claimMemberAction } from "@/actions/family-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { UserPlus, Loader2, KeyRound, Calendar } from "lucide-react";
import { FormError } from "@/components/ui/form-error";
import { cn } from "@/lib/utils";
import { useSearchParams } from "next/navigation";

function ClaimFormContent({ onSuccess }: { onSuccess: () => void }) {
    const searchParams = useSearchParams();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errors, setErrors] = useState<Record<string, string[]>>({});

    // URLパラメータから初期値を取得 (QRコードからの遷移用)
    const defaultCode = searchParams.get("code") || "";
    const defaultMonth = searchParams.get("month") || "";

    const handleAction = async (formData: FormData) => {
        setIsSubmitting(true);
        setErrors({});

        try {
            const res = await claimMemberAction(formData);

            if (res.error || res.fieldErrors) {
                if (res.fieldErrors) setErrors(res.fieldErrors);
                if (res.error) toast.error(res.error);
            } else {
                toast.success("連携に成功しました！");
                onSuccess();
            }
        } catch (e) {
            toast.error("予期せぬエラーが発生しました");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <form action={handleAction} className="grid gap-6 py-4">
            <div className="space-y-2">
                <Label htmlFor="code" className="text-left font-bold text-slate-700 flex items-center gap-2">
                    <KeyRound className="h-4 w-4" /> 連携コード
                </Label>
                <Input
                    id="code"
                    name="code"
                    placeholder="A1B2C3"
                    className={cn("font-mono uppercase text-2xl tracking-widest rounded-xl h-14 text-center font-bold", errors.code && "border-red-300")}
                    maxLength={6}
                    defaultValue={defaultCode}
                    required
                />
                <FormError messages={errors.code} />
                <p className="text-xs text-slate-400 text-center">
                    ※大文字・小文字は区別されません
                </p>
            </div>

            <div className="space-y-2">
                <Label htmlFor="birthMonth" className="text-left font-bold text-slate-700 flex items-center gap-2">
                    <Calendar className="h-4 w-4" /> お子様の誕生月
                </Label>
                <Select name="birthMonth" defaultValue={defaultMonth}>
                    <SelectTrigger className={cn("rounded-xl h-12", errors.birthMonth && "border-red-300")}>
                        <SelectValue placeholder="選択してください" />
                    </SelectTrigger>
                    <SelectContent>
                        {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                            <SelectItem key={m} value={m.toString()}>
                                {m}月生まれ
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                <FormError messages={errors.birthMonth} />
            </div>

            <DialogFooter>
                <Button type="submit" disabled={isSubmitting} className="w-full rounded-xl bg-primary hover:bg-primary/90 font-bold h-12">
                    {isSubmitting ? <Loader2 className="animate-spin mr-2 h-4 w-4" /> : null}
                    連携する
                </Button>
            </DialogFooter>
        </form>
    );
}

export function ClaimMemberDialog({ children }: { children?: React.ReactNode }) {
    const [open, setOpen] = useState(false);

    // URLパラメータがある場合、自動で開くロジックを入れることも可能だが、
    // ここではユーザーがボタンを押したときに初期値が入っている状態にする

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
                        チームから配布されたコードと誕生月を入力してください。
                    </DialogDescription>
                </DialogHeader>

                <Suspense fallback={<div className="py-10 text-center"><Loader2 className="animate-spin h-8 w-8 mx-auto text-slate-400" /></div>}>
                    <ClaimFormContent onSuccess={() => setOpen(false)} />
                </Suspense>
            </DialogContent>
        </Dialog>
    );
}