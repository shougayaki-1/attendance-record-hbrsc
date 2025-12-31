"use client";

import { useState } from "react";
import { deleteAccount } from "@/actions/user-actions";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { AlertTriangle, Loader2 } from "lucide-react";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner"; // ★追加

export function DeleteAccountSection() {
  const [isDeleting, setIsDeleting] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await deleteAccount();
      // 成功時はリダイレクトされるためToastは不要ですが、念のため
      toast.success("アカウントを削除しました");
    } catch (error: any) {
      toast.error(error.message || "削除に失敗しました"); // ★変更
      setIsDeleting(false);
      setIsOpen(false);
    }
  };

  return (
    <Card className="border border-red-100 bg-red-50/30 rounded-2xl shadow-none mt-8">
      <CardHeader>
        <div className="flex items-center gap-2 text-red-600">
          <AlertTriangle className="h-5 w-5" />
          <CardTitle className="text-lg">Danger Zone</CardTitle>
        </div>
        <CardDescription>
          アカウント削除に関する設定です。この操作は取り消せません。
        </CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-slate-600">
          アカウントを削除すると、あなたが作成したチーム、家族グループ、および登録した全てのデータ（出欠記録など）が永久に削除されます。
        </p>
      </CardContent>
      <CardFooter className="flex justify-end border-t border-red-100 p-4">
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogTrigger asChild>
            <Button variant="destructive" className="rounded-xl font-bold bg-red-600 hover:bg-red-700">アカウントを削除する</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>本当に削除しますか？</DialogTitle>
              <DialogDescription>
                この操作は元に戻せません。<br />
                あなたがオーナーのチームに参加している他のメンバーのデータも削除される可能性があります。
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsOpen(false)} disabled={isDeleting} className="rounded-xl">
                キャンセル
              </Button>
              <Button variant="destructive" onClick={handleDelete} disabled={isDeleting} className="rounded-xl bg-red-600 hover:bg-red-700">
                {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                削除実行
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardFooter>
    </Card>
  );
}