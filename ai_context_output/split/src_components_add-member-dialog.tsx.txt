"use client";

import { useState } from "react";
import { addMember } from "@/actions/member-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DEFAULT_GRADE_CONFIG } from "@/lib/grade-logic";
import { UserPlus, Loader2, Shield } from "lucide-react";
import { toast } from "sonner";
import { FormError } from "@/components/ui/form-error";
import { cn } from "@/lib/utils";

export function AddMemberDialog({ teamId, category }: { teamId: string; category: "school" | "general" }) {
    const [open, setOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errors, setErrors] = useState<Record<string, string[]>>({});

    async function handleSubmit(formData: FormData) {
        setIsSubmitting(true);
        setErrors({});

        const res = await addMember(formData);

        if (res.error || res.fieldErrors) {
            if (res.fieldErrors) setErrors(res.fieldErrors);
            if (res.error) toast.error(res.error);
            setIsSubmitting(false);
        } else {
            toast.success("メンバーを登録しました");
            setOpen(false);
            setIsSubmitting(false);
        }
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button size="sm" className="rounded-xl font-bold bg-primary hover:bg-primary/90 shadow-soft">
                    <UserPlus className="mr-2 h-4 w-4" /> メンバー追加
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader className="text-left">
                    <DialogTitle className="text-xl text-primary flex items-center gap-2">
                        <div className="p-2 bg-primary/10 rounded-lg"><UserPlus className="h-5 w-5" /></div>
                        メンバー登録
                    </DialogTitle>
                    <DialogDescription>
                        名前と情報を入力してください。登録後に連携コードが発行されます。
                    </DialogDescription>
                </DialogHeader>

                <form action={handleSubmit} className="space-y-4 py-2 text-left">
                    <input type="hidden" name="teamId" value={teamId} />

                    <div className="space-y-2">
                        <Label htmlFor="name">名前</Label>
                        <Input
                            id="name"
                            name="name"
                            placeholder="山田 太郎"
                            required
                            className={cn("rounded-xl h-11", errors.name && "border-red-300")}
                        />
                        <FormError messages={errors.name} />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        {category === "school" && (
                            <div className="space-y-2">
                                <Label>学年 (今年度)</Label>
                                <Select name="gradeOffset" defaultValue="0">
                                    <SelectTrigger className="rounded-xl h-11"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        {DEFAULT_GRADE_CONFIG.map((opt) => (
                                            <SelectItem key={opt.offset} value={opt.offset.toString()}>
                                                {opt.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        )}

                        <div className="space-y-2">
                            <Label>誕生月</Label>
                            <Select name="birthMonth" required defaultValue="4">
                                <SelectTrigger className="rounded-xl h-11"><SelectValue /></SelectTrigger>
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

                    {/* ★追加: 権限選択 */}
                    <div className="space-y-2 pt-2 border-t">
                        <Label className="flex items-center gap-1"><Shield className="h-3 w-3" /> 予定される権限</Label>
                        <Select name="role" defaultValue="general">
                            <SelectTrigger className="rounded-xl h-11"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="general">選手/一般 (デフォルト)</SelectItem>
                                <SelectItem value="coach">コーチ (Coach)</SelectItem>
                                <SelectItem value="manager">運営 (Manager)</SelectItem>
                                <SelectItem value="admin">管理者 (Admin)</SelectItem>
                            </SelectContent>
                        </Select>
                        <p className="text-[10px] text-slate-400">
                            コーチ等を選択すると、このメンバーと連携したアカウントに自動的に権限が付与されます。
                        </p>
                    </div>

                    <DialogFooter className="pt-4">
                        <Button type="submit" disabled={isSubmitting} className="w-full rounded-xl bg-primary font-bold h-12 shadow-md">
                            {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                            登録を完了する
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}