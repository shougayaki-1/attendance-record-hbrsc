"use client";

import { useState } from "react";
import { upsertGroup } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { FormError } from "@/components/ui/form-error"; // 追加
import { cn } from "@/lib/utils";

type Props = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    teamId: string;
};

export function GroupDialog({ open, onOpenChange, teamId }: Props) {
    const [errors, setErrors] = useState<Record<string, string[]>>({});

    const handleAction = async (formData: FormData) => {
        setErrors({});
        const res = await upsertGroup(formData);

        if (res?.error || res?.fieldErrors) {
            if (res.fieldErrors) setErrors(res.fieldErrors);
            if (res.error) toast.error(res.error);
        } else {
            toast.success("グループを作成しました");
            onOpenChange(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>グループ作成</DialogTitle>
                </DialogHeader>
                <form action={handleAction} className="space-y-4 py-4">
                    <input type="hidden" name="teamId" value={teamId} />
                    <div className="grid gap-2">
                        <Label htmlFor="group-name">グループ名</Label>
                        <Input
                            id="group-name"
                            name="name"
                            required
                            className={cn("rounded-xl", errors.name && "border-red-300")}
                        />
                        <FormError messages={errors.name} />
                    </div>
                    <DialogFooter>
                        <Button type="submit" className="rounded-xl font-bold">作成する</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}