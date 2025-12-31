"use client";

import { useState } from "react";
import { addMember } from "../actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { GRADE_OPTIONS } from "@/lib/grade-logic";

// ★修正ポイント: Propsで category を受け取れるように型定義を変更
export function AddMemberDialog({
    teamId,
    category
}: {
    teamId: string;
    category: "school" | "general";
}) {
    const [open, setOpen] = useState(false);

    async function handleSubmit(formData: FormData) {
        await addMember(formData);
        setOpen(false);
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button size="sm">＋ メンバー追加</Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>メンバー登録</DialogTitle>
                    <DialogDescription>
                        選手の名前と誕生月を入力してください。<br />
                        登録後に「連携コード」が発行されます。
                    </DialogDescription>
                </DialogHeader>

                <form action={handleSubmit} className="grid gap-4 py-4">
                    <input type="hidden" name="teamId" value={teamId} />

                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="name" className="text-right">
                            名前
                        </Label>
                        <Input
                            id="name"
                            name="name"
                            placeholder="山田 太郎"
                            className="col-span-3"
                            required
                        />
                    </div>

                    {/* ★修正ポイント: カテゴリが school の場合のみ学年選択を表示 */}
                    {category === "school" && (
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="gradeOffset" className="text-right">
                                学年
                            </Label>
                            <Select name="gradeOffset" required>
                                <SelectTrigger className="col-span-3">
                                    <SelectValue placeholder="学年を選択 (今年度)" />
                                </SelectTrigger>
                                <SelectContent>
                                    {GRADE_OPTIONS.map((opt) => (
                                        <SelectItem key={opt.offset} value={opt.offset.toString()}>
                                            {opt.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    )}

                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="birthMonth" className="text-right">
                            誕生月
                        </Label>
                        <Select name="birthMonth" required>
                            <SelectTrigger className="col-span-3">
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
                        <Button type="submit">登録する</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}