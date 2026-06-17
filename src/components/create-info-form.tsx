"use client";

import { useState } from "react";
import { createAnnouncement } from "@/actions/announcement-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, Send, CalendarClock, Copy, Target, X } from "lucide-react";
import { toast } from "sonner";
import { TOAST } from "@/lib/messages";
import { FormError } from "@/components/ui/form-error";
import { cn } from "@/lib/utils";
import { GlobalData, AnnouncementWithTeam } from "@/types/app";
import { DEFAULT_GRADE_CONFIG } from "@/lib/grade-logic";
import { TEAM_CATEGORY } from "@/lib/constants";
import { GroupTreeSelect } from "@/components/group-tree-select";
import { useRouter } from "next/navigation";

type GradeOption = { offset: number; label: string; };

type Props = {
    teams: GlobalData['teams'];
    groups?: GlobalData['groups'];
    defaultTeamId?: string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    announcementTemplates?: any[];
    onSuccess?: () => void;
};

export function CreateInfoForm({ teams, groups = [], defaultTeamId, announcementTemplates = [], onSuccess }: Props) {
    const router = useRouter();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errors, setErrors] = useState<Record<string, string[]>>({});

    const [selectedTeamId, setSelectedTeamId] = useState<string>(
        defaultTeamId && teams.some(t => t.id === defaultTeamId) ? defaultTeamId : teams[0]?.id || ""
    );
    const [title, setTitle] = useState("");
    const [content, setContent] = useState("");
    const [scheduledAt, setScheduledAt] = useState("");
    const [importance, setImportance] = useState("normal");
    const [targetType, setTargetType] = useState<"all" | "select">("all");

    const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([]);

    const currentTeam = teams.find(t => t.id === selectedTeamId);
    const gradeOptions: GradeOption[] = (currentTeam?.grade_config as unknown as GradeOption[]) || DEFAULT_GRADE_CONFIG;
    const currentGroups = groups.filter(g => g.team_id === selectedTeamId);

    const handleTemplateSelect = (tplId: string) => {
        const tpl = announcementTemplates.find(t => t.id === tplId);
        if (tpl) {
            setTitle(tpl.title);
            setContent(tpl.content);
        }
    };

    // Optimistic UI用のイベント発火ヘルパー
    const dispatchOptimisticInfo = (tempId: string) => {
        const optimisticInfo: AnnouncementWithTeam = {
            id: tempId,
            team_id: selectedTeamId,
            title: title,
            content: content,
            importance: importance,
            scheduled_at: scheduledAt ? new Date(scheduledAt).toISOString() : null,
            created_at: new Date().toISOString(),
            created_by: "me", // 仮
            target_grad_years: null,
            target_group_ids: null,
            // 結合データ
            teams: currentTeam ? { name: currentTeam.name, logo_url: currentTeam.logo_url } : null,
            announcement_reads: [] // 既読なし
        };

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        window.dispatchEvent(new CustomEvent('OPTIMISTIC_INFO_ADD', { detail: optimisticInfo } as any));
    };

    const dispatchRollback = (tempId: string) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        window.dispatchEvent(new CustomEvent('OPTIMISTIC_INFO_REMOVE', { detail: tempId } as any));
    };

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setErrors({});

        // 1. FormDataの構築
        const formData = new FormData(e.currentTarget);

        if (scheduledAt) {
            const date = new Date(scheduledAt);
            formData.set("scheduledAt", date.toISOString());
        }

        if (title) formData.set("title", title);
        if (content) formData.set("content", content);
        formData.set("importance", importance);

        if (targetType === "all") {
            formData.delete("targetGradYears");
            formData.delete("targetGroupIds");
        } else {
            formData.delete("targetGroupIds");
            selectedGroupIds.forEach(id => formData.append("targetGroupIds", id));
        }

        // 2. Optimistic Update
        const tempId = `temp-${Date.now()}`;
        dispatchOptimisticInfo(tempId);

        // 3. 即座にダイアログを閉じる
        if (onSuccess) onSuccess();

        const loadingToast = toast.loading(scheduledAt ? "予約設定中..." : "お知らせを配信中...");
        setIsSubmitting(true);

        try {
            const res = await createAnnouncement(formData);

            toast.dismiss(loadingToast);

            if (res.error || res.fieldErrors) {
                // エラー時はロールバック
                dispatchRollback(tempId);

                const errorMsg = res.error || "入力内容に誤りがあります";
                toast.error(errorMsg, { duration: 5000 });
                if (res.fieldErrors) {
                    console.error("Field Errors:", res.fieldErrors);
                }
            } else {
                toast.success(scheduledAt ? "予約投稿を保存しました" : "お知らせを配信しました");

                router.refresh();

                // フォームのリセット
                setTitle("");
                setContent("");
                setScheduledAt("");
                setTargetType("all");
                setSelectedGroupIds([]);
            }
        } catch {
            toast.dismiss(loadingToast);
            dispatchRollback(tempId);
            toast.error(TOAST.NETWORK_ERROR);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="w-full max-w-full overflow-x-hidden">
            <Card className="border-0 shadow-none">
                <CardContent className="space-y-6 p-0">
                    <div className="space-y-2">
                        <Label>配信するチーム</Label>
                        <Select name="teamId" required value={selectedTeamId} onValueChange={(val) => { setSelectedTeamId(val); setSelectedGroupIds([]); }}>
                            <SelectTrigger className="rounded-xl h-10 w-full"><SelectValue placeholder="チームを選択" /></SelectTrigger>
                            <SelectContent>{teams.map((team) => (<SelectItem key={team.id} value={team.id}>{team.name}</SelectItem>))}</SelectContent>
                        </Select>
                        <FormError messages={errors.teamId} />
                    </div>

                    {announcementTemplates.length > 0 && (
                        <div className="bg-slate-50 p-3 rounded-xl border border-dashed border-slate-300 flex items-center gap-2 overflow-hidden">
                            <Copy className="h-4 w-4 text-primary shrink-0" />
                            <Select onValueChange={handleTemplateSelect}>
                                <SelectTrigger className="bg-white h-8 text-xs w-full border-slate-200"><SelectValue placeholder="定型文から読み込む" /></SelectTrigger>
                                <SelectContent>{announcementTemplates.map(t => (<SelectItem key={t.id} value={t.id}>{t.title}</SelectItem>))}</SelectContent>
                            </Select>
                        </div>
                    )}

                    <div className="space-y-2">
                        <Label>重要度</Label>
                        <RadioGroup
                            name="importance"
                            value={importance}
                            onValueChange={setImportance}
                            className="flex flex-wrap gap-4 p-1"
                        >
                            <div className="flex items-center space-x-2"><RadioGroupItem value="normal" id="normal" /><Label htmlFor="normal" className="font-normal cursor-pointer text-slate-700">通常</Label></div>
                            <div className="flex items-center space-x-2"><RadioGroupItem value="high" id="high" className="text-red-500 border-red-500 text-red-600 focus:ring-red-500" /><Label htmlFor="high" className="font-bold cursor-pointer text-red-600">重要</Label></div>
                        </RadioGroup>
                        <FormError messages={errors.importance} />
                    </div>

                    <div className="space-y-2">
                        <Label>タイトル</Label>
                        <Input
                            name="title"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="例: 今月の予定について"
                            required
                            className={cn("rounded-xl h-10 font-bold w-full", errors.title && "border-red-300 bg-red-50")}
                        />
                        <FormError messages={errors.title} />
                    </div>

                    <div className="space-y-2">
                        <Label>本文</Label>
                        <Textarea
                            name="content"
                            value={content}
                            onChange={(e) => setContent(e.target.value)}
                            placeholder="詳細を入力してください..."
                            className={cn("min-h-[200px] rounded-xl leading-relaxed w-full", errors.content && "border-red-300")}
                            required
                        />
                        <FormError messages={errors.content} />
                    </div>

                    <div className="space-y-3 pt-2 border-t border-b pb-4">
                        <Label className="flex items-center gap-2 text-sm font-bold text-slate-700">
                            <Target className="h-4 w-4" /> 配信対象
                        </Label>

                        <div className="flex flex-wrap gap-4">
                            <div className="flex items-center gap-2">
                                <input
                                    type="radio"
                                    id="info-target-all"
                                    name="targetType"
                                    value="all"
                                    checked={targetType === "all"}
                                    onChange={() => setTargetType("all")}
                                    className="w-4 h-4 text-primary focus:ring-primary"
                                />
                                <Label htmlFor="info-target-all" className="font-normal cursor-pointer">全員</Label>
                            </div>
                            <div className="flex items-center gap-2">
                                <input
                                    type="radio"
                                    id="info-target-select"
                                    name="targetType"
                                    value="select"
                                    checked={targetType === "select"}
                                    onChange={() => setTargetType("select")}
                                    className="w-4 h-4 text-primary focus:ring-primary"
                                />
                                <Label htmlFor="info-target-select" className="font-normal cursor-pointer">条件を指定</Label>
                            </div>
                        </div>

                        {targetType === "select" && (
                            <div className="p-4 bg-slate-50 rounded-xl border space-y-4 animate-in slide-in-from-top-2 fade-in">
                                {currentTeam?.category === TEAM_CATEGORY.SCHOOL && (
                                    <div className="space-y-2">
                                        <Label className="text-xs font-bold text-slate-500">学年</Label>
                                        <div className="grid grid-cols-3 gap-2">
                                            {gradeOptions.map(opt => (
                                                <div key={opt.offset} className="flex items-center gap-2">
                                                    <Checkbox name="targetGradYears" value={opt.offset.toString()} id={`ig-${opt.offset}`} className="rounded-md" />
                                                    <Label htmlFor={`ig-${opt.offset}`} className="text-xs font-medium cursor-pointer">{opt.label}</Label>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {currentGroups.length > 0 && (
                                    <div className="space-y-2">
                                        <Label className="text-xs font-bold text-slate-500">グループ</Label>
                                        <GroupTreeSelect
                                            groups={currentGroups}
                                            selectedIds={selectedGroupIds}
                                            onChange={setSelectedGroupIds}
                                        />
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="space-y-2 pt-2 border-t w-full overflow-hidden">
                        <Label className="flex items-center gap-2 text-slate-700"><CalendarClock className="h-4 w-4" /> 予約投稿 (任意)</Label>
                        <div className="flex gap-2 items-center w-full">
                            <Input
                                type="datetime-local"
                                name="scheduledAt"
                                className={cn("rounded-xl h-10 flex-1 min-w-0 bg-white", errors.scheduledAt && "border-red-300")}
                                value={scheduledAt}
                                onChange={e => setScheduledAt(e.target.value)}
                            />
                            {scheduledAt && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="h-10 w-10 shrink-0 rounded-xl bg-white border border-slate-200 hover:bg-red-50 text-slate-500 hover:text-red-500"
                                    onClick={() => setScheduledAt("")}
                                >
                                    <X className="h-5 w-5" />
                                </Button>
                            )}
                        </div>
                        <FormError messages={errors.scheduledAt} />
                        <p className="text-[10px] text-slate-400">設定しない場合は即時配信されます。</p>
                    </div>
                </CardContent>

                <CardFooter className="flex justify-end p-0 pt-4">
                    <Button type="submit" disabled={isSubmitting} className="w-full h-12 rounded-xl bg-primary hover:bg-primary/90 font-bold shadow-soft gap-2">
                        {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : scheduledAt ? <CalendarClock className="h-4 w-4" /> : <Send className="h-4 w-4" />}
                        {scheduledAt ? "予約する" : "配信する"}
                    </Button>
                </CardFooter>
            </Card>
        </form>
    );
}