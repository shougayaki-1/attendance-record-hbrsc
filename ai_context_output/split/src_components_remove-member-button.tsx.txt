"use client";

import { useState } from "react";
import { removeFamilyMemberAction } from "@/actions/family-actions";
import { Button } from "@/components/ui/button";
import { UserMinus, Loader2 } from "lucide-react";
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
    userId: string;
    userName: string;
};

export function RemoveMemberButton({ userId, userName }: Props) {
    const [isPending, setIsPending] = useState(false);
    const [open, setOpen] = useState(false);

    const handleRemove = async () => {
        setIsPending(true);
        try {
            const res = await removeFamilyMemberAction(userId);
            if (res?.error) {
                toast.error(res.error);
            } else {
                toast.success(`${userName} さんを削除しました`);
                setOpen(false);
            }
        } catch (_e) { // eslint-disable-line @typescript-eslint/no-unused-vars
            toast.error("エラーが発生しました");
        } finally {
            setIsPending(false);
        }
    };

    return (
        <AlertDialog open={open} onOpenChange={setOpen}>
            <AlertDialogTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-300 hover:text-red-500 hover:bg-red-50">
                    <UserMinus className="h-4 w-4" />
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="rounded-2xl max-w-sm">
                <AlertDialogHeader>
                    <AlertDialogTitle>メンバーを削除しますか？</AlertDialogTitle>
                    <AlertDialogDescription>
                        「{userName}」さんをこの家族グループから削除します。<br />
                        相手は家族グループのデータにアクセスできなくなります。
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel className="rounded-xl" disabled={isPending}>キャンセル</AlertDialogCancel>
                    <AlertDialogAction
                        onClick={(e) => {
                            e.preventDefault();
                            handleRemove();
                        }}
                        disabled={isPending}
                        className="bg-red-600 hover:bg-red-700 rounded-xl"
                    >
                        {isPending ? <Loader2 className="animate-spin h-4 w-4" /> : "削除する"}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}