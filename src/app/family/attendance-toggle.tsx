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
    initialNote: string;
};

export function AttendanceToggle({ eventId, memberId, initialStatus, initialNote }: Props) {
    const [status, setStatus] = useState(initialStatus);
    const [note, setNote] = useState(initialNote || "");
    const [isPending, setIsPending] = useState(false);

    async function handleValueChange(value: string) {
        // valueが空文字の場合は「選択解除」されたので "undecided" に戻す
        const newStatus = value || "undecided";

        setStatus(newStatus);
        setIsPending(true);
        try {
            await updateAttendance(eventId, memberId, newStatus, note);
        } catch (error) {
            setStatus(initialStatus);
        } finally {
            setIsPending(false);
        }
    }

    async function handleNoteBlur() {
        if (note === initialNote) return;
        try {
            await updateAttendance(eventId, memberId, status, note);
        } catch (error) {
            console.error("Note save failed");
        }
    }

    return (
        <div className="w-full space-y-3">
            <ToggleGroup
                type="single"
                value={status === "undecided" ? "" : status} // undecidedなら選択なし状態にする
                onValueChange={handleValueChange}
                disabled={isPending}
                className="w-full grid grid-cols-2 gap-2"
            >
                <ToggleGroupItem
                    value="present"
                    className={cn(
                        "h-10 w-full justify-center gap-2 border transition-all",
                        "data-[state=on]:bg-green-600 data-[state=on]:text-white data-[state=on]:border-green-600",
                        "hover:bg-green-50 hover:text-green-700 hover:border-green-200 bg-white"
                    )}
                >
                    <CheckCircle2 className="h-4 w-4" />
                    <span className="font-bold">出席</span>
                </ToggleGroupItem>

                <ToggleGroupItem
                    value="absent"
                    className={cn(
                        "h-10 w-full justify-center gap-2 border transition-all",
                        "data-[state=on]:bg-red-600 data-[state=on]:text-white data-[state=on]:border-red-600",
                        "hover:bg-red-50 hover:text-red-700 hover:border-red-200 bg-white"
                    )}
                >
                    <XCircle className="h-4 w-4" />
                    <span className="font-bold">欠席</span>
                </ToggleGroupItem>
            </ToggleGroup>

            <Input
                placeholder="備考 (遅刻・早退・理由など)"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                onBlur={handleNoteBlur}
                className="text-sm bg-slate-50 border-slate-200"
            />
        </div>
    );
}