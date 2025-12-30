"use client";

import { useState } from "react";
import { updateAttendance } from "./actions";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Input } from "@/components/ui/input";
import { CheckCircle2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
    eventId: string;
    memberId: string;
    initialStatus: string;
    initialNote: string; // ★追加
};

export function AttendanceToggle({ eventId, memberId, initialStatus, initialNote }: Props) {
    const [status, setStatus] = useState(initialStatus);
    const [note, setNote] = useState(initialNote || "");
    const [isPending, setIsPending] = useState(false);

    // ステータス変更時の処理
    async function handleValueChange(value: string) {
        if (!value) return;
        setStatus(value);
        setIsPending(true);

        try {
            // noteも一緒に送る
            await updateAttendance(eventId, memberId, value, note);
        } catch (error) {
            setStatus(initialStatus);
        } finally {
            setIsPending(false);
        }
    }

    // 備考の保存処理 (フォーカスが外れた時に保存)
    async function handleNoteBlur() {
        // 変更がなければ何もしない
        if (note === initialNote) return;

        try {
            // statusも一緒に送る（現状維持）
            await updateAttendance(eventId, memberId, status, note);
        } catch (error) {
            console.error("Note save failed");
        }
    }

    return (
        <div className="space-y-2 w-full max-w-sm">
            {/* ボタンエリア */}
            <ToggleGroup
                type="single"
                value={status}
                onValueChange={handleValueChange}
                disabled={isPending}
                className="justify-start w-full"
            >
                <ToggleGroupItem
                    value="present"
                    className={cn(
                        "flex-1 gap-2 data-[state=on]:bg-green-600 data-[state=on]:text-white transition-all",
                        "border border-slate-200 hover:bg-green-50 hover:text-green-700"
                    )}
                >
                    <CheckCircle2 className="h-4 w-4" />
                    <span className="font-bold">出席</span>
                </ToggleGroupItem>

                <ToggleGroupItem
                    value="absent"
                    className={cn(
                        "flex-1 gap-2 data-[state=on]:bg-red-600 data-[state=on]:text-white transition-all",
                        "border border-slate-200 hover:bg-red-50 hover:text-red-700"
                    )}
                >
                    <XCircle className="h-4 w-4" />
                    <span className="font-bold">欠席</span>
                </ToggleGroupItem>
            </ToggleGroup>

            {/* 備考入力エリア */}
            <Input
                placeholder="備考 (遅刻・早退・理由など)"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                onBlur={handleNoteBlur} // フォーカス外れで保存
                className="text-xs bg-slate-50 border-slate-200 h-8"
            />
        </div>
    );
}