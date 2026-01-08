"use client";

import { useState, useOptimistic, startTransition } from "react";
import { updateAttendance } from "@/actions/family-actions";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Textarea } from "@/components/ui/textarea";
import { CheckCircle2, XCircle, Clock, LogOut, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { ATTENDANCE_STATUS } from "@/lib/constants";
import { useRouter } from "next/navigation";

type Props = {
    eventId: string;
    memberId: string;
    initialStatus: string;
    initialNote: string;
    disabled?: boolean;
    disabledMessage?: string;
};

export function AttendanceToggle({ eventId, memberId, initialStatus, initialNote, disabled = false, disabledMessage }: Props) {
    const router = useRouter();
    const [note, setNote] = useState(initialNote || "");
    const [currentStatus, setCurrentStatus] = useState(initialStatus);

    const [optimisticStatus, setOptimisticStatus] = useOptimistic(
        currentStatus,
        (state, newStatus: string) => newStatus
    );

    async function handleValueChange(value: string) {
        if (disabled) return;

        const nextStatus = value || ATTENDANCE_STATUS.UNDECIDED;
        if (nextStatus === optimisticStatus) return;

        startTransition(() => {
            setOptimisticStatus(nextStatus);
        });

        try {
            await updateAttendance(eventId, memberId, nextStatus, note);
            setCurrentStatus(nextStatus);
            router.refresh();
        } catch (error: any) {
            console.error("Attendance update failed:", error);
            toast.error(error.message || "更新に失敗しました");
            router.refresh();
        }
    }

    async function handleNoteBlur() {
        if (disabled || note === initialNote) return;
        try {
            await updateAttendance(eventId, memberId, optimisticStatus, note);
            toast.success("備考を保存しました");
            router.refresh();
        } catch (error: any) {
            toast.error(error.message || "保存に失敗しました");
        }
    }

    return (
        <div className="w-full space-y-3 bg-white p-1 rounded-xl relative">
            {disabled && disabledMessage && (
                <div className="bg-slate-100 border border-slate-200 text-slate-500 text-xs p-2 rounded-lg flex items-center gap-2 mb-2">
                    <Lock className="h-3 w-3 shrink-0" />
                    <span>{disabledMessage}</span>
                </div>
            )}

            <ToggleGroup
                type="single"
                value={optimisticStatus}
                onValueChange={handleValueChange}
                disabled={disabled}
                className={cn("w-full grid grid-cols-4 gap-2", disabled && "opacity-60 grayscale")}
            >
                {/* 出席: Blue 700 (#1976D2) */}
                <ToggleGroupItem
                    value={ATTENDANCE_STATUS.PRESENT}
                    className={cn(
                        "h-12 justify-center gap-1.5 border-2 transition-all rounded-xl bg-white px-1",
                        "data-[state=on]:bg-[#1976D2] data-[state=on]:text-white data-[state=on]:border-[#1976D2] data-[state=on]:shadow-md",
                        "hover:bg-blue-50 hover:text-[#1565C0] border-slate-100"
                    )}
                >
                    <CheckCircle2 className="h-4 w-4 sm:h-5 sm:w-5" />
                    <span className="font-bold text-[10px] sm:text-sm">出席</span>
                </ToggleGroupItem>

                {/* 遅刻: Amber 700 (#FBC02D) */}
                <ToggleGroupItem
                    value={ATTENDANCE_STATUS.LATE}
                    className={cn(
                        "h-12 justify-center gap-1.5 border-2 transition-all rounded-xl bg-white px-1",
                        "data-[state=on]:bg-[#FBC02D] data-[state=on]:text-white data-[state=on]:border-[#FBC02D] data-[state=on]:shadow-md",
                        "hover:bg-amber-50 hover:text-[#F9A825] border-slate-100"
                    )}
                >
                    <Clock className="h-4 w-4 sm:h-5 sm:w-5" />
                    <span className="font-bold text-[10px] sm:text-sm">遅刻</span>
                </ToggleGroupItem>

                {/* 早退: Amber 700 (#FBC02D) */}
                <ToggleGroupItem
                    value={ATTENDANCE_STATUS.EARLY_LEAVE}
                    className={cn(
                        "h-12 justify-center gap-1.5 border-2 transition-all rounded-xl bg-white px-1",
                        "data-[state=on]:bg-[#FBC02D] data-[state=on]:text-white data-[state=on]:border-[#FBC02D] data-[state=on]:shadow-md",
                        "hover:bg-amber-50 hover:text-[#F9A825] border-slate-100"
                    )}
                >
                    <LogOut className="h-4 w-4 sm:h-5 sm:w-5" />
                    <span className="font-bold text-[10px] sm:text-sm">早退</span>
                </ToggleGroupItem>

                {/* 欠席: Red 700 (#D32F2F) */}
                <ToggleGroupItem
                    value={ATTENDANCE_STATUS.ABSENT}
                    className={cn(
                        "h-12 justify-center gap-1.5 border-2 transition-all rounded-xl bg-white px-1",
                        "data-[state=on]:bg-[#D32F2F] data-[state=on]:text-white data-[state=on]:border-[#D32F2F] data-[state=on]:shadow-md",
                        "hover:bg-red-50 hover:text-[#C62828] border-slate-100"
                    )}
                >
                    <XCircle className="h-4 w-4 sm:h-5 sm:w-5" />
                    <span className="font-bold text-[10px] sm:text-sm">欠席</span>
                </ToggleGroupItem>
            </ToggleGroup>

            <Textarea
                placeholder={disabled ? "受付終了" : "備考 (遅刻・早退の時間や理由など)"}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                onBlur={handleNoteBlur}
                disabled={disabled}
                className={cn("text-sm bg-slate-50 border-slate-200 rounded-xl min-h-[60px] resize-y", disabled && "opacity-60 cursor-not-allowed")}
            />
        </div>
    );
}