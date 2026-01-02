"use client";

import { useState } from "react";
import { claimMemberAction } from "@/actions/family-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { UserPlus, Loader2 } from "lucide-react";
import { FormError } from "@/components/ui/form-error"; // 追加
import { cn } from "@/lib/utils";

export function ClaimMemberDialog({ children }: { children?: React.ReactNode }) {
    const [open, setOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errors, setErrors] = useState<Record<string, string[]>>({});

    async function handleSubmit(formData: FormData) {
        setIsSubmitting(true);
        setErrors({});

        const res = await claimMemberAction(formData);

        if (res.error || res.fieldErrors) {
            if (res.fieldErrors) setErrors(res.fieldErrors);
            if (res.error) toast.error(res.error);
            setIsSubmitting(false);
        } else {
            toast.success("連携に成功しました！");
            setOpen(false);
            setIsSubmitting(false);
        }
    }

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
                        チームから配布された「6桁のコード」を入力してください。
                    </DialogDescription>
                </DialogHeader>

                <form action={handleSubmit} className="grid gap-6 py-4">

                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="code" className="text-right font-bold text-slate-700">
                            コード
                        </Label>
                        <div className="col-span-3">
                            <Input
                                id="code"
                                name="code"
                                placeholder="A1B2C3"
                                className={cn("font-mono uppercase text-lg tracking-widest rounded-xl h-12 text-center", errors.code && "border-red-300")}
                                maxLength={6}
                                required
                            />
                            <FormError messages={errors.code} />
                        </div>
                    </div>

                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="birthMonth" className="text-right font-bold text-slate-700">
                            誕生月
                        </Label>
                        <div className="col-span-3">
                            <Select name="birthMonth" required>
                                <SelectTrigger className={cn("rounded-xl h-12", errors.birthMonth && "border-red-300")}>
                                    <SelectValue placeholder="月を選択" />
                                </SelectTrigger>
                                <SelectContent>
                                    {Array.from({ length: 12 }, (_, i) => i + 1).map((month) => (
                                        <SelectItem key={month} value={month.toString()}>
                                            {month}月
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <FormError messages={errors.birthMonth} />
                        </div>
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