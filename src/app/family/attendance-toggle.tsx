"use client";

import { useState, useOptimistic, startTransition } from "react";
import { updateAttendance } from "@/actions/family-actions";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Input } from "@/components/ui/input";
import { CheckCircle2, XCircle, HelpCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { ATTENDANCE_STATUS } from "@/lib/constants";

type Props = {
    eventId: string;
    memberId: string;
    initialStatus: string;
    initialNote: string;
};

export function AttendanceToggle({ eventId, memberId, initialStatus, initialNote }: Props) {
    const [note, setNote] = useState(initialNote || "");

    // Optimistic UI State
    const [optimisticStatus, setOptimisticStatus] = useOptimistic(
        initialStatus,
        (state, newStatus: string) => newStatus
    );

    async function handleValueChange(value: string) {
        if (!value || value === optimisticStatus) return;

        // 即座にUIを更新
        startTransition(() => {
            setOptimisticStatus(value);
        });

        try {
            await updateAttendance(eventId, memberId, value, note);
            // 成功時のToastは控えめにするか、削除しても良い（即時反映されているため）
        } catch (error) {
            toast.error("更新に失敗しました");
            // エラー時はRouter Refreshでサーバー状態に戻るため、ここでは特別なロールバック処理は不要
        }
    }

    async function handleNoteBlur() {
        if (note === initialNote) return;
        try {
            await updateAttendance(eventId, memberId, optimisticStatus, note);
            toast.success("備考を保存しました");
        } catch (error) {
            toast.error("保存に失敗しました");
        }
    }

    return (
        <div className="w-full space-y-3 bg-white p-1 rounded-xl">
            <ToggleGroup
                type="single"
                value={optimisticStatus}
                onValueChange={handleValueChange}
                className="w-full grid grid-cols-2 gap-3"
            >
                <ToggleGroupItem
                    value={ATTENDANCE_STATUS.PRESENT}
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
                    value={ATTENDANCE_STATUS.ABSENT}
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