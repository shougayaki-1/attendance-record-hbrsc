"use client";

import { useState } from "react";
import { upsertGroup } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { FormError } from "@/components/ui/form-error";
import { cn } from "@/lib/utils";
import { Database } from "@/types/supabase";
import { GradeConfig } from "@/lib/grade-logic";
import { TEAM_CATEGORY } from "@/lib/constants";
import { GroupOptimisticAction } from "./types"; // ★ここからインポート

type Group = Database['public']['Tables']['groups']['Row'];

type Props = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    teamId: string;
    groups: Group[];
    gradeConfig: GradeConfig[];
    teamCategory: string;
    editingGroup?: Group | null;
    onOptimisticUpdate: (action: GroupOptimisticAction) => void;
};

export function GroupDialog({ open, onOpenChange, teamId, groups, gradeConfig, teamCategory, editingGroup, onOptimisticUpdate }: Props) {
    const [errors, setErrors] = useState<Record<string, string[]>>({});

    const defaultParentId = editingGroup?.parent_group_id || "none";
    const defaultOffsets = editingGroup?.target_grad_offsets || [];

    const handleAction = async (formData: FormData) => {
        setErrors({});

        // --- Optimistic Update ---
        const name = formData.get("name") as string;
        const parentId = formData.get("parentId") as string;
        const offsets = formData.getAll("targetGradOffsets").map(v => parseInt(v as string));

        if (!name) {
            setErrors({ name: ["グループ名を入力してください"] });
            return;
        }

        const optimisticGroup: Group = {
            id: editingGroup?.id || `temp-group-${Date.now()}`,
            team_id: teamId,
            name: name,
            parent_group_id: parentId === "none" ? null : parentId,
            target_grad_offsets: offsets.length > 0 ? offsets : null,
            created_at: editingGroup?.created_at || new Date().toISOString()
        };

        onOptimisticUpdate(editingGroup
            ? { type: "update", group: optimisticGroup }
            : { type: "create", group: optimisticGroup }
        );
        onOpenChange(false);
        toast.success(editingGroup ? "グループを更新しました" : "グループを作成しました");

        // --- Server Action ---
        const res = await upsertGroup(formData);

        if (res?.error || res?.fieldErrors) {
            if (res.fieldErrors) setErrors(res.fieldErrors);
            if (res.error) toast.error(res.error);
        }
    };

    const parentOptions = groups.filter(g => g.id !== editingGroup?.id);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[500px]">
                <DialogHeader>
                    <DialogTitle>{editingGroup ? "グループ編集" : "グループ作成"}</DialogTitle>
                </DialogHeader>
                <form action={handleAction} className="space-y-6 py-4">
                    <input type="hidden" name="teamId" value={teamId} />
                    {editingGroup && <input type="hidden" name="id" value={editingGroup.id} />}

                    <div className="grid gap-2">
                        <Label htmlFor="group-name">グループ名</Label>
                        <Input
                            id="group-name"
                            name="name"
                            defaultValue={editingGroup?.name}
                            required
                            className={cn("rounded-xl", errors.name && "border-red-300")}
                            placeholder="例: Aチーム, 投手陣"
                        />
                        <FormError messages={errors.name} />
                    </div>

                    <div className="grid gap-2">
                        <Label>親グループ（入れ子設定）</Label>
                        <Select name="parentId" defaultValue={defaultParentId}>
                            <SelectTrigger className="rounded-xl h-11"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="none">指定なし（ルート）</SelectItem>
                                {parentOptions.map(g => (
                                    <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <p className="text-[10px] text-slate-400">
                            親グループを設定すると、このグループのメンバーは自動的に親グループにも所属します。
                        </p>
                    </div>

                    {teamCategory === TEAM_CATEGORY.SCHOOL && gradeConfig.length > 0 && (
                        <div className="space-y-2">
                            <Label>学年による自動割り当て</Label>
                            <div className="grid grid-cols-3 gap-2 p-3 bg-slate-50 rounded-2xl border">
                                {gradeConfig.map(opt => (
                                    <div key={opt.offset} className="flex items-center gap-2">
                                        <Checkbox
                                            name="targetGradOffsets"
                                            value={opt.offset.toString()}
                                            id={`g-offset-${opt.offset}`}
                                            defaultChecked={defaultOffsets.includes(opt.offset)}
                                            className="rounded-md"
                                        />
                                        <Label htmlFor={`g-offset-${opt.offset}`} className="text-xs font-medium cursor-pointer">{opt.label}</Label>
                                    </div>
                                ))}
                            </div>
                            <p className="text-[10px] text-slate-400">
                                選択した学年のメンバーは、自動的にこのグループに所属します。
                            </p>
                        </div>
                    )}

                    <DialogFooter>
                        <Button type="submit" className="rounded-xl font-bold w-full sm:w-auto">
                            {editingGroup ? "更新する" : "作成する"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}