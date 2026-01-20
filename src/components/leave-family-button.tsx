"use client";

import { useState } from "react";
import { leaveFamilyAction } from "@/actions/family-actions";
import { Button } from "@/components/ui/button";
import { LogOut, Loader2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useRouter } from "next/navigation";

export function LeaveFamilyButton() {
    const [isPending, setIsPending] = useState(false);
    const router = useRouter();

    const handleLeave = async () => {
        setIsPending(true);
        try {
            const res = await leaveFamilyAction();
            if (res?.error) {
                toast.error(res.error);
            } else {
                toast.success("家族グループから脱退しました");
                router.refresh();
            }
        } catch (_e) { // eslint-disable-line @typescript-eslint/no-unused-vars
            toast.error("エラーが発生しました");
        } finally {
            setIsPending(false);
        }
    };

    return (
        <AlertDialog>
            <AlertDialogTrigger asChild>
                <Button variant="outline" className="w-full text-red-600 border-red-200 hover:bg-red-50 font-bold rounded-xl">
                    <LogOut className="mr-2 h-4 w-4" /> この家族から脱退する
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="rounded-2xl max-w-sm">
                <AlertDialogHeader>
                    <div className="flex items-center gap-2 text-red-600 mb-2">
                        <div className="bg-red-100 p-2 rounded-full">
                            <AlertTriangle className="h-5 w-5" />
                        </div>
                        <AlertDialogTitle>本当に脱退しますか？</AlertDialogTitle>
                    </div>
                    <AlertDialogDescription className="text-slate-600">
                        現在の家族グループから抜け、新しい個人の家族グループを作成します。<br /><br />
                        共有されていた子供の予定などは見えなくなります。
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel className="rounded-xl border-0 hover:bg-slate-100" disabled={isPending}>
                        キャンセル
                    </AlertDialogCancel>
                    <AlertDialogAction
                        onClick={(e) => {
                            e.preventDefault();
                            handleLeave();
                        }}
                        disabled={isPending}
                        className="bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold shadow-md"
                    >
                        {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        脱退する
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}