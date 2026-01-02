"use client";

import { useState } from "react";
import { claimMemberAction } from "@/actions/family-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { UserPlus, Loader2, KeyRound } from "lucide-react";
import { FormError } from "@/components/ui/form-error";
import { cn } from "@/lib/utils";

export function ClaimMemberDialog({ children }: { children?: React.ReactNode }) {
    const [open, setOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errors, setErrors] = useState<Record<string, string[]>>({});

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
                setOpen(false);
            }
        } catch (e) {
            toast.error("予期せぬエラーが発生しました");
        } finally {
            setIsSubmitting(false);
        }
    };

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
                        チームから配布された「6桁の連携コード」を入力してください。
                    </DialogDescription>
                </DialogHeader>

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
                            required
                        />
                        <FormError messages={errors.code} />
                        <p className="text-xs text-slate-400 text-center">
                            ※大文字・小文字は区別されません
                        </p>
                    </div>

                    <DialogFooter>
                        <Button type="submit" disabled={isSubmitting} className="w-full rounded-xl bg-primary hover:bg-primary/90 font-bold h-12">
                            {isSubmitting ? <Loader2 className="animate-spin mr-2 h-4 w-4" /> : null}
                            連携する
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}