"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Team, StaffCandidate } from "./types";
import { updateTeamConfig, transferTeamOwnership, deleteTeam } from "@/actions/team-actions";
// ★修正: member-actions からインポート
import { archiveGraduatedMembers } from "@/actions/member-actions";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ImageUpload } from "@/components/ui/image-upload";
import { CalendarClock, FileText, GraduationCap, Loader2, UserCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ROLES } from "@/lib/constants";
import { FormError } from "@/components/ui/form-error";
import { cn } from "@/lib/utils";
import { isStringArray } from "@/lib/type-guards";

type Props = {
    team: Team;
    userRole: string;
    staffCandidates: StaffCandidate[];
};

export function GeneralSettings({ team, userRole, staffCandidates }: Props) {
    const router = useRouter();
    const [logoUrl, setLogoUrl] = useState(team.logo_url || "");
    const [isArchiving, setIsArchiving] = useState(false);
    const [isTransferring, setIsTransferring] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [selectedNewOwner, setSelectedNewOwner] = useState("");
    const [errors, setErrors] = useState<Record<string, string[]>>({});

    const isOwner = userRole === ROLES.OWNER;

    const handleUpdateConfig = async (formData: FormData) => {
        setErrors({});
        const res = await updateTeamConfig(formData);

        if (res.error || res.fieldErrors) {
            if (res.fieldErrors) setErrors(res.fieldErrors);
            if (res.error) toast.error(res.error);
        } else {
            toast.success("設定を保存しました");
        }
    };

    const handleArchive = async () => {
        if (!confirm("現在の年度設定に基づき、卒業年度を過ぎたメンバーを一括でアーカイブ（OB/OG化）します。\nよろしいですか？")) return;
        setIsArchiving(true);
        const res = await archiveGraduatedMembers(team.id);
        setIsArchiving(false);
        if (res.error) toast.error(res.error);
        else { toast.success(`${res.count}名のメンバーをアーカイブしました`); router.refresh(); }
    };

    const handleTransfer = async () => {
        if (!selectedNewOwner) return;
        const candidate = staffCandidates.find(c => c.id === selectedNewOwner);
        if (!confirm(`本当に「${candidate?.name}」さんにオーナー権限を譲渡しますか？`)) return;
        setIsTransferring(true);
        const res = await transferTeamOwnership(team.id, selectedNewOwner);
        setIsTransferring(false);
        if (res?.error) toast.error(res.error);
        else { toast.success("オーナー権限を譲渡しました"); router.refresh(); }
    };

    const handleDeleteTeam = async () => {
        if (!confirm("チームを完全に削除しますか？\nすべてのデータが消去され、復元できません。")) return;
        setIsDeleting(true);
        const res = await deleteTeam(team.id);
        if (res?.error) { toast.error(res.error); setIsDeleting(false); }
        else { toast.success("チームを削除しました"); router.push("/"); }
    };

    const eventTypeConfig = isStringArray(team.event_type_config)
        ? team.event_type_config.join("\n")
        : "練習\n試合\n合宿\nイベント";

    return (
        <div className="space-y-6">
            <Card className="border-0 shadow-soft rounded-3xl">
                <form action={handleUpdateConfig}>
                    <input type="hidden" name="teamId" value={team.id} />
                    <input type="hidden" name="logo_url" value={logoUrl} />
                    <CardContent className="space-y-8 pt-6">
                        <div className="space-y-4">
                            <Label className="text-base font-bold">チームロゴ</Label>
                            <ImageUpload currentUrl={logoUrl} onUploadComplete={setLogoUrl} folder="teams" />
                        </div>
                        <Separator />
                        <div className="space-y-4">
                            <Label className="text-base font-bold">チーム名</Label>
                            <Input
                                name="name"
                                defaultValue={team.name}
                                required
                                className={cn("h-12 rounded-xl text-lg font-bold", errors.name && "border-red-300")}
                            />
                            <FormError messages={errors.name} />
                        </div>
                        <Separator />
                        <div className="space-y-4">
                            <div className="flex items-center gap-2 text-primary">
                                <CalendarClock className="h-5 w-5" /><Label className="text-base font-bold">年度更新の基準日</Label>
                            </div>
                            <div className="flex gap-4">
                                <div className="flex-1 space-y-1">
                                    <Label className="text-[10px]">月</Label>
                                    <Select name="fiscal_year_start_month" defaultValue={(team.fiscal_year_start_month || 4).toString()}>
                                        <SelectTrigger className="rounded-xl h-11"><SelectValue /></SelectTrigger>
                                        <SelectContent>{Array.from({ length: 12 }, (_, i) => i + 1).map(m => <SelectItem key={m} value={m.toString()}>{m}月</SelectItem>)}</SelectContent>
                                    </Select>
                                </div>
                                <div className="flex-1 space-y-1">
                                    <Label className="text-[10px]">日</Label>
                                    <Select name="fiscal_year_start_day" defaultValue={(team.fiscal_year_start_day || 1).toString()}>
                                        <SelectTrigger className="rounded-xl h-11"><SelectValue /></SelectTrigger>
                                        <SelectContent>{Array.from({ length: 31 }, (_, i) => i + 1).map(d => <SelectItem key={d} value={d.toString()}>{d}日</SelectItem>)}</SelectContent>
                                    </Select>
                                </div>
                            </div>
                        </div>
                        <Separator />
                        <div className="space-y-4">
                            <div className="flex items-center gap-2 text-primary">
                                <FileText className="h-5 w-5" /><Label className="text-base font-bold">イベント種別設定</Label>
                            </div>
                            <p className="text-xs text-slate-500">1行に1つ入力してください（例: 練習, 試合）。</p>
                            <Textarea
                                name="event_type_config"
                                defaultValue={eventTypeConfig}
                                className={cn("rounded-xl min-h-[120px] font-medium", errors.eventTypeConfig && "border-red-300")}
                            />
                            <FormError messages={errors.eventTypeConfig} />
                        </div>
                    </CardContent>
                    <CardFooter className="justify-end border-t p-4">
                        <Button type="submit" className="rounded-xl px-8 font-bold">設定を保存</Button>
                    </CardFooter>
                </form>
            </Card>

            <Card className="border-0 shadow-soft rounded-3xl bg-blue-50/30 border-2 border-blue-100">
                <CardHeader>
                    <CardTitle className="text-blue-700 flex items-center gap-2"><GraduationCap className="h-6 w-6" /> 卒業・進級の整理</CardTitle>
                    <CardDescription>年度設定を過ぎたメンバーをアーカイブします。</CardDescription>
                </CardHeader>
                <CardFooter><Button onClick={handleArchive} disabled={isArchiving} className="w-full h-12 rounded-xl font-bold bg-blue-600 hover:bg-blue-700 shadow-md text-white">{isArchiving ? <Loader2 className="animate-spin mr-2" /> : <GraduationCap className="mr-2" />} 卒業生を一括アーカイブする</Button></CardFooter>
            </Card>

            {isOwner && (
                <>
                    <Card className="border-0 shadow-soft rounded-3xl bg-amber-50/30 border-2 border-amber-100">
                        <CardHeader><CardTitle className="text-amber-700 flex items-center gap-2"><UserCheck className="h-6 w-6" /> オーナー権限の譲渡</CardTitle></CardHeader>
                        <CardContent className="space-y-4">
                            <Select value={selectedNewOwner} onValueChange={setSelectedNewOwner}>
                                <SelectTrigger className="h-12 rounded-xl bg-white"><SelectValue placeholder="スタッフから選択" /></SelectTrigger>
                                <SelectContent>{staffCandidates.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                            </Select>
                        </CardContent>
                        <CardFooter><Button onClick={handleTransfer} disabled={!selectedNewOwner || isTransferring} className="w-full h-12 rounded-xl font-bold bg-amber-600 hover:bg-amber-700 shadow-md">{isTransferring ? <Loader2 className="animate-spin mr-2" /> : <UserCheck className="mr-2" />} 譲渡を実行</Button></CardFooter>
                    </Card>

                    <Card className="border-red-200 bg-red-50/50 rounded-3xl border-2">
                        <CardHeader><CardTitle className="text-red-600 flex items-center gap-2"><Trash2 className="h-5 w-5" /> Danger Zone</CardTitle></CardHeader>
                        <CardFooter><Button variant="destructive" onClick={handleDeleteTeam} disabled={isDeleting} className="w-full rounded-xl font-bold h-12">{isDeleting ? <Loader2 className="animate-spin h-5 w-5" /> : "このチームを完全に削除する"}</Button></CardFooter>
                    </Card>
                </>
            )}
        </div>
    );
}