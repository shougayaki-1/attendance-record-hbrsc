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
import { Loader2, Send, CalendarClock, Copy, Target } from "lucide-react";
import { toast } from "sonner";
import { FormError } from "@/components/ui/form-error";
import { cn } from "@/lib/utils";
import { GlobalData } from "@/types/app";
import { DEFAULT_GRADE_CONFIG, GradeConfig } from "@/lib/grade-logic";
import { TEAM_CATEGORY } from "@/lib/constants";
import { GroupTreeSelect } from "@/components/group-tree-select"; // ★追加

type GradeOption = { offset: number; label: string; };

type Props = {
    teams: GlobalData['teams'];
    groups?: GlobalData['groups'];
    defaultTeamId?: string;
    announcementTemplates?: any[];
};

export function CreateInfoForm({ teams, groups = [], defaultTeamId, announcementTemplates = [] }: Props) {
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errors, setErrors] = useState<Record<string, string[]>>({});

    const [selectedTeamId, setSelectedTeamId] = useState<string>(
        defaultTeamId && teams.some(t => t.id === defaultTeamId) ? defaultTeamId : teams[0]?.id || ""
    );
    const [title, setTitle] = useState("");
    const [content, setContent] = useState("");
    const [scheduledAt, setScheduledAt] = useState("");
    const [targetType, setTargetType] = useState<"all" | "select">("all");

    // ★追加: グループ選択状態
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

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setIsSubmitting(true);
        setErrors({});

        try {
            const formData = new FormData(e.currentTarget);

            if (scheduledAt) {
                const date = new Date(scheduledAt);
                formData.set("scheduledAt", date.toISOString());
            }

            if (title) formData.set("title", title);
            if (content) formData.set("content", content);

            // ターゲット指定がない場合は削除
            if (targetType === "all") {
                formData.delete("targetGradYears");
                formData.delete("targetGroupIds");
            } else {
                // ★追加: グループIDをセット
                formData.delete("targetGroupIds");
                selectedGroupIds.forEach(id => formData.append("targetGroupIds", id));
            }

            const res = await createAnnouncement(formData);

            if (res.error || res.fieldErrors) {
                if (res.fieldErrors) setErrors(res.fieldErrors);
                if (res.error) toast.error(res.error);
                setIsSubmitting(false);
            } else {
                toast.success(scheduledAt ? "予約投稿を保存しました" : "お知らせを配信しました");
                // Reset form
                setTitle("");
                setContent("");
                setScheduledAt("");
                setTargetType("all");
                setSelectedGroupIds([]);
                setIsSubmitting(false);
            }
        } catch {
            toast.error("エラーが発生しました");
            setIsSubmitting(false);
        }
    };

    return (
        <form onSubmit={handleSubmit}>
            <Card className="border-0 shadow-none">
                <CardContent className="space-y-6 p-0">
                    <div className="space-y-2">
                        <Label>配信するチーム</Label>
                        <Select name="teamId" required value={selectedTeamId} onValueChange={(val) => { setSelectedTeamId(val); setSelectedGroupIds([]); }}>
                            <SelectTrigger className="rounded-xl h-10"><SelectValue placeholder="チームを選択" /></SelectTrigger>
                            <SelectContent>{teams.map((team) => (<SelectItem key={team.id} value={team.id}>{team.name}</SelectItem>))}</SelectContent>
                        </Select>
                        <FormError messages={errors.teamId} />
                    </div>

                    {/* ... (テンプレート選択UIは変更なし) ... */}
                    {announcementTemplates.length > 0 && (
                        <div className="bg-slate-50 p-3 rounded-xl border border-dashed border-slate-300 flex items-center gap-2">
                            <Copy className="h-4 w-4 text-primary" />
                            <Select onValueChange={handleTemplateSelect}>
                                <SelectTrigger className="bg-white h-8 text-xs w-full border-slate-200"><SelectValue placeholder="定型文から読み込む" /></SelectTrigger>
                                <SelectContent>{announcementTemplates.map(t => (<SelectItem key={t.id} value={t.id}>{t.title}</SelectItem>))}</SelectContent>
                            </Select>
                        </div>
                    )}

                    {/* ... (重要度、タイトル、本文は変更なし) ... */}
                    <div className="space-y-2">
                        <Label>重要度</Label>
                        <RadioGroup name="importance" defaultValue="normal" className="flex gap-4 p-1">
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
                            className={cn("rounded-xl h-10 font-bold", errors.title && "border-red-300 bg-red-50")}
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
                            className={cn("min-h-[200px] rounded-xl leading-relaxed", errors.content && "border-red-300")}
                            required
                        />
                        <FormError messages={errors.content} />
                    </div>

                    {/* ターゲット選択UI */}
                    <div className="space-y-3 pt-2 border-t border-b pb-4">
                        <Label className="flex items-center gap-2 text-sm font-bold text-slate-700">
                            <Target className="h-4 w-4" /> 配信対象
                        </Label>

                        <div className="flex gap-4">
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

                    <div className="space-y-2 pt-2 border-t">
                        <Label className="flex items-center gap-2 text-slate-700"><CalendarClock className="h-4 w-4" /> 予約投稿 (任意)</Label>
                        <Input
                            type="datetime-local"
                            name="scheduledAt"
                            className={cn("rounded-xl h-10 w-full sm:w-auto", errors.scheduledAt && "border-red-300")}
                            value={scheduledAt}
                            onChange={e => setScheduledAt(e.target.value)}
                        />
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