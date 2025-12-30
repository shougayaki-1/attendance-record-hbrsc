"use client";

import { useState } from "react";
import { claimMemberAction } from "./actions";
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

export function ClaimMemberDialog() {
    const [open, setOpen] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");

    async function handleSubmit(formData: FormData) {
        setErrorMsg(""); // エラーリセット
        try {
            await claimMemberAction(formData);
            setOpen(false); // 成功したら閉じる
            alert("連携に成功しました！");
        } catch (e) {
            // Server Actionでthrowされたエラーを捕捉
            setErrorMsg("コードまたは誕生月が正しくありません。");
        }
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button>＋ メンバー連携</Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>メンバー連携</DialogTitle>
                    <DialogDescription>
                        チームから配布された「6桁のコード」を入力してください。
                    </DialogDescription>
                </DialogHeader>

                <form action={handleSubmit} className="grid gap-4 py-4">

                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="code" className="text-right">
                            コード
                        </Label>
                        <Input
                            id="code"
                            name="code"
                            placeholder="A1B2C3"
                            className="col-span-3 font-mono uppercase"
                            maxLength={6}
                            required
                        />
                    </div>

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

                    {errorMsg && (
                        <p className="text-sm text-red-500 text-center">{errorMsg}</p>
                    )}

                    <DialogFooter>
                        <Button type="submit">連携する</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}