"use client";

import { useState, useEffect } from "react";
import { UnifiedMember } from "@/types/app";
import { addMemberSimple, updateMember, deleteMember, unarchiveMember } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Undo2, Loader2, Shield, User, UserCog, CalendarDays, Mail, Clock } from "lucide-react";
import { toast } from "sonner";
import { FormError } from "@/components/ui/form-error";
import { cn } from "@/lib/utils";
import { GradeConfig, calculateGraduationYearFromDob, getGradeLabel } from "@/lib/grade-logic";
import { TEAM_CATEGORY } from "@/lib/constants";
import { GroupTreeSelect } from "@/components/group-tree-select";
import { Database } from "@/types/supabase";

type Group = Database['public']['Tables']['groups']['Row'];

type Props = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    member: UnifiedMember | null;
    teamId: string;
    teamCategory: string;
    gradeConfig: GradeConfig[];
    groups: Group[];
    fMonth: number;
    fDay: number;
    baseGraduationAge?: number;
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
    fDay,
    baseGraduationAge = 12
}: Props) {
    const [avatarUrl, setAvatarUrl] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errors, setErrors] = useState<Record<string, string[]>>({});

    const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([]);
    const [birthday, setBirthday] = useState<string>("");
    const [role, setRole] = useState<string>("general");
    const [regType, setRegType] = useState<"player" | "staff">("player");
    const [email, setEmail] = useState<string>("");

    useEffect(() => {
        if (open) {
            setAvatarUrl(member?.avatar_url || "");
            setErrors({});
            if (member) {
                // 編集モード
                setRegType(member.role === 'general' || !member.role ? "player" : "staff");
                setSelectedGroupIds(member.group_ids || []);
                setBirthday(member.birthday || "");
                setRole(member.role || "general");
                setEmail(member.email || ""); // 既存メールをセット
            } else {
                // 新規モード
                setRegType("player");
                setBirthday("");
                setRole("general");
                setEmail(""); // リセット
                // 初期化時は「選手」グループを選択状態にする
                const playerGroup = groups.find(g => g.name === "選手");
                setSelectedGroupIds(playerGroup ? [playerGroup.id] : []);
            }
        }
    }, [open, member, groups]);

    // 登録タイプ切り替え時にデフォルトグループを自動選択
    useEffect(() => {
        if (member || !open) return; // 編集モードやダイアログが閉じている時は自動変更しない

        const targetGroupName = regType === "player" ? "選手" : "スタッフ";
        const defaultGroup = groups.find(g => g.name === targetGroupName);

        if (defaultGroup) {
            setSelectedGroupIds([defaultGroup.id]);
        } else {
            setSelectedGroupIds([]);
        }

        // スタッフの場合は権限の初期値も調整
        if (regType === "staff" && role === "general") {
            setRole("coach");
        } else if (regType === "player") {
            setRole("general");
        }
    }, [regType, groups, member, open]);

    const calculatedGrade = birthday && teamCategory === TEAM_CATEGORY.SCHOOL && role === 'general'
        ? getGradeLabel(calculateGraduationYearFromDob(birthday, baseGraduationAge, fMonth, fDay), gradeConfig, fMonth, fDay)
        : "-";

    const handleSave = async (formData: FormData) => {
        setIsSubmitting(true);
        setErrors({});

        formData.set("role", role);
        if (email) formData.set("email", email);

        if (teamCategory === TEAM_CATEGORY.SCHOOL) {
            if (birthday) formData.set("birthday", birthday);
            if (!member && !birthday && regType === "player") {
                setErrors({ birthday: ["生年月日を入力してください"] });
                setIsSubmitting(false);
                return;
            }
        }

        formData.delete("groups");
        selectedGroupIds.forEach(id => formData.append("groups", id));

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
        if (!confirm("本当に削除しますか？")) return;
        setIsSubmitting(true);
        const res = await deleteMember(member.id, teamId);
        setIsSubmitting(false);
        if (res?.error) toast.error(res.error);
        else { toast.success("削除しました"); onOpenChange(false); }
    };

    const handleUnarchive = async () => {
        if (!member) return;
        if (!confirm("復元しますか？")) return;
        setIsSubmitting(true);
        const res = await unarchiveMember(member.id, teamId);
        setIsSubmitting(false);
        if (res?.error) toast.error(res.error);
        else { toast.success("復元しました"); onOpenChange(false); }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="text-left sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{member ? "メンバー編集" : "メンバー追加"}</DialogTitle>
                </DialogHeader>

                <form action={handleSave} className="space-y-5 py-4">
                    <input type="hidden" name="teamId" value={teamId} />
                    <input type="hidden" name="id" value={member?.id || ""} />
                    <input type="hidden" name="avatar_url" value={avatarUrl} />

                    <div className="bg-slate-100 p-1 rounded-xl flex">
                        <button
                            type="button"
                            onClick={() => setRegType("player")}
                            className={cn(
                                "flex-1 py-2 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-all",
                                regType === "player" ? "bg-white text-primary shadow-sm" : "text-slate-500 hover:text-slate-700"
                            )}
                        >
                            <User size={16} /> 選手として登録
                        </button>
                        <button
                            type="button"
                            onClick={() => setRegType("staff")}
                            className={cn(
                                "flex-1 py-2 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-all",
                                regType === "staff" ? "bg-white text-primary shadow-sm" : "text-slate-500 hover:text-slate-700"
                            )}
                        >
                            <UserCog size={16} /> スタッフとして登録
                        </button>
                    </div>

                    <div className="grid gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="name">名前 <span className="text-red-500">*</span></Label>
                            <Input
                                id="name"
                                name="name"
                                defaultValue={member?.name}
                                placeholder="例: 山田 太郎"
                                required
                                className={cn("rounded-xl h-11", errors.name && "border-red-300")}
                            />
                            <FormError messages={errors.name} />
                        </div>

                        {/* メールアドレス入力 (常時表示) */}
                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-3">
                            <div className="space-y-2">
                                <Label htmlFor="email" className="flex items-center gap-2 text-xs font-bold text-slate-500">
                                    <Mail className="h-3 w-3" /> 保護者のメールアドレス (招待・連絡用)
                                </Label>
                                <Input
                                    id="email"
                                    name="email"
                                    type="email"
                                    placeholder="parent@example.com"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className={cn("rounded-xl h-10 bg-white", errors.email && "border-red-300")}
                                />
                                <FormError messages={errors.email} />
                            </div>

                            {/* 新規登録時のみ: 招待リンクの有効期限 */}
                            {!member && (
                                <div className="space-y-2">
                                    <Label htmlFor="expiresIn" className="flex items-center gap-2 text-xs font-bold text-slate-500">
                                        <Clock className="h-3 w-3" /> 招待リンクの有効期限
                                    </Label>
                                    <Select name="expiresIn" defaultValue="30">
                                        <SelectTrigger className="rounded-xl h-10 bg-white border-slate-200">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="1">24時間</SelectItem>
                                            <SelectItem value="7">7日間</SelectItem>
                                            <SelectItem value="30">30日間 (デフォルト)</SelectItem>
                                            <SelectItem value="forever">無期限</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}
                        </div>

                        {teamCategory === TEAM_CATEGORY.SCHOOL && (
                            <div className="space-y-2">
                                <Label className="flex items-center gap-2">
                                    <CalendarDays className="h-4 w-4 text-slate-500" /> 生年月日
                                    {regType === "player" && !member && <span className="text-red-500 text-xs">*</span>}
                                </Label>
                                <div className="flex gap-4 items-center">
                                    <Input
                                        type="date"
                                        value={birthday}
                                        onChange={(e) => setBirthday(e.target.value)}
                                        className={cn("rounded-xl h-11 bg-slate-50", errors.birthday && "border-red-300")}
                                    />
                                    {regType === "player" && (
                                        <div className="shrink-0 px-3 py-2 bg-slate-100 rounded-lg text-sm font-bold text-slate-600 w-24 text-center">
                                            {calculatedGrade}
                                        </div>
                                    )}
                                </div>
                                <p className="text-[10px] text-slate-400">学年・誕生月は自動計算されます。</p>
                                <FormError messages={errors.birthday} />
                            </div>
                        )}

                        {regType === "staff" && (
                            <div className="space-y-2">
                                <Label className="flex items-center gap-2"><Shield className="h-4 w-4 text-slate-500" /> 権限 (Role)</Label>
                                <Select value={role} onValueChange={setRole}>
                                    <SelectTrigger className="rounded-xl h-11"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="coach">コーチ (Coach)</SelectItem>
                                        <SelectItem value="manager">運営・当番 (Manager)</SelectItem>
                                        <SelectItem value="admin">管理者 (Admin)</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        )}
                    </div>

                    <div className="space-y-2 border-t pt-4">
                        <Label>所属グループ</Label>
                        <GroupTreeSelect
                            groups={groups}
                            selectedIds={selectedGroupIds}
                            onChange={setSelectedGroupIds}
                        />
                        {regType === "player" && teamCategory === TEAM_CATEGORY.SCHOOL && (
                            <p className="text-[10px] text-slate-400">
                                ※ 学年設定による自動割り当てグループには自動的に所属します。
                            </p>
                        )}
                    </div>

                    <DialogFooter className="pt-4 flex justify-between gap-2">
                        {member && !member.is_owner ? (
                            member.status === 'archived' ? (
                                <Button type="button" variant="outline" onClick={handleUnarchive} disabled={isSubmitting}>
                                    <Undo2 className="mr-2 h-4 w-4" /> 復元
                                </Button>
                            ) : (
                                <Button type="button" variant="ghost" className="text-red-500 hover:text-red-600 hover:bg-red-50" onClick={handleDelete} disabled={isSubmitting}>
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