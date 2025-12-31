"use client";

import { useState } from "react";
// ★修正: パスを変更
import { claimMemberAction } from "@/actions/family-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { UserPlus } from "lucide-react";

export function ClaimMemberDialog({ children }: { children?: React.ReactNode }) {
    const [open, setOpen] = useState(false);

    async function handleSubmit(formData: FormData) {
        try {
            await claimMemberAction(formData);
            setOpen(false);
            toast.success("連携に成功しました！");
        } catch (e) {
            toast.error("コードまたは誕生月が正しくありません");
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
                        <Input
                            id="code"
                            name="code"
                            placeholder="A1B2C3"
                            className="col-span-3 font-mono uppercase text-lg tracking-widest rounded-xl h-12 text-center border-slate-300"
                            maxLength={6}
                            required
                        />
                    </div>

                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="birthMonth" className="text-right font-bold text-slate-700">
                            誕生月
                        </Label>
                        <Select name="birthMonth" required>
                            <SelectTrigger className="col-span-3 rounded-xl h-12">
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
                    </div>

                    <DialogFooter>
                        <Button type="submit" className="w-full rounded-xl bg-primary hover:bg-primary/90 font-bold h-12">連携する</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}