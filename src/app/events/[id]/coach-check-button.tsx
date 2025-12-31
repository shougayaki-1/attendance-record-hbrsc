"use client";

import { useOptimistic, startTransition } from "react";
import { toggleVerification } from "@/actions/event-actions";
import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type Props = {
    attendanceId: string;
    initialVerified: boolean;
    disabled: boolean;
};

export function CoachCheckButton({ attendanceId, initialVerified, disabled }: Props) {
    const [optimisticVerified, setOptimisticVerified] = useOptimistic(
        initialVerified,
        (state, newState: boolean) => newState
    );

    const handleClick = async () => {
        if (disabled) return;
        const newState = !optimisticVerified;

        startTransition(() => {
            setOptimisticVerified(newState);
        });

        try {
            await toggleVerification(attendanceId, optimisticVerified);
        } catch (e) {
            toast.error("確認状態の更新に失敗しました");
        }
    };

    return (
        <Button
            variant="outline"
            size="sm"
            onClick={handleClick}
            disabled={disabled}
            className={cn(
                "h-10 w-10 rounded-full border-2 transition-all duration-200 p-0 shadow-sm flex items-center justify-center bg-white",
                optimisticVerified
                    ? "bg-green-600 border-green-600 text-white hover:bg-green-700"
                    : "border-slate-300 text-slate-300 hover:border-green-400 hover:text-green-400"
            )}
        >
            <Check
                className={cn("h-6 w-6 transition-opacity", optimisticVerified ? "opacity-100" : "opacity-20")}
                strokeWidth={4}
            />
        </Button>
    );
}