"use client";

import { useState } from "react";
import { updateAttendance } from "@/actions/family-actions";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Input } from "@/components/ui/input";
import { CheckCircle2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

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
        if (!value || value === status) return;

        const prevStatus = status;
        setStatus(value);
        setIsPending(true);
        try {
            await updateAttendance(eventId, memberId, value, note);
            toast.success(value === "present" ? "出席で登録しました" : "欠席で登録しました");
        } catch (error) {
            setStatus(prevStatus);
            toast.error("更新に失敗しました");
        } finally {
            setIsPending(false);
        }
    }

    async function handleNoteBlur() {
        if (note === initialNote) return;
        try {
            await updateAttendance(eventId, memberId, status, note);
            toast.success("備考を保存しました");
        } catch (error) {
            toast.error("保存に失敗しました");
        }
    }

    return (
        <div className="w-full space-y-3 bg-white p-1 rounded-xl">
            <ToggleGroup
                type="single"
                value={status}
                onValueChange={handleValueChange}
                disabled={isPending}
                className="w-full grid grid-cols-2 gap-3"
            >
                <ToggleGroupItem
                    value="present"
                    className={cn(
                        "h-12 justify-center gap-2 border-2 transition-all rounded-xl bg-white",
                        "data-[state=on]:bg-green-600 data-[state=on]:text-white data-[state=on]:border-green-600 data-[state=on]:shadow-md",
                        "hover:bg-green-50 hover:text-green-700 border-slate-100"
                    )}
                >
                    <CheckCircle2 className="h-5 w-5" />
                    <span className="font-bold text-base">出席</span>
                </ToggleGroupItem>

                <ToggleGroupItem
                    value="absent"
                    className={cn(
                        "h-12 justify-center gap-2 border-2 transition-all rounded-xl bg-white",
                        "data-[state=on]:bg-red-500 data-[state=on]:text-white data-[state=on]:border-red-500 data-[state=on]:shadow-md",
                        "hover:bg-red-50 hover:text-red-700 border-slate-100"
                    )}
                >
                    <XCircle className="h-5 w-5" />
                    <span className="font-bold text-base">欠席</span>
                </ToggleGroupItem>
            </ToggleGroup>

            <Input
                placeholder="備考 (遅刻・理由など)"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                onBlur={handleNoteBlur}
                className="text-sm bg-slate-50 border-slate-200 rounded-xl h-10"
            />
        </div>
    );
}