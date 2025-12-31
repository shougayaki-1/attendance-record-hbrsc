"use client";

import { useState } from "react";
import { createEvent } from "../actions"; // actionsのパスに注意(相対パス)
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
import { format } from "date-fns";
import { ja } from "date-fns/locale";
// ★修正: DEFAULT_GRADE_CONFIG, GradeConfig をインポート
import { DEFAULT_GRADE_CONFIG, GradeConfig } from "@/lib/grade-logic";
import { CalendarIcon, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function CreateEventDialog({
    teamId,
    category,
    gradeConfig // ★追加: チームの学年設定を受け取る
}: {
    teamId: string;
    category: "school" | "general";
    gradeConfig?: GradeConfig[]; // ★追加
}) {
    const [open, setOpen] = useState(false);
    const [date, setDate] = useState<Date | undefined>(new Date());
    const [time, setTime] = useState("09:00");
    const [endTime, setEndTime] = useState(""); // 終了時間
    const [isSubmitting, setIsSubmitting] = useState(false);

    // ★追加: 学年オプションの決定
    const gradeOptions = gradeConfig || DEFAULT_GRADE_CONFIG;

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setIsSubmitting(true);

        try {
            const formData = new FormData(e.currentTarget);

            // 日時の結合
            if (date) {
                const startDateTime = new Date(date);
                const [sh, sm] = time.split(":").map(Number);
                startDateTime.setHours(sh, sm);
                formData.set("startAt", startDateTime.toISOString());

                if (endTime) {
                    const endDateTime = new Date(date);
                    const [eh, em] = endTime.split(":").map(Number);
                    endDateTime.setHours(eh, em);
                    formData.set("endAt", endDateTime.toISOString());
                }
            }

            // チェックボックスの処理
            const formEl = e.currentTarget;
            const grades = formEl.querySelectorAll('input[name="gradeOffsets"]:checked');
            grades.forEach((g: any) => formData.append("gradeOffsets", g.value));

            await createEvent(formData);
            setOpen(false);
        } catch (error) {
            alert("エラーが発生しました");
        } finally {
            setIsSubmitting(false);
        }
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

                <form onSubmit={handleSubmit} className="grid gap-4 py-4">
                    <input type="hidden" name="teamId" value={teamId} />

                    <div className="grid gap-2">
                        <Label htmlFor="title">タイトル</Label>
                        <Input id="title" name="title" placeholder="例: 週末合同練習" required />
                    </div>

                    {/* 属性 (簡易入力) */}
                    <div className="grid gap-2">
                        <Label htmlFor="eventType">属性</Label>
                        <Input id="eventType" name="eventType" placeholder="練習" defaultValue="練習" />
                    </div>

                    <div className="grid gap-2">
                        <Label>日時</Label>
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button variant="outline" className={cn("justify-start text-left font-normal", !date && "text-muted-foreground")}>
                                    <CalendarIcon className="mr-2 h-4 w-4" />
                                    {date ? format(date, "yyyy/MM/dd (E)", { locale: ja }) : "日付を選択"}
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0">
                                <Calendar mode="single" selected={date} onSelect={setDate} initialFocus />
                            </PopoverContent>
                        </Popover>
                    </div>

                    <div className="flex gap-4">
                        <div className="grid gap-2 flex-1">
                            <Label>開始時間</Label>
                            <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} required />
                        </div>
                        <div className="grid gap-2 flex-1">
                            <Label>終了時間 (任意)</Label>
                            <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
                        </div>
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="location">場所</Label>
                        <Input id="location" name="location" placeholder="市民グラウンド" />
                    </div>

                    {/* 学年選択 */}
                    {category === "school" && (
                        <div className="grid gap-2">
                            <Label>対象学年 (選択しない場合は全員)</Label>
                            <div className="grid grid-cols-3 gap-2 border p-3 rounded-md">
                                {/* ★修正: gradeOptionsを使用 */}
                                {gradeOptions.map((opt) => (
                                    <div key={opt.offset} className="flex items-center space-x-2">
                                        <Checkbox id={`g-${opt.offset}`} name="gradeOffsets" value={opt.offset.toString()} />
                                        <Label htmlFor={`g-${opt.offset}`} className="font-normal cursor-pointer text-sm">
                                            {opt.label}
                                        </Label>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    <div className="grid gap-2">
                        <Label htmlFor="description">詳細メモ</Label>
                        <Textarea id="description" name="description" placeholder="持ち物: お弁当" />
                    </div>

                    <DialogFooter>
                        <Button type="submit" disabled={isSubmitting}>
                            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            作成する
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}