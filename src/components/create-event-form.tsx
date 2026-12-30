"use client";

import { useState, useEffect, useTransition } from "react";
import { createEvent, createRecurringEvents } from "@/actions/event-actions";
import { Button } from "@/components/ui/button";
import { Input, SOFT_INPUT_CLASS } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { format, addDays, getDay } from "date-fns";
import { ja } from "date-fns/locale";
import { Loader2, Plus, CalendarClock, Repeat, Copy, MapPin, Target, X, Clock, ChevronDown, ChevronUp, Settings2, CalendarDays, Eraser } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { FormError } from "@/components/ui/form-error";
import { GlobalData, EventWithMyAttendance, AttachmentFile } from "@/types/app";
import { TEAM_CATEGORY } from "@/lib/constants";
import { parseTimeString } from "@/lib/attendance-utils";
import { TOAST, VALIDATION } from "@/lib/messages";
import { GroupTreeSelect } from "@/components/group-tree-select";
import { FileUpload } from "@/components/ui/file-upload";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { safeParseGradeConfig } from "@/lib/type-guards";
import { LocationPickerDialog, type LocationValue } from "@/components/lazy-location-picker";

// 15分刻みの時間オプション生成
const TIME_OPTIONS = Array.from({ length: 96 }, (_, i) => {
    const h = Math.floor(i / 4);
    const m = (i % 4) * 15;
    const timeStr = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
    return { value: timeStr, label: timeStr };
});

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
    const [isPending, startTransition] = useTransition();
    const [isRecurring, setIsRecurring] = useState(false);
    const [selectedTeamId, setSelectedTeamId] = useState<string>(teams[0]?.id || "");
    const [date, setDate] = useState<Date | undefined>(new Date());
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showOptions, setShowOptions] = useState(false);

    const [targetType, setTargetType] = useState<"all" | "select">("all");
    const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([]);
    
    const [repeatDays, setRepeatDays] = useState<string[]>([]);

    const [responseDeadline, setResponseDeadline] = useState("");
    const [allowLateAnswer, setAllowLateAnswer] = useState(false);
    const [attachments, setAttachments] = useState<AttachmentFile[]>([]);

    const [errors, setErrors] = useState<Record<string, string[]>>({});

    const currentTeam = teams.find(t => t.id === selectedTeamId);
    const eventTypes: string[] = currentTeam?.event_type_config || ['練習', '試合', 'その他'];
    
    // 型ガードを使用して安全に設定を取得
    const gradeOptions = safeParseGradeConfig(currentTeam?.grade_config);

    const currentGroups = groups.filter(g => g.team_id === selectedTeamId);
    const myEventTemplates = eventTemplates.filter(t => t.team_id === selectedTeamId);
    const myLocTemplates = locationTemplates.filter(t => t.team_id === selectedTeamId);
    const myDescTemplates = descTemplates.filter(t => t.team_id === selectedTeamId);

    const [formData, setFormData] = useState({
        title: "",
        eventType: eventTypes[0] || "練習",
        startTime: "09:00",
        endTime: "",
        location: "",
        locationUrl: "",
        locationAddress: "",
        locationLatitude: null as number | null,
        locationLongitude: null as number | null,
        description: "",
        scheduledAt: ""
    });
    const [mapOpen, setMapOpen] = useState(false);

    const locationValue: LocationValue = {
        name: formData.location,
        address: formData.locationAddress,
        latitude: formData.locationLatitude,
        longitude: formData.locationLongitude,
        url: formData.locationUrl,
    };
    const applyLocationValue = (loc: LocationValue) => setFormData(prev => ({
        ...prev,
        location: loc.name,
        locationUrl: loc.url,
        locationAddress: loc.address,
        locationLatitude: loc.latitude,
        locationLongitude: loc.longitude,
    }));

    useEffect(() => {
        setSelectedGroupIds([]);
        setAttachments([]);
        if (currentTeam?.event_type_config && currentTeam.event_type_config.length > 0) {
            // ★修正: 配列アクセスにデフォルト値またはガードを使用
            setFormData(prev => ({ ...prev, eventType: currentTeam.event_type_config?.[0] ?? "練習" }));
        }
    }, [selectedTeamId, currentTeam]);

    useEffect(() => {
        if (!date || isRecurring) return;
        const simplePattern = /^\d{1,2}\/\d{1,2}\s.+$/;
        // タイトルが空、または自動生成パターンの場合に更新
        if (!formData.title || simplePattern.test(formData.title)) {
            setFormData(prev => ({ ...prev, title: `${format(date, "M/d", { locale: ja })} ${formData.eventType}` }));
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
            // 雛形の座標はイベントへスナップショットとしてコピーする。
            locationAddress: tpl.location_address ?? formData.locationAddress,
            locationLatitude: tpl.location_latitude ?? formData.locationLatitude,
            locationLongitude: tpl.location_longitude ?? formData.locationLongitude,
            description: tpl.description || formData.description,
        };

        if (tpl.target_weekday !== null && tpl.target_weekday !== undefined) {
            if (isRecurring) {
                setRepeatDays([tpl.target_weekday.toString()]);
            } else {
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
        const timeStr = formData.startTime || "00:00";
        const start = parseTimeString(timeStr);
        startDateTime.setHours(start.hours, start.minutes);

        let endDateTime = null;
        if (formData.endTime) {
            endDateTime = new Date(startDateTime);
            const end = parseTimeString(formData.endTime);
            endDateTime.setHours(end.hours, end.minutes);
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
            location_address: formData.locationAddress || null,
            location_latitude: formData.locationLatitude,
            location_longitude: formData.locationLongitude,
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
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        window.dispatchEvent(new CustomEvent('OPTIMISTIC_EVENT_ADD', { detail: optimisticEvent } as any));
    };

    const dispatchRollback = (tempId: string) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        window.dispatchEvent(new CustomEvent('OPTIMISTIC_EVENT_REMOVE', { detail: tempId } as any));
    };

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setErrors({});

        if (!date && !isRecurring) {
            setErrors({ startAt: [VALIDATION.DATE_REQUIRED] });
            return;
        }

        const fd = new FormData(e.currentTarget);
        Object.entries(formData).forEach(([key, value]) => {
            if (value !== null && value !== undefined && value !== "") fd.set(key, String(value));
        });
        
        if (!formData.startTime) fd.set("startTime", "00:00");
        if (formData.scheduledAt) fd.set("scheduledAt", new Date(formData.scheduledAt).toISOString());
        if (responseDeadline) fd.set("responseDeadline", new Date(responseDeadline).toISOString());
        fd.set("allowLateAnswer", String(allowLateAnswer));
        fd.set("attachments", JSON.stringify(attachments));

        if (targetType === "all") {
            fd.delete("targetGradYears");
            fd.delete("targetGroupIds");
        } else {
            fd.delete("targetGroupIds");
            selectedGroupIds.forEach(id => fd.append("targetGroupIds", id));
        }

        if (isRecurring) {
            fd.delete("repeatDays");
            repeatDays.forEach(d => fd.append("repeatDays", d));
        }

        const tempId = `temp-${Date.now()}`;
        if (!isRecurring) dispatchOptimisticEvent(tempId);
        
        if (onSuccess) onSuccess();

        const loadingToast = toast.loading("イベントを作成中...");
        setIsSubmitting(true);

        try {
            const startDateTime = new Date(isRecurring ? (fd.get("repeatStartDate") as string) : date!);
            const timeStr = formData.startTime || "00:00";
            const start = parseTimeString(timeStr);
            startDateTime.setHours(start.hours, start.minutes);

            let endDateTime = null;
            if (formData.endTime) {
                endDateTime = new Date(startDateTime);
                const end = parseTimeString(formData.endTime);
                endDateTime.setHours(end.hours, end.minutes);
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
                toast.error(res.error || "エラーが発生しました");
                setIsSubmitting(false);
            } else {
                toast.success(res.count ? `${res.count}件作成しました` : TOAST.CREATE_SUCCESS);
                startTransition(() => {
                    router.refresh();
                    if (!isRecurring && res.id) router.push(`/events/${res.id}`);
                    else router.push("/events");
                });
            }
        } catch (_e) { // eslint-disable-line @typescript-eslint/no-unused-vars
            toast.dismiss(loadingToast);
            if (!isRecurring) dispatchRollback(tempId);
            toast.error(TOAST.NETWORK_ERROR);
            setIsSubmitting(false);
        }
    };

    const weekDays = [
        { label: "日", value: 0 }, { label: "月", value: 1 }, { label: "火", value: 2 }, 
        { label: "水", value: 3 }, { label: "木", value: 4 }, { label: "金", value: 5 }, { label: "土", value: 6 }
    ];
    const isLoading = isSubmitting || isPending;

    return (
        <form onSubmit={handleSubmit} className="space-y-6 text-left w-full max-w-full overflow-x-hidden">
            <input type="hidden" name="teamId" value={selectedTeamId} />

            {/* ヘッダーエリア: チーム選択 / モード切替 / テンプレート読込 */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-2 rounded-xl border border-slate-100">
                <Select value={selectedTeamId} onValueChange={setSelectedTeamId}>
                    <SelectTrigger className="h-9 border-0 bg-transparent shadow-none w-auto gap-2 font-bold text-slate-600 focus:ring-0">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {teams.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                    </SelectContent>
                </Select>

                <div className="flex items-center gap-2">
                    <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-lg border shadow-sm">
                        <Repeat className={cn("h-4 w-4", isRecurring ? "text-primary" : "text-slate-400")} />
                        <Switch id="recurring-mode" checked={isRecurring} onCheckedChange={setIsRecurring} className="scale-75" />
                    </div>
                    {myEventTemplates.length > 0 && (
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button variant="outline" size="sm" className="h-8 gap-2 bg-white border-dashed text-slate-600">
                                    <Copy className="h-3.5 w-3.5" /><span className="hidden sm:inline">雛形</span>
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-56 p-2" align="end">
                                <div className="text-xs font-bold text-slate-400 mb-2 px-2">テンプレートを選択</div>
                                <div className="space-y-1">
                                    {myEventTemplates.map(t => (
                                        <button 
                                            key={t.id} 
                                            type="button" 
                                            onClick={() => applyEventTemplate(t.id)} 
                                            className="w-full text-left px-2 py-1.5 text-sm hover:bg-slate-100 rounded-md truncate"
                                        >
                                            {t.name}
                                        </button>
                                    ))}
                                </div>
                            </PopoverContent>
                        </Popover>
                    )}
                </div>
            </div>

            {/* メイン入力 */}
            <div className="space-y-4">
                <div className="space-y-2">
                    <div className="flex items-center gap-2">
                        <Select value={formData.eventType} onValueChange={(v) => setFormData({ ...formData, eventType: v })}>
                            <SelectTrigger className="h-8 w-auto min-w-[80px] rounded-full bg-primary/10 border-0 text-primary font-bold text-xs shadow-none px-3">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {eventTypes.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                            </SelectContent>
                        </Select>
                        <Label htmlFor="title" className="text-xs text-slate-400">イベント名</Label>
                    </div>
                    <Input 
                        id="title" 
                        name="title" 
                        value={formData.title} 
                        onChange={(e) => setFormData({ ...formData, title: e.target.value })} 
                        required 
                        placeholder="例: 週末練習" 
                        className={cn(
                            "h-14 text-xl font-bold rounded-xl border-slate-200 focus-visible:ring-primary/20", 
                            errors.title && "border-red-300 bg-red-50"
                        )} 
                    />
                    <FormError messages={errors.title} />
                </div>

                {/* 日時入力 */}
                {isRecurring ? (
                    <div className="bg-blue-50/50 p-4 rounded-xl border border-blue-100 space-y-4">
                        <div className="flex items-center gap-2 text-blue-700 font-bold text-sm">
                            <Repeat className="h-4 w-4" /> 繰り返し設定
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <Label className="text-xs text-slate-500">開始日</Label>
                                <Input type="date" name="repeatStartDate" defaultValue={format(new Date(), "yyyy-MM-dd")} className="rounded-lg h-10 bg-white" required />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs text-slate-500">終了日</Label>
                                <Input type="date" name="repeatEndDate" className="rounded-lg h-10 bg-white" required />
                            </div>
                        </div>
                        <div className="space-y-2">
                            <Label className="text-xs text-slate-500">対象の曜日</Label>
                            <div className="flex justify-between bg-white p-2 rounded-lg border">
                                {weekDays.map(day => (
                                    <div key={day.value} className="flex flex-col items-center gap-1">
                                        <Label htmlFor={`day-${day.value}`} className="text-[10px] font-bold text-slate-400 cursor-pointer">{day.label}</Label>
                                        <Checkbox 
                                            id={`day-${day.value}`} 
                                            checked={repeatDays.includes(day.value.toString())} 
                                            onCheckedChange={(checked) => { 
                                                const val = day.value.toString(); 
                                                if (checked) setRepeatDays(prev => [...prev, val]); 
                                                else setRepeatDays(prev => prev.filter(d => d !== val)); 
                                            }} 
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="flex flex-col sm:flex-row gap-3">
                        <div className="flex-1 space-y-1.5">
                            <Label className="text-xs font-bold text-slate-500 flex items-center gap-1">
                                <CalendarDays className="h-3 w-3" /> 日付
                            </Label>
                            <Input 
                                type="date" 
                                required 
                                className={cn(SOFT_INPUT_CLASS, "border-slate-200", errors.startAt && "border-red-300")}
                                value={date ? format(date, "yyyy-MM-dd") : ""} 
                                onChange={(e) => { 
                                    const val = e.target.value; 
                                    if (val) setDate(new Date(val)); 
                                    else setDate(undefined); 
                                }} 
                            />
                        </div>
                        <div className="flex space-x-2">
                            <div className="flex-1 space-y-1.5">
                                <Label className="text-xs font-bold text-slate-500 flex items-center gap-1">
                                    <Clock className="h-3 w-3" /> 開始
                                </Label>
                                <div className="relative">
                                    <Input
                                        type="time"
                                        name="startTime"
                                        value={formData.startTime}
                                        onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                                        className={cn(SOFT_INPUT_CLASS, "border-slate-200")}
                                    />
                                    <select
                                        className="absolute inset-0 opacity-0 cursor-pointer"
                                        value={formData.startTime}
                                        onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                                    >
                                        {TIME_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                                    </select>
                                </div>
                            </div>
                            <div className="flex items-center pt-6 text-slate-300">~</div>
                            <div className="flex-1 space-y-1.5 relative">
                                <div className="flex justify-between">
                                    <Label className="text-xs font-bold text-slate-500 flex items-center gap-1">
                                        <Clock className="h-3 w-3" /> 終了
                                    </Label>
                                    {formData.endTime && (
                                        <button type="button" onClick={() => setFormData({ ...formData, endTime: "" })} className="text-[10px] text-red-400 hover:text-red-600 flex items-center gap-0.5">
                                            <Eraser className="h-3 w-3" />クリア
                                        </button>
                                    )}
                                </div>
                                <div className="relative">
                                    <Input
                                        type="time"
                                        name="endTime"
                                        value={formData.endTime}
                                        onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                                        className={cn(SOFT_INPUT_CLASS, "border-slate-200")}
                                    />
                                    <select
                                        className="absolute inset-0 opacity-0 cursor-pointer"
                                        value={formData.endTime}
                                        onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                                    >
                                        <option value="">未定</option>
                                        {TIME_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                                    </select>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
                <FormError messages={errors.startAt} />

                {/* 場所・URL */}
                <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-500 flex items-center gap-1">
                        <MapPin className="h-3 w-3" /> 場所
                    </Label>
                    <div className="relative">
                        <Input 
                            placeholder="グラウンド名など" 
                            name="location" 
                            value={formData.location} 
                            onChange={(e) => setFormData({ ...formData, location: e.target.value })} 
                            className={cn("rounded-xl h-11 pr-[120px]", errors.location && "border-red-300")} 
                        />
                        {myLocTemplates.length > 0 && (
                            <div className="absolute right-1 top-1 bottom-1">
                                <Select onValueChange={(id) => {
                                    const loc = myLocTemplates.find(l => l.id === id);
                                    if (loc) setFormData(prev => ({
                                        ...prev,
                                        location: loc.name,
                                        locationUrl: loc.url || "",
                                        locationAddress: loc.address ?? "",
                                        locationLatitude: loc.latitude ?? null,
                                        locationLongitude: loc.longitude ?? null,
                                    }));
                                }}>
                                    <SelectTrigger className="h-full border-0 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs w-[110px] px-2">
                                        <SelectValue placeholder="履歴から" />
                                    </SelectTrigger>
                                    <SelectContent align="end">
                                        {myLocTemplates.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                        )}
                    </div>
                    <div className="flex items-center gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setMapOpen(true)}
                            className="h-8 gap-1.5 rounded-lg text-xs border-dashed text-slate-600"
                        >
                            <MapPin className="h-3.5 w-3.5" /> 地図で選択
                        </Button>
                        {formData.locationLatitude !== null && formData.locationLongitude !== null && (
                            <span className="text-[11px] text-emerald-600">座標設定済み</span>
                        )}
                    </div>
                    <div className="relative">
                        <Input
                            placeholder="Google Maps URL (任意)"
                            name="locationUrl"
                            value={formData.locationUrl} 
                            onChange={(e) => setFormData({ ...formData, locationUrl: e.target.value })} 
                            className="rounded-lg h-9 text-xs pl-8 border-slate-200 text-slate-600 placeholder:text-slate-300" 
                        />
                        <MapPin className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-300" />
                    </div>
                </div>
                <LocationPickerDialog
                    value={locationValue}
                    onChange={applyLocationValue}
                    open={mapOpen}
                    onOpenChange={setMapOpen}
                />
            </div>

            {/* 詳細・添付 */}
            <div className="space-y-3">
                <div className="space-y-1.5">
                    <div className="flex justify-between items-center">
                        <Label className="text-xs font-bold text-slate-500">詳細・持ち物</Label>
                        {myDescTemplates.length > 0 && (
                            <Popover>
                                <PopoverTrigger asChild>
                                    <Button type="button" variant="ghost" size="sm" className="h-6 text-[10px] text-primary hover:text-primary hover:bg-primary/5 px-2 -mr-2">
                                        <Plus className="h-3 w-3 mr-1" /> 定型文
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent align="end" className="w-64 p-1">
                                    <div className="grid gap-1">
                                        {myDescTemplates.map(d => (
                                            <button 
                                                key={d.id} 
                                                type="button" 
                                                onClick={() => insertDescription(d.content)} 
                                                className="text-left text-xs px-2 py-1.5 hover:bg-slate-100 rounded-md truncate"
                                            >
                                                {d.title}
                                            </button>
                                        ))}
                                    </div>
                                </PopoverContent>
                            </Popover>
                        )}
                    </div>
                    <Textarea 
                        name="description" 
                        value={formData.description} 
                        onChange={(e) => setFormData({ ...formData, description: e.target.value })} 
                        className="min-h-[100px] rounded-xl leading-relaxed resize-none" 
                        placeholder="詳細情報を入力..." 
                    />
                </div>
                <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-500">添付ファイル</Label>
                    <FileUpload teamId={selectedTeamId} files={attachments} onChange={setAttachments} />
                </div>
            </div>

            {/* オプション設定 */}
            <div className="border-t pt-2">
                <Button 
                    type="button" 
                    variant="ghost" 
                    onClick={() => setShowOptions(!showOptions)} 
                    className="w-full flex justify-between items-center text-slate-500 hover:text-primary hover:bg-slate-50 h-12 rounded-xl"
                >
                    <div className="flex items-center gap-2">
                        <Settings2 className="h-4 w-4" />
                        <span className="font-bold">オプション設定</span>
                        <span className="text-xs font-normal text-slate-400">(期限・対象・予約投稿)</span>
                    </div>
                    {showOptions ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </Button>
                
                {showOptions && (
                    <div className="space-y-6 pt-4 px-2 pb-2 animate-in slide-in-from-top-2 fade-in duration-200">
                        {/* 期限 */}
                        <div className="space-y-2">
                            <Label className="flex items-center gap-2 text-sm font-bold text-slate-700">
                                <Clock className="h-4 w-4 text-red-500" /> 回答期限
                            </Label>
                            <div className="flex gap-2 items-center w-full">
                                <Input 
                                    type="datetime-local" 
                                    value={responseDeadline} 
                                    onChange={(e) => setResponseDeadline(e.target.value)} 
                                    className={cn(SOFT_INPUT_CLASS, "flex-1 min-w-0")}
                                />
                                {responseDeadline && (
                                    <Button 
                                        type="button" 
                                        variant="ghost" 
                                        size="icon" 
                                        className="h-11 w-11 shrink-0 rounded-xl bg-white border border-slate-200" 
                                        onClick={() => { setResponseDeadline(""); setAllowLateAnswer(false); }}
                                    >
                                        <X className="h-5 w-5" />
                                    </Button>
                                )}
                            </div>
                            <div className={cn("flex items-center gap-2 mt-1 transition-opacity", !responseDeadline && "opacity-50")}>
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

                        {/* 対象 */}
                        <div className="space-y-2">
                            <Label className="flex items-center gap-2 text-sm font-bold text-slate-700">
                                <Target className="h-4 w-4" /> 対象メンバー
                            </Label>
                            <div className="flex gap-4 mb-2">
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
                                <div className="p-4 bg-slate-50 rounded-xl border space-y-4">
                                    {currentTeam?.category === TEAM_CATEGORY.SCHOOL && (
                                        <div className="space-y-2">
                                            <Label className="text-xs font-bold text-slate-500">学年</Label>
                                            <div className="grid grid-cols-3 gap-2">
                                                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                                                {gradeOptions.map((opt: any) => (
                                                    <div key={opt.offset} className="flex items-center gap-2">
                                                        <Checkbox 
                                                            name="targetGradYears" 
                                                            value={opt.offset.toString()} 
                                                            id={`g-${opt.offset}`} 
                                                            className="rounded-md" 
                                                        />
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

                        {/* 予約投稿 */}
                        {!isRecurring && (
                            <div className="space-y-2">
                                <Label className="flex items-center gap-2 text-sm font-bold text-slate-700">
                                    <CalendarClock className="h-4 w-4 text-primary" /> 予約投稿
                                </Label>
                                <div className="flex gap-2 items-center w-full">
                                    <Input 
                                        type="datetime-local" 
                                        name="scheduledAt" 
                                        value={formData.scheduledAt} 
                                        onChange={(e) => setFormData({ ...formData, scheduledAt: e.target.value })} 
                                        className={cn(SOFT_INPUT_CLASS, "flex-1 min-w-0", errors.scheduledAt && "border-red-300")} 
                                    />
                                    {formData.scheduledAt && (
                                        <Button 
                                            type="button" 
                                            variant="ghost" 
                                            size="icon" 
                                            className="h-11 w-11 shrink-0 rounded-xl bg-white border border-slate-200" 
                                            onClick={() => setFormData({ ...formData, scheduledAt: "" })}
                                        >
                                            <X className="h-5 w-5" />
                                        </Button>
                                    )}
                                </div>
                                <p className="text-[10px] text-slate-400">指定した日時になるまで一般メンバーには表示されません。</p>
                            </div>
                        )}
                    </div>
                )}
            </div>

            <Button type="submit" disabled={isLoading} className="w-full h-14 rounded-2xl bg-primary hover:bg-primary/90 font-bold text-lg shadow-lg transition-all active:scale-[0.98]">
                {isLoading ? <Loader2 className="animate-spin mr-2 h-5 w-5" /> : <Plus className="mr-2 h-5 w-5" />}
                {isRecurring ? "一括作成を開始する" : "イベントを作成する"}
            </Button>
        </form>
    );
}