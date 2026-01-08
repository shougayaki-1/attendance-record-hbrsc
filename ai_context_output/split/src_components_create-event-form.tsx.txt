"use client";

import { useState, useEffect } from "react";
import { createEvent, createRecurringEvents } from "@/actions/event-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { format, addDays, getDay } from "date-fns";
import { ja } from "date-fns/locale";
import { Loader2, Plus, CalendarClock, Repeat, Copy, MapPin, Target, X, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { DEFAULT_GRADE_CONFIG } from "@/lib/grade-logic";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { FormError } from "@/components/ui/form-error";
import { GlobalData, EventWithMyAttendance, AttachmentFile } from "@/types/app";
import { TEAM_CATEGORY } from "@/lib/constants";
import { GroupTreeSelect } from "@/components/group-tree-select";
import { FileUpload } from "@/components/ui/file-upload";

type GradeOption = { offset: number; label: string; };

type Props = {
    teams: GlobalData['teams'];
    groups: GlobalData['groups'];
    eventTemplates: GlobalData['eventTemplates'];
    locationTemplates: GlobalData['locationTemplates'];
    descTemplates: GlobalData['descTemplates'];
    onSuccess?: () => void;
};

export function CreateEventForm({ teams, groups, eventTemplates = [], locationTemplates = [], descTemplates = [], onSuccess }: Props) {
    const router = useRouter();
    const [isRecurring, setIsRecurring] = useState(false);
    const [selectedTeamId, setSelectedTeamId] = useState<string>(teams[0]?.id || "");
    const [date, setDate] = useState<Date | undefined>(new Date());
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [targetType, setTargetType] = useState<"all" | "select">("all");
    const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([]);

    const [responseDeadline, setResponseDeadline] = useState("");
    const [allowLateAnswer, setAllowLateAnswer] = useState(false);
    const [attachments, setAttachments] = useState<AttachmentFile[]>([]);

    const [errors, setErrors] = useState<Record<string, string[]>>({});

    const currentTeam = teams.find(t => t.id === selectedTeamId);
    const eventTypes: string[] = currentTeam?.event_type_config || ['練習', '試合', 'その他'];
    const gradeOptions: GradeOption[] = (currentTeam?.grade_config as unknown as GradeOption[]) || DEFAULT_GRADE_CONFIG;

    const currentGroups = groups.filter(g => g.team_id === selectedTeamId);

    const myEventTemplates = eventTemplates.filter(t => t.team_id === selectedTeamId);
    const myLocTemplates = locationTemplates.filter(t => t.team_id === selectedTeamId);
    const myDescTemplates = descTemplates.filter(t => t.team_id === selectedTeamId);

    const [formData, setFormData] = useState({
        title: "", eventType: eventTypes[0] || "練習", startTime: "09:00", endTime: "", location: "", locationUrl: "", description: "", scheduledAt: ""
    });

    useEffect(() => {
        setSelectedGroupIds([]);
        setAttachments([]);
        if (currentTeam?.event_type_config && currentTeam.event_type_config.length > 0) {
            setFormData(prev => ({ ...prev, eventType: currentTeam.event_type_config![0] }));
        }
    }, [selectedTeamId, currentTeam]);

    useEffect(() => {
        if (!date || isRecurring) return;
        const simplePattern = /^\d{1,2}\/\d{1,2}\s.+$/;
        if (!formData.title || simplePattern.test(formData.title)) {
            setFormData(prev => ({ ...prev, title: `${format(date, "M/d", { locale: ja })} ${formData.eventType}` }));
        }
    }, [date, formData.eventType, isRecurring]);

    const applyEventTemplate = (templateId: string) => {
        const tpl = myEventTemplates.find(t => t.id === templateId);
        if (!tpl) return;

        const newFormData = {
            ...formData,
            title: tpl.title,
            startTime: tpl.start_time || formData.startTime,
            endTime: tpl.end_time || formData.endTime,
            location: tpl.location || formData.location,
            description: tpl.description || formData.description,
        };

        if (tpl.target_weekday !== null && tpl.target_weekday !== undefined && !isRecurring) {
            const targetDay = tpl.target_weekday;
            const today = new Date();
            let nextDate = today;
            for (let i = 0; i < 7; i++) {
                const d = addDays(today, i);
                if (getDay(d) === targetDay) {
                    nextDate = d;
                    break;
                }
            }
            setDate(nextDate);
            newFormData.title = `${format(nextDate, "M/d", { locale: ja })} ${tpl.title}`;
        }

        setFormData(newFormData);
        toast.success("雛形を適用しました");
    };

    const insertDescription = (content: string) => {
        setFormData(prev => ({
            ...prev,
            description: prev.description ? `${prev.description}\n${content}` : content
        }));
    };

    const dispatchOptimisticEvent = (tempId: string) => {
        if (isRecurring) return;

        const startDateTime = new Date(date!);
        const [sh, sm] = formData.startTime.split(":").map(Number);
        startDateTime.setHours(sh, sm);

        let endDateTime = null;
        if (formData.endTime) {
            endDateTime = new Date(startDateTime);
            const [eh, em] = formData.endTime.split(":").map(Number);
            endDateTime.setHours(eh, em);
        }

        const optimisticEvent: EventWithMyAttendance = {
            id: tempId,
            team_id: selectedTeamId,
            title: formData.title,
            event_type: formData.eventType,
            start_at: startDateTime.toISOString(),
            end_at: endDateTime ? endDateTime.toISOString() : null,
            location: formData.location || null,
            location_url: formData.locationUrl || null,
            description: formData.description || null,
            scheduled_at: formData.scheduledAt ? new Date(formData.scheduledAt).toISOString() : null,
            created_at: new Date().toISOString(),
            target_grad_years: null,
            target_group_ids: null,
            response_deadline: responseDeadline ? new Date(responseDeadline).toISOString() : null,
            allow_late_answer: allowLateAnswer,
            attachments: attachments,
            teams: currentTeam ? { name: currentTeam.name, logo_url: currentTeam.logo_url } : null,
            attendances: [],
            myAttendance: { required: 0, completed: 0 }
        };

        window.dispatchEvent(new CustomEvent('OPTIMISTIC_EVENT_ADD', { detail: optimisticEvent }));
    };

    const dispatchRollback = (tempId: string) => {
        window.dispatchEvent(new CustomEvent('OPTIMISTIC_EVENT_REMOVE', { detail: tempId }));
    };

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setErrors({});

        if (!date && !isRecurring) {
            setErrors({ startAt: ["日付を選択してください"] });
            return;
        }

        const fd = new FormData(e.currentTarget);
        Object.entries(formData).forEach(([key, value]) => {
            if (value) fd.set(key, value);
        });

        if (formData.scheduledAt) {
            fd.set("scheduledAt", new Date(formData.scheduledAt).toISOString());
        }

        if (responseDeadline) {
            fd.set("responseDeadline", new Date(responseDeadline).toISOString());
        }
        fd.set("allowLateAnswer", String(allowLateAnswer));
        fd.set("attachments", JSON.stringify(attachments));

        if (targetType === "all") {
            fd.delete("targetGradYears");
            fd.delete("targetGroupIds");
        } else {
            fd.delete("targetGroupIds");
            selectedGroupIds.forEach(id => fd.append("targetGroupIds", id));
        }

        const tempId = `temp-${Date.now()}`;
        if (!isRecurring) {
            dispatchOptimisticEvent(tempId);
        }

        if (onSuccess) onSuccess();

        const loadingToast = toast.loading("イベントを作成中...");
        setIsSubmitting(true);

        try {
            const startDateTime = new Date(isRecurring ? (fd.get("repeatStartDate") as string) : date!);
            const [sh, sm] = formData.startTime.split(":").map(Number);
            startDateTime.setHours(sh, sm);

            let endDateTime = null;
            if (formData.endTime) {
                endDateTime = new Date(startDateTime);
                const [eh, em] = formData.endTime.split(":").map(Number);
                endDateTime.setHours(eh, em);
            }

            let res;
            if (isRecurring) {
                fd.set("anchorDate", startDateTime.toISOString());
                if (endDateTime) fd.set("anchorEndDate", endDateTime.toISOString());
                res = await createRecurringEvents(fd);
            } else {
                fd.set("startAt", startDateTime.toISOString());
                if (endDateTime) fd.set("endAt", endDateTime.toISOString());
                res = await createEvent(fd);
            }

            toast.dismiss(loadingToast);

            if (res.error || res.fieldErrors) {
                if (!isRecurring) dispatchRollback(tempId);
                const errorMsg = res.error || "入力内容に誤りがあります";
                toast.error(errorMsg, { duration: 5000 });
            } else {
                toast.success(res.count ? `${res.count}件の予定を作成しました` : "作成しました");
                router.refresh();
                if (!isRecurring && res.id) router.push(`/events/${res.id}`);
                else router.push("/events");
            }
        } catch (e) {
            toast.dismiss(loadingToast);
            if (!isRecurring) dispatchRollback(tempId);
            toast.error("通信エラーが発生しました");
            console.error(e);
        }
    };

    const weekDays = [
        { label: "日", value: 0 }, { label: "月", value: 1 }, { label: "火", value: 2 },
        { label: "水", value: 3 }, { label: "木", value: 4 }, { label: "金", value: 5 }, { label: "土", value: 6 }
    ];

    return (
        <form onSubmit={handleSubmit} className="space-y-6 text-left w-full max-w-full overflow-x-hidden">
            <input type="hidden" name="teamId" value={selectedTeamId} />

            <div className="flex items-center justify-between bg-blue-50/50 p-4 rounded-2xl border border-blue-100">
                <div className="flex items-center gap-2">
                    <Repeat className={cn("h-5 w-5", isRecurring ? "text-primary" : "text-slate-400")} />
                    <Label className="font-bold cursor-pointer" htmlFor="recurring-mode">繰り返し予定を一括作成</Label>
                </div>
                <Switch id="recurring-mode" checked={isRecurring} onCheckedChange={setIsRecurring} />
            </div>

            <div className="space-y-2">
                <Label>配信チーム</Label>
                <Select value={selectedTeamId} onValueChange={setSelectedTeamId}>
                    <SelectTrigger className="rounded-xl h-11"><SelectValue /></SelectTrigger>
                    <SelectContent>{teams.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
                </Select>
            </div>

            {!isRecurring && myEventTemplates.length > 0 && (
                <div className="bg-slate-50 p-3 rounded-xl border border-dashed border-slate-300 flex items-center gap-2">
                    <Copy className="h-4 w-4 text-primary" />
                    <Select onValueChange={applyEventTemplate}>
                        <SelectTrigger className="bg-white h-9 text-xs w-full border-slate-200"><SelectValue placeholder="イベント雛形から読み込む" /></SelectTrigger>
                        <SelectContent>
                            {myEventTemplates.map(t => <SelectItem key={t.id} value={t.id}>{t.name} ({t.title})</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
            )}

            {isRecurring ? (
                <div className="bg-slate-50 p-4 rounded-2xl border space-y-4 shadow-inner">
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <Label className="text-xs font-bold text-slate-500">開始日</Label>
                            <Input type="date" name="repeatStartDate" defaultValue={format(new Date(), "yyyy-MM-dd")} className="rounded-xl h-11 bg-white" required />
                        </div>
                        <div className="space-y-1">
                            <Label className="text-xs font-bold text-slate-500">終了日</Label>
                            <Input type="date" name="repeatEndDate" className="rounded-xl h-11 bg-white" required />
                        </div>
                    </div>
                    <div className="space-y-2">
                        <Label className="text-xs font-bold text-slate-500">対象の曜日</Label>
                        <div className="flex justify-between bg-white p-3 rounded-xl border">
                            {weekDays.map(day => (
                                <div key={day.value} className="flex flex-col items-center gap-1.5">
                                    <Label htmlFor={`day-${day.value}`} className="text-[10px] font-bold text-slate-400">{day.label}</Label>
                                    <Checkbox name="repeatDays" value={day.value.toString()} id={`day-${day.value}`} />
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            ) : (
                <div className="space-y-2">
                    <Label>日付</Label>
                    <Input
                        type="date"
                        required
                        className={cn(
                            "rounded-xl h-11 bg-white border-slate-200 w-full block",
                            errors.startAt ? "border-red-300 bg-red-50" : ""
                        )}
                        value={date ? format(date, "yyyy-MM-dd") : ""}
                        onChange={(e) => {
                            const val = e.target.value;
                            if (val) {
                                setDate(new Date(val));
                            } else {
                                setDate(undefined);
                            }
                        }}
                    />
                    <FormError messages={errors.startAt} />
                </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                    <Label>開始時間</Label>
                    <Input type="time" name="startTime" value={formData.startTime} onChange={(e) => setFormData({ ...formData, startTime: e.target.value })} required className="rounded-xl h-11 min-w-0" />
                </div>
                <div className="space-y-2">
                    <Label>終了時間 (任意)</Label>
                    <Input type="time" name="endTime" value={formData.endTime} onChange={(e) => setFormData({ ...formData, endTime: e.target.value })} className="rounded-xl h-11 min-w-0" />
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                    <Label>属性</Label>
                    <Select value={formData.eventType} onValueChange={(v) => setFormData({ ...formData, eventType: v })}>
                        <SelectTrigger className={cn("rounded-xl h-11", errors.eventType && "border-red-300")}><SelectValue /></SelectTrigger>
                        <SelectContent>{eventTypes.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                    </Select>
                    <FormError messages={errors.eventType} />
                </div>
                <div className="space-y-2">
                    <Label>タイトル</Label>
                    <Input name="title" value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} required className={cn("rounded-xl h-11 font-bold", errors.title && "border-red-300 bg-red-50")} />
                    <FormError messages={errors.title} />
                </div>
            </div>

            <div className="space-y-2">
                <Label>場所</Label>
                <div className="flex gap-2 w-full">
                    <div className="flex-1 min-w-0">
                        <Input placeholder="グラウンド名など" name="location" value={formData.location} onChange={(e) => setFormData({ ...formData, location: e.target.value })} className={cn("rounded-xl h-11 w-full", errors.location && "border-red-300")} />
                        <FormError messages={errors.location} />
                    </div>
                    {myLocTemplates.length > 0 && (
                        <Select onValueChange={(id) => {
                            const loc = myLocTemplates.find(l => l.id === id);
                            if (loc) setFormData(prev => ({ ...prev, location: loc.name, locationUrl: loc.url || "" }));
                        }}>
                            <SelectTrigger className="w-[100px] max-w-[30%] h-11 rounded-xl text-[10px] px-2 [&>span]:truncate">
                                <SelectValue placeholder="登録済" />
                            </SelectTrigger>
                            <SelectContent>{myLocTemplates.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}</SelectContent>
                        </Select>
                    )}
                </div>
                <div className="relative">
                    <MapPin className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                    <Input
                        placeholder="Google Maps URL (任意)"
                        name="locationUrl"
                        value={formData.locationUrl}
                        onChange={(e) => setFormData({ ...formData, locationUrl: e.target.value })}
                        className={cn("rounded-xl h-11 pl-9 text-sm", errors.locationUrl && "border-red-300")}
                    />
                </div>
                <FormError messages={errors.locationUrl} />
            </div>

            <div className="space-y-2">
                <Label>詳細・持ち物</Label>
                <Textarea
                    name="description"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className={cn("min-h-[120px] rounded-xl leading-relaxed", errors.description && "border-red-300")}
                    placeholder="雨天時：7時に判断します など"
                />
                <FormError messages={errors.description} />
                {myDescTemplates.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                        {myDescTemplates.map(d => (
                            <Button key={d.id} type="button" variant="outline" size="sm" className="h-6 text-[10px] px-2 bg-slate-50" onClick={() => insertDescription(d.content)}>
                                <Plus className="h-3 w-3 mr-1" /> {d.title}
                            </Button>
                        ))}
                    </div>
                )}
            </div>

            <div className="space-y-2 pt-2 border-t">
                <Label className="text-sm font-bold text-slate-700">添付ファイル</Label>
                <FileUpload
                    teamId={selectedTeamId}
                    files={attachments}
                    onChange={setAttachments}
                />
            </div>

            {/* 回答期限エリア (修正: 常時表示・Disable制御) */}
            <div className="space-y-2 pt-2 border-t w-full overflow-hidden">
                <Label className="flex items-center gap-2 text-slate-700 font-bold">
                    <Clock className="h-4 w-4 text-red-500" /> 回答期限 (任意)
                </Label>
                <div className="flex gap-2 items-center w-full">
                    <Input
                        type="datetime-local"
                        value={responseDeadline}
                        onChange={(e) => setResponseDeadline(e.target.value)}
                        className="rounded-xl h-11 bg-white flex-1 min-w-0"
                    />
                    {responseDeadline && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-11 w-11 shrink-0 rounded-xl bg-white border border-slate-200"
                            onClick={() => {
                                setResponseDeadline("");
                                setAllowLateAnswer(false);
                            }}
                        >
                            <X className="h-5 w-5" />
                        </Button>
                    )}
                </div>

                <div className={cn("flex items-center gap-2 mt-2 transition-opacity", !responseDeadline && "opacity-50")}>
                    <Switch
                        checked={allowLateAnswer}
                        onCheckedChange={setAllowLateAnswer}
                        id="allow-late"
                        disabled={!responseDeadline}
                    />
                    <Label htmlFor="allow-late" className="font-normal text-xs text-slate-600 cursor-pointer">
                        期限後の回答を受け付ける
                    </Label>
                </div>
            </div>

            <div className="space-y-3 pt-2 border-t">
                <Label className="flex items-center gap-2 text-sm font-bold text-slate-700">
                    <Target className="h-4 w-4" /> 対象メンバー
                </Label>

                <div className="flex gap-4">
                    <div className="flex items-center gap-2">
                        <input
                            type="radio"
                            id="target-all"
                            name="targetType"
                            value="all"
                            checked={targetType === "all"}
                            onChange={() => setTargetType("all")}
                            className="w-4 h-4 text-primary focus:ring-primary"
                        />
                        <Label htmlFor="target-all" className="font-normal cursor-pointer">全員</Label>
                    </div>
                    <div className="flex items-center gap-2">
                        <input
                            type="radio"
                            id="target-select"
                            name="targetType"
                            value="select"
                            checked={targetType === "select"}
                            onChange={() => setTargetType("select")}
                            className="w-4 h-4 text-primary focus:ring-primary"
                        />
                        <Label htmlFor="target-select" className="font-normal cursor-pointer">条件を指定</Label>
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
                                            <Checkbox name="targetGradYears" value={opt.offset.toString()} id={`g-${opt.offset}`} className="rounded-md" />
                                            <Label htmlFor={`g-${opt.offset}`} className="text-xs font-medium cursor-pointer">{opt.label}</Label>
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

            {!isRecurring && (
                <div className="bg-slate-100 p-4 rounded-2xl border border-slate-200 space-y-2 mt-4 w-full overflow-hidden">
                    <Label className="flex items-center gap-2 text-sm font-bold text-slate-700">
                        <CalendarClock className="h-4 w-4 text-primary" /> 予約投稿 (任意)
                    </Label>
                    <div className="flex gap-2 items-center w-full">
                        <Input
                            type="datetime-local"
                            name="scheduledAt"
                            value={formData.scheduledAt}
                            onChange={(e) => setFormData({ ...formData, scheduledAt: e.target.value })}
                            className={cn("rounded-xl h-11 bg-white flex-1 min-w-0", errors.scheduledAt && "border-red-300")}
                        />
                        {formData.scheduledAt && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-11 w-11 shrink-0 rounded-xl bg-white border border-slate-200 hover:bg-red-50 text-slate-500 hover:text-red-500"
                                onClick={() => setFormData({ ...formData, scheduledAt: "" })}
                            >
                                <X className="h-5 w-5" />
                            </Button>
                        )}
                    </div>
                    <FormError messages={errors.scheduledAt} />
                    <p className="text-[10px] text-slate-400">指定した日時になるまで一般メンバーには表示されません。</p>
                </div>
            )}

            <Button type="submit" disabled={isSubmitting} className="w-full h-14 rounded-2xl bg-primary hover:bg-primary/90 font-bold text-lg shadow-lg transition-all active:scale-[0.98]">
                {isSubmitting ? <Loader2 className="animate-spin mr-2 h-5 w-5" /> : <Plus className="mr-2 h-5 w-5" />}
                {isRecurring ? "一括作成を開始する" : "イベントを作成する"}
            </Button>
        </form>
    );
}