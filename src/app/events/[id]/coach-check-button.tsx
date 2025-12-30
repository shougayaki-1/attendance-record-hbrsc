"use client";

import { useOptimistic, startTransition } from "react";
import { toggleVerification } from "../actions";
import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
    attendanceId: string;
    initialVerified: boolean;
    disabled: boolean;
};

export function CoachCheckButton({ attendanceId, initialVerified, disabled }: Props) {
    // 楽観的UI: サーバーのレスポンスを待たずに、UI上のステートを即座に切り替える
    const [optimisticVerified, setOptimisticVerified] = useOptimistic(
        initialVerified,
        (state, newState: boolean) => newState
    );

    const handleClick = async () => {
        if (disabled) return;

        // 1. UIを即座に更新 (反転させる)
        const newState = !optimisticVerified;
        startTransition(() => {
            setOptimisticVerified(newState);
        });

        try {
            // 2. 裏でサーバー通信
            await toggleVerification(attendanceId, optimisticVerified);
        } catch (e) {
            // エラー時は元に戻すなどの処理が必要だが、今回は簡易的にリロード等に任せる
            // (useOptimisticは自動でロールバックする機能も持つ)
            console.error("Update failed");
        }
    };

    return (
        <Button
            variant="outline"
            size="sm"
            onClick={handleClick}
            disabled={disabled}
            className={cn(
                "h-10 w-10 rounded-full border-2 transition-all duration-200 p-0 shadow-sm", // スマホで押しやすいサイズ(40px)
                optimisticVerified
                    ? "bg-green-600 border-green-600 text-white hover:bg-green-700 hover:text-white" // 確認済み: 緑
                    : "bg-white border-slate-300 text-slate-300 hover:border-green-400 hover:text-green-400" // 未確認: グレー
            )}
        >
            <Check className={cn("h-6 w-6", optimisticVerified ? "opacity-100" : "opacity-20")} strokeWidth={4} />
        </Button>
    );
}