"use client";

import { useState } from "react";
import { unlinkMemberAction } from "@/actions/family-actions";
import { Button } from "@/components/ui/button";
import { Unlink, Loader2, AlertTriangle } from "lucide-react";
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

type Props = {
    memberId: string;
    memberName: string;
};

export function UnlinkButton({ memberId, memberName }: Props) {
    const [isPending, setIsPending] = useState(false);
    const [open, setOpen] = useState(false);

    const handleUnlink = async () => {
        setIsPending(true);
        try {
            const res = await unlinkMemberAction(memberId);
            if (res?.error) {
                toast.error(res.error);
            } else {
                toast.success("連携を解除しました");
                setOpen(false); // ダイアログを閉じる
            }
        } catch (e) {
            console.error(e);
            toast.error("予期せぬエラーが発生しました");
        } finally {
            setIsPending(false);
        }
    };

    return (
        <AlertDialog open={open} onOpenChange={setOpen}>
            <AlertDialogTrigger asChild>
                <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-full transition-colors"
                    title="連携を解除"
                >
                    <Unlink className="h-4 w-4" />
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="rounded-2xl max-w-sm">
                <AlertDialogHeader>
                    <div className="flex items-center gap-2 text-red-600 mb-2">
                        <div className="bg-red-100 p-2 rounded-full">
                            <AlertTriangle className="h-5 w-5" />
                        </div>
                        <AlertDialogTitle>連携を解除しますか？</AlertDialogTitle>
                    </div>
                    <AlertDialogDescription className="text-slate-600">
                        「{memberName}」さんとの連携を解除します。<br /><br />
                        解除後、再度連携するには、チーム管理者から<span className="font-bold text-slate-800">新しい連携コード</span>を発行してもらう必要があります。
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel className="rounded-xl border-0 hover:bg-slate-100" disabled={isPending}>
                        キャンセル
                    </AlertDialogCancel>
                    {/* ★修正: e に型を追加 */}
                    <AlertDialogAction
                        onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
                            e.preventDefault();
                            handleUnlink();
                        }}
                        disabled={isPending}
                        className="bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold shadow-md"
                    >
                        {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        解除する
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}