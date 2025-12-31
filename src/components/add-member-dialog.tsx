"use client";

import { useState } from "react";
import { addMember } from "@/actions/member-actions"; // ★新しいアクションパス
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DEFAULT_GRADE_CONFIG } from "@/lib/grade-logic";
import { UserPlus, Loader2 } from "lucide-react";

export function AddMemberDialog({ teamId, category }: { teamId: string; category: "school" | "general" }) {
    const [open, setOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    async function handleSubmit(formData: FormData) {
        setIsSubmitting(true);
        try {
            await addMember(formData);
            setOpen(false);
        } catch {
            alert("エラーが発生しました");
        } finally {
            setIsSubmitting(false);
        }
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button size="sm" className="rounded-xl font-bold bg-primary hover:bg-primary/90 shadow-soft">
                    <UserPlus className="mr-2 h-4 w-4" />
                    メンバー追加
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle className="text-xl text-primary flex items-center gap-2">
                        <div className="p-2 bg-primary/10 rounded-lg"><UserPlus className="h-5 w-5" /></div>
                        メンバー登録
                    </DialogTitle>
                    <DialogDescription>
                        選手の名前と誕生月を入力してください。<br />
                        登録後に「連携コード」が発行されます。
                    </DialogDescription>
                </DialogHeader>

                <form action={handleSubmit} className="space-y-4 py-2">
                    <input type="hidden" name="teamId" value={teamId} />

                    <div className="space-y-2">
                        <Label htmlFor="name">名前</Label>
                        <Input id="name" name="name" placeholder="山田 太郎" required className="rounded-xl h-10" />
                    </div>

                    {category === "school" && (
                        <div className="space-y-2">
                            <Label>学年 (今年度)</Label>
                            <Select name="gradeOffset" required defaultValue="0">
                                <SelectTrigger className="rounded-xl h-10"><SelectValue /></SelectTrigger>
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
                            <SelectTrigger className="rounded-xl h-10"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                {Array.from({ length: 12 }, (_, i) => i + 1).map((month) => (
                                    <SelectItem key={month} value={month.toString()}>
                                        {month}月
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <DialogFooter className="pt-2">
                        <Button type="submit" disabled={isSubmitting} className="w-full rounded-xl bg-primary font-bold h-10">
                            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            登録する
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}