"use client";

import { useState, useEffect } from "react";
import { Database } from "@/types/supabase";
import { MemberWithGroups } from "./types";
import { addMemberSimple, updateMember, deleteMember, unarchiveMember } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { ImageUpload } from "@/components/ui/image-upload";
import { Undo2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { FormError } from "@/components/ui/form-error"; // 追加
import { cn } from "@/lib/utils";
import { GradeConfig, getCurrentFiscalYear } from "@/lib/grade-logic";
import { TEAM_CATEGORY } from "@/lib/constants";

type Group = Database['public']['Tables']['groups']['Row'];

type Props = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    member: MemberWithGroups | null;
    teamId: string;
    teamCategory: string;
    gradeConfig: GradeConfig[];
    groups: Group[];
    fMonth: number;
    fDay: number;
};

export function MemberDialog({
    open,
    onOpenChange,
    member,
    teamId,
    teamCategory,
    gradeConfig,
    groups,
    fMonth,
    fDay
}: Props) {
    const [avatarUrl, setAvatarUrl] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errors, setErrors] = useState<Record<string, string[]>>({}); // エラー状態

    useEffect(() => {
        if (open) {
            setAvatarUrl(member?.avatar_url || "");
            setErrors({}); // リセット
        }
    }, [open, member]);

    const handleSave = async (formData: FormData) => {
        setIsSubmitting(true);
        setErrors({});

        const res = member ? await updateMember(formData) : await addMemberSimple(formData);

        if (res?.error || res?.fieldErrors) {
            if (res.fieldErrors) setErrors(res.fieldErrors);
            if (res.error) toast.error(res.error);
            setIsSubmitting(false);
        } else {
            toast.success(member ? "更新しました" : "登録しました");
            onOpenChange(false);
            setIsSubmitting(false);
        }
    };

    const handleDelete = async () => {
        if (!member) return;
        if (!confirm("本当に削除しますか？\n出欠データなども削除されます。")) return;

        setIsSubmitting(true);
        const res = await deleteMember(member.id, teamId);
        setIsSubmitting(false);

        if (res?.error) toast.error(res.error);
        else { toast.success("削除しました"); onOpenChange(false); }
    };

    const handleUnarchive = async () => {
        if (!member) return;
        if (!confirm("このメンバーを現役メンバーに復元しますか？")) return;
        setIsSubmitting(true);
        const res = await unarchiveMember(member.id, teamId);
        setIsSubmitting(false);
        if (res?.error) toast.error(res.error);
        else { toast.success("復元しました"); onOpenChange(false); }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="text-left sm:max-w-[500px]">
                <DialogHeader>
                    <DialogTitle>{member ? "メンバー編集" : "メンバー登録"}</DialogTitle>
                </DialogHeader>

                <form action={handleSave} className="space-y-4 py-4">
                    <input type="hidden" name="teamId" value={teamId} />
                    <input type="hidden" name="id" value={member?.id || ""} />
                    <input type="hidden" name="avatar_url" value={avatarUrl} />

                    <div className="flex justify-center mb-4">
                        <ImageUpload
                            currentUrl={avatarUrl}
                            onUploadComplete={setAvatarUrl}
                            folder="members"
                        />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="name">名前</Label>
                        <Input
                            id="name"
                            name="name"
                            defaultValue={member?.name}
                            required
                            className={cn("rounded-xl h-11", errors.name && "border-red-300")}
                        />
                        <FormError messages={errors.name} />
                    </div>

                    <div className="grid gap-2">
                        <Label>誕生月</Label>
                        <Select name="birthMonth" defaultValue={member?.birth_month?.toString() || "4"}>
                            <SelectTrigger className={cn("rounded-xl h-11", errors.birthMonth && "border-red-300")}>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                                    <SelectItem key={m} value={m.toString()}>{m}月</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <FormError messages={errors.birthMonth} />
                    </div>

                    {teamCategory === TEAM_CATEGORY.SCHOOL && (
                        <div className="grid gap-2">
                            <Label>学年（今年度）</Label>
                            <Select
                                name="gradeOffset"
                                defaultValue={member && member.graduation_year
                                    ? (member.graduation_year - getCurrentFiscalYear(fMonth, fDay)).toString()
                                    : "0"
                                }
                            >
                                <SelectTrigger className="rounded-xl h-11"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    {gradeConfig.map((opt) => (
                                        <SelectItem key={opt.offset} value={opt.offset.toString()}>
                                            {opt.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    )}

                    <div className="space-y-3 pt-2">
                        <Label>所属グループ</Label>
                        {groups.length > 0 ? (
                            <div className="grid grid-cols-2 gap-2 border p-3 rounded-xl bg-slate-50 max-h-40 overflow-y-auto">
                                {groups.map((g) => {
                                    const isChecked = member?.group_ids?.includes(g.id);
                                    return (
                                        <div key={g.id} className="flex items-center gap-2">
                                            <Checkbox name="groups" value={g.id} id={`grp-${g.id}`} defaultChecked={isChecked} />
                                            <Label htmlFor={`grp-${g.id}`} className="font-normal cursor-pointer truncate">{g.name}</Label>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <p className="text-xs text-slate-400">グループがまだありません</p>
                        )}
                    </div>

                    <DialogFooter className="pt-4 flex justify-between gap-2">
                        {member ? (
                            member.status === 'archived' ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="text-blue-600 border-blue-200 bg-blue-50 mr-auto"
                                    onClick={handleUnarchive}
                                    disabled={isSubmitting}
                                >
                                    <Undo2 className="mr-2 h-4 w-4" /> 復元する
                                </Button>
                            ) : (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    className="text-red-500 hover:text-red-600 hover:bg-red-50 mr-auto"
                                    onClick={handleDelete}
                                    disabled={isSubmitting}
                                >
                                    削除
                                </Button>
                            )
                        ) : <div />}

                        <Button type="submit" className="rounded-xl px-8 font-bold" disabled={isSubmitting}>
                            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            保存
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}