"use client";

import { TeamUser } from "./types";
import { updateUserRole } from "./actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useConfirm } from "@/components/confirm-dialog";
import { ROLES } from "@/lib/constants";
import { toast } from "sonner";
import { Database } from "@/types/supabase";

type AdminRole = Database['public']['Enums']['admin_role'];

type Props = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    user: TeamUser | null;
    teamId: string;
};

export function RoleDialog({ open, onOpenChange, user, teamId }: Props) {
    const confirm = useConfirm();
    if (!user) return null;

    const handleUpdate = async (newRole: AdminRole) => {
        const res = await updateUserRole(teamId, user.id, newRole);
        if (res?.error) {
            toast.error(res.error);
        } else {
            toast.success("権限を更新しました");
            onOpenChange(false);
        }
    };

    const handleDelete = async () => {
        if (!(await confirm({
            title: "スタッフから削除",
            description: "本当にスタッフから削除しますか？",
            confirmText: "削除する",
            variant: "destructive",
        }))) return;
        await updateUserRole(teamId, user.id, ROLES.GENERAL);
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[400px]">
                <DialogHeader>
                    <DialogTitle>権限の変更</DialogTitle>
                    <DialogDescription>{user.name} さんのチーム権限を設定します。</DialogDescription>
                </DialogHeader>

                <div className="space-y-4 py-4">
                    <div className="space-y-2">
                        <Label>役割を選択</Label>
                        <div className="grid gap-2">
                            <Button
                                variant={user.role === ROLES.ADMIN ? "default" : "outline"}
                                className="justify-start h-12"
                                onClick={() => handleUpdate(ROLES.ADMIN)}
                            >
                                <span className="font-bold mr-2">Admin</span> (管理者)
                            </Button>
                            <Button
                                variant={user.role === ROLES.MANAGER ? "default" : "outline"}
                                className="justify-start h-12"
                                onClick={() => handleUpdate(ROLES.MANAGER)}
                            >
                                <span className="font-bold mr-2">Manager</span> (運営)
                            </Button>
                            <Button
                                variant={user.role === ROLES.COACH ? "default" : "outline"}
                                className="justify-start h-12"
                                onClick={() => handleUpdate(ROLES.COACH)}
                            >
                                <span className="font-bold mr-2">Coach</span> (コーチ)
                            </Button>
                        </div>
                    </div>
                    <div className="pt-4 border-t">
                        <Button variant="ghost" className="w-full text-red-600 hover:bg-red-50" onClick={handleDelete}>
                            スタッフから削除
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}