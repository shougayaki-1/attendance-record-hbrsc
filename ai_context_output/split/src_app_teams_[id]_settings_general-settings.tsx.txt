"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Team, StaffCandidate } from "./types";
import { updateTeamConfig, transferTeamOwnership, deleteTeam } from "@/actions/team-actions";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ImageUpload } from "@/components/ui/image-upload";
import { CalendarClock, FileText, GraduationCap, Loader2, UserCheck, Trash2, Library, Settings2 } from "lucide-react";
import { toast } from "sonner";
import { useConfirm } from "@/components/confirm-dialog";
import { ROLES, TEAM_CATEGORY } from "@/lib/constants";
import { FormError } from "@/components/ui/form-error";
import { cn } from "@/lib/utils";
import { isStringArray, safeParseGradeConfig } from "@/lib/type-guards";
import { GradeConfigEditor } from "./grade-config-editor";
import { GradeConfig, getCurrentFiscalYear } from "@/lib/grade-logic";
import { ArchiveMembersDialog } from "./archive-members-dialog";

type Props = {
    team: Team;
    userRole: string;
    staffCandidates: StaffCandidate[];
};

export function GeneralSettings({ team, userRole, staffCandidates }: Props) {
    const router = useRouter();
    const confirm = useConfirm();
    const [logoUrl, setLogoUrl] = useState(team.logo_url || "");
    const [isTransferring, setIsTransferring] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [selectedNewOwner, setSelectedNewOwner] = useState("");
    const [errors, setErrors] = useState<Record<string, string[]>>({});

    const [gradeConfig, setGradeConfig] = useState<GradeConfig[]>(safeParseGradeConfig(team.grade_config));
    const [baseAge, setBaseAge] = useState<number>(team.base_graduation_age || 12);

    const isOwner = userRole === ROLES.OWNER;
    const currentFY = getCurrentFiscalYear(team.fiscal_year_start_month || 4, team.fiscal_year_start_day || 1);

    const handleUpdateConfig = async (formData: FormData) => {
        setErrors({});
        formData.set("grade_config", JSON.stringify(gradeConfig));
        formData.set("base_graduation_age", baseAge.toString());

        const res = await updateTeamConfig(formData);

        if (res.error || res.fieldErrors) {
            if (res.fieldErrors) setErrors(res.fieldErrors);
            if (res.error) toast.error(res.error);
        } else {
            toast.success("設定を保存しました");
        }
    };

    // ... (handleTransfer, handleDeleteTeam は変更なし)
    const handleTransfer = async () => {
        if (!selectedNewOwner) return;
        const candidate = staffCandidates.find(c => c.id === selectedNewOwner);
        if (!(await confirm({
            title: "オーナー権限の譲渡",
            description: `本当に「${candidate?.name}」さんにオーナー権限を譲渡しますか？`,
            confirmText: "譲渡する",
        }))) return;
        setIsTransferring(true);
        const res = await transferTeamOwnership(team.id, selectedNewOwner);
        setIsTransferring(false);
        if (res?.error) toast.error(res.error);
        else { toast.success("オーナー権限を譲渡しました"); router.refresh(); }
    };

    const handleDeleteTeam = async () => {
        if (!(await confirm({
            title: "チームの削除",
            description: "チームを完全に削除しますか？\nすべてのデータが消去され、復元できません。",
            confirmText: "完全に削除する",
            variant: "destructive",
        }))) return;
        setIsDeleting(true);
        const res = await deleteTeam(team.id);
        if (res?.error) { toast.error(res.error); setIsDeleting(false); }
        else { toast.success("チームを削除しました"); router.push("/"); }
    };

    const eventTypeConfig = isStringArray(team.event_type_config)
        ? team.event_type_config.join("\n")
        : "練習\n試合\n合宿\nイベント";

    return (
        <div className="space-y-6 w-full overflow-hidden">
            <Card className="border-0 shadow-soft rounded-3xl w-full">
                <form action={handleUpdateConfig}>
                    <input type="hidden" name="teamId" value={team.id} />
                    <input type="hidden" name="logo_url" value={logoUrl} />

                    <CardContent className="space-y-8 pt-6 px-4 md:px-6">
                        {/* ロゴとチーム名 */}
                        <div className="space-y-4">
                            <Label className="text-base font-bold">チームロゴ</Label>
                            <div className="flex justify-center md:justify-start">
                                <ImageUpload currentUrl={logoUrl} onUploadComplete={setLogoUrl} folder="teams" />
                            </div>
                        </div>
                        <Separator />
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <Label className="text-base font-bold">チーム名</Label>
                                <Input
                                    name="name"
                                    defaultValue={team.name}
                                    required
                                    className={cn("h-12 rounded-xl text-lg font-bold w-full", errors.name && "border-red-300")}
                                />
                                <FormError messages={errors.name} />
                            </div>
                            <div className="space-y-2">
                                <Label className="text-base font-bold">略称 (メール件名用)</Label>
                                <Input
                                    name="abbreviation"
                                    defaultValue={team.abbreviation || ""}
                                    placeholder="例: ホワイトベアーズ → WB"
                                    className="h-12 rounded-xl"
                                />
                                <p className="text-[10px] text-slate-400">
                                    メール通知の件名に【略称】として表示されます。
                                </p>
                                <FormError messages={errors.abbreviation} />
                            </div>
                        </div>

                        {/* 追加設定ブロック */}
                        <Separator />
                        <div className="space-y-4">
                            <div className="flex items-center gap-2 text-primary">
                                <Settings2 className="h-5 w-5" /><Label className="text-base font-bold">詳細設定</Label>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <Label className="text-sm font-bold text-slate-600">ファイル保存期間</Label>
                                    <div className="flex items-center gap-2">
                                        <Input
                                            type="number"
                                            name="file_retention_days"
                                            defaultValue={team.file_retention_days || 30}
                                            min={1}
                                            max={365}
                                            className="h-11 rounded-xl w-32"
                                        />
                                        <span className="text-sm">日</span>
                                    </div>
                                    <p className="text-[10px] text-slate-400">
                                        Google Driveにアップロードされたファイルの保持期間です。
                                    </p>
                                    <FormError messages={errors.fileRetentionDays} />
                                </div>

                                <div className="space-y-2">
                                    <Label className="text-sm font-bold text-slate-600">期限切れメッセージ</Label>
                                    <Input
                                        name="deadline_message"
                                        defaultValue={team.deadline_message || "回答期限を過ぎました。変更がある場合はコーチへ直接ご連絡ください。"}
                                        className="h-11 rounded-xl w-full"
                                    />
                                    <p className="text-[10px] text-slate-400">
                                        回答期限を過ぎたイベント詳細画面に表示されるメッセージです。
                                    </p>
                                    <FormError messages={errors.deadlineMessage} />
                                </div>
                            </div>
                        </div>

                        {team.category === TEAM_CATEGORY.SCHOOL && (
                            <>
                                <Separator />
                                <div className="space-y-4">
                                    <div className="flex items-center gap-2 text-primary">
                                        <CalendarClock className="h-5 w-5" /><Label className="text-base font-bold">年度更新の基準日</Label>
                                    </div>
                                    <div className="flex flex-col sm:flex-row gap-4">
                                        <div className="flex-1 space-y-1">
                                            <Label className="text-[10px]">月</Label>
                                            <Select name="fiscal_year_start_month" defaultValue={(team.fiscal_year_start_month || 4).toString()}>
                                                <SelectTrigger className="rounded-xl h-11 w-full"><SelectValue /></SelectTrigger>
                                                <SelectContent>{Array.from({ length: 12 }, (_, i) => i + 1).map(m => <SelectItem key={m} value={m.toString()}>{m}月</SelectItem>)}</SelectContent>
                                            </Select>
                                        </div>
                                        <div className="flex-1 space-y-1">
                                            <Label className="text-[10px]">日</Label>
                                            <Select name="fiscal_year_start_day" defaultValue={(team.fiscal_year_start_day || 1).toString()}>
                                                <SelectTrigger className="rounded-xl h-11 w-full"><SelectValue /></SelectTrigger>
                                                <SelectContent>{Array.from({ length: 31 }, (_, i) => i + 1).map(d => <SelectItem key={d} value={d.toString()}>{d}日</SelectItem>)}</SelectContent>
                                            </Select>
                                        </div>
                                    </div>
                                </div>
                                <Separator />
                                <div className="space-y-4">
                                    <div className="flex items-center gap-2 text-primary">
                                        <Library className="h-5 w-5" /><Label className="text-base font-bold">学年設定</Label>
                                    </div>
                                    <div className="overflow-x-hidden">
                                        <GradeConfigEditor
                                            initialConfig={gradeConfig}
                                            onChange={setGradeConfig}
                                            baseAge={baseAge}
                                            onChangeBaseAge={setBaseAge}
                                            currentFY={currentFY}
                                        />
                                    </div>
                                    <FormError messages={errors.gradeConfig} />
                                </div>
                            </>
                        )}

                        <Separator />
                        <div className="space-y-4">
                            <div className="flex items-center gap-2 text-primary">
                                <FileText className="h-5 w-5" /><Label className="text-base font-bold">イベント種別設定</Label>
                            </div>
                            <Textarea
                                name="event_type_config"
                                defaultValue={eventTypeConfig}
                                className={cn("rounded-xl min-h-[120px] font-medium w-full", errors.eventTypeConfig && "border-red-300")}
                            />
                            <FormError messages={errors.eventTypeConfig} />
                        </div>
                    </CardContent>
                    <CardFooter className="justify-end border-t p-4">
                        <Button type="submit" className="w-full sm:w-auto rounded-xl px-8 font-bold h-12">設定を保存</Button>
                    </CardFooter>
                </form>
            </Card>

            {/* 以下、アーカイブや削除のカードはそのまま維持 */}
            {team.category === TEAM_CATEGORY.SCHOOL && (
                <Card className="border-0 shadow-soft rounded-3xl bg-blue-50/30 border-2 border-blue-100">
                    <CardHeader className="px-4 md:px-6">
                        <CardTitle className="text-blue-700 flex items-center gap-2 text-lg"><GraduationCap className="h-6 w-6" /> 卒業・進級の整理</CardTitle>
                        <CardDescription className="text-sm">年度設定を過ぎたメンバーをアーカイブします。</CardDescription>
                    </CardHeader>
                    <CardFooter className="px-4 md:px-6 pb-6">
                        <ArchiveMembersDialog teamId={team.id} />
                    </CardFooter>
                </Card>
            )}

            {isOwner && (
                <>
                    <Card className="border-0 shadow-soft rounded-3xl bg-amber-50/30 border-2 border-amber-100">
                        <CardHeader className="px-4 md:px-6"><CardTitle className="text-amber-700 flex items-center gap-2 text-lg"><UserCheck className="h-6 w-6" /> オーナー権限の譲渡</CardTitle></CardHeader>
                        <CardContent className="space-y-4 px-4 md:px-6">
                            <Select value={selectedNewOwner} onValueChange={setSelectedNewOwner}>
                                <SelectTrigger className="h-12 rounded-xl bg-white w-full"><SelectValue placeholder="スタッフから選択" /></SelectTrigger>
                                <SelectContent>{staffCandidates.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                            </Select>
                        </CardContent>
                        <CardFooter className="px-4 md:px-6 pb-6"><Button onClick={handleTransfer} disabled={!selectedNewOwner || isTransferring} className="w-full h-12 rounded-xl font-bold bg-amber-600 hover:bg-amber-700 shadow-md">{isTransferring ? <Loader2 className="animate-spin mr-2" /> : <UserCheck className="mr-2" />} 譲渡を実行</Button></CardFooter>
                    </Card>

                    <Card className="border-red-200 bg-red-50/50 rounded-3xl border-2">
                        <CardHeader className="px-4 md:px-6"><CardTitle className="text-red-600 flex items-center gap-2 text-lg"><Trash2 className="h-5 w-5" /> Danger Zone</CardTitle></CardHeader>
                        <CardFooter className="px-4 md:px-6 pb-6"><Button variant="destructive" onClick={handleDeleteTeam} disabled={isDeleting} className="w-full rounded-xl font-bold h-12">{isDeleting ? <Loader2 className="animate-spin h-5 w-5" /> : "このチームを完全に削除する"}</Button></CardFooter>
                    </Card>
                </>
            )}
        </div>
    );
}