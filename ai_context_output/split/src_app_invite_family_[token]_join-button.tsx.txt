"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { joinFamily } from "@/actions/family-actions";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { TOAST } from "@/lib/messages";

export function JoinFamilyButton({ token }: { token: string }) {
    const [isLoading, setIsLoading] = useState(false);
    const router = useRouter();

    const handleJoin = async () => {
        setIsLoading(true);
        // 即座にフィードバックを表示
        const toastId = toast.loading("家族グループに参加中...", {
            description: "データの統合を行っています。少々お待ちください。"
        });

        try {
            const res = await joinFamily(token);

            if (res.success) {
                toast.success("参加しました！", { id: toastId });
                // 成功したらホームへ遷移
                router.push("/");
                router.refresh();
            } else {
                toast.error(res.message || "参加に失敗しました", { id: toastId });
                setIsLoading(false);
            }
        } catch (e) {
            console.error(e);
            toast.error(TOAST.NETWORK_ERROR, { id: toastId });
            setIsLoading(false);
        }
    };

    return (
        <Button
            onClick={handleJoin}
            disabled={isLoading}
            className="w-full h-14 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-lg shadow-lg transition-transform active:scale-[0.98]"
        >
            {isLoading ? (
                <>
                    <Loader2 className="mr-2 h-6 w-6 animate-spin" />
                    処理中...
                </>
            ) : (
                <>
                    <CheckCircle2 className="mr-2 h-6 w-6" />
                    参加する
                </>
            )}
        </Button>
    );
}