"use client";

import { useState, useOptimistic, startTransition } from "react";
import { toggleVerification } from "@/actions/event-actions";
import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useRouter } from "next/navigation"; // 追加

type Props = {
    attendanceId: string;
    initialVerified: boolean;
    disabled: boolean;
};

export function CoachCheckButton({ attendanceId, initialVerified, disabled }: Props) {
    const router = useRouter(); // 追加

    // サーバー更新待ちの間の状態を保持するローカルState
    const [currentVerified, setCurrentVerified] = useState(initialVerified);

    const [optimisticVerified, setOptimisticVerified] = useOptimistic(
        currentVerified,
        (state, newState: boolean) => newState
    );

    const handleClick = async () => {
        if (disabled) return;

        const newState = !optimisticVerified;

        // 1. 即座にUI更新
        startTransition(() => {
            setOptimisticVerified(newState);
        });

        try {
            // 2. Server Action
            // 引数は現在の逆（=newState）ではなく、トグル処理なので現状の値を渡して判定させる、
            // もしくは toggleVerification の引数を「新しい状態」を受け取るようにするのが確実ですが、
            // 既存の toggleVerification は (id, currentStatus) を受け取って反転させるロジックのようです。
            // ここでは Action の仕様に合わせて「変更前の状態(optimisticVerified)」を渡します。
            // ※Action側で !currentStatus しているので、これでOKです。
            await toggleVerification(attendanceId, optimisticVerified);

            // 3. 成功したらローカルStateを更新
            setCurrentVerified(newState);

            // 4. データ整合性のためにリフレッシュ
            router.refresh();
        } catch (e) {
            console.error(e);
            toast.error("確認状態の更新に失敗しました");
            router.refresh(); // 失敗時は元に戻す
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