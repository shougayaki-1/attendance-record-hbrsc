"use client";

import { useState } from "react";
import { createEvent } from "../actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Calendar } from "@/components/ui/calendar";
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
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { GRADE_OPTIONS } from "@/lib/grade-logic";
import { format } from "date-fns";
import { ja } from "date-fns/locale"; // 日本語ロケール

export function CreateEventDialog({
    teamId,
    category
}: {
    teamId: string;
    category: "school" | "general";
}) {
    const [open, setOpen] = useState(false);
    const [date, setDate] = useState<Date | undefined>(new Date());
    // 時間は別途管理 (例: "10:00")
    const [time, setTime] = useState("09:00");

    async function handleSubmit(formData: FormData) {
        // 日付と時間を結合してISO文字列にする
        if (date) {
            const dateTime = new Date(date);
            const [hours, minutes] = time.split(":").map(Number);
            dateTime.setHours(hours, minutes);
            formData.set("startAt", dateTime.toISOString());
        }

        await createEvent(formData);
        setOpen(false);
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button>イベントを作成</Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>イベント作成</DialogTitle>
                    <DialogDescription>
                        練習や試合の予定を登録します。
                    </DialogDescription>
                </DialogHeader>

                <form action={handleSubmit} className="grid gap-4 py-4">
                    <input type="hidden" name="teamId" value={teamId} />

                    {/* タイトル */}
                    <div className="grid gap-2">
                        <Label htmlFor="title">タイトル</Label>
                        <Input id="title" name="title" placeholder="週末合同練習" required />
                    </div>

                    {/* 日時選択 (カレンダー + 時間入力) */}
                    <div className="grid grid-cols-2 gap-4">
                        <div className="grid gap-2">
                            <Label>日付</Label>
                            <Popover>
                                <PopoverTrigger asChild>
                                    <Button variant="outline" className="justify-start text-left font-normal">
                                        {date ? format(date, "yyyy/MM/dd", { locale: ja }) : "日付を選択"}
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-0">
                                    <Calendar
                                        mode="single"
                                        selected={date}
                                        onSelect={setDate}
                                        initialFocus
                                    />
                                </PopoverContent>
                            </Popover>
                        </div>
                        <div className="grid gap-2">
                            <Label>開始時間</Label>
                            <Input
                                type="time"
                                value={time}
                                onChange={(e) => setTime(e.target.value)}
                                required
                            />
                        </div>
                    </div>

                    {/* 場所 */}
                    <div className="grid gap-2">
                        <Label htmlFor="location">場所</Label>
                        <Input id="location" name="location" placeholder="市民グラウンド" />
                    </div>

                    {/* 対象学年 (Schoolのみ) */}
                    {category === "school" && (
                        <div className="grid gap-2">
                            <Label>対象学年 (選択しない場合は全員)</Label>
                            <div className="grid grid-cols-3 gap-2 border p-3 rounded-md">
                                {GRADE_OPTIONS.map((opt) => (
                                    <div key={opt.offset} className="flex items-center space-x-2">
                                        <Checkbox id={`g-${opt.offset}`} name="gradeOffsets" value={opt.offset.toString()} />
                                        <Label htmlFor={`g-${opt.offset}`} className="font-normal cursor-pointer">
                                            {opt.label}
                                        </Label>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* 詳細 */}
                    <div className="grid gap-2">
                        <Label htmlFor="description">詳細メモ</Label>
                        <Textarea id="description" name="description" placeholder="持ち物: お弁当" />
                    </div>

                    <DialogFooter>
                        <Button type="submit">作成する</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}