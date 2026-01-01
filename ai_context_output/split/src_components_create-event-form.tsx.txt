"use client";

import { useState, useEffect } from "react";
import { createEvent, createRecurringEvents } from "@/actions/event-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Calendar } from "@/components/ui/calendar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { format } from "date-fns";
import { ja } from "date-fns/locale";
import { CalendarIcon, Loader2, Plus, CalendarClock, Repeat, Copy, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";
import { DEFAULT_GRADE_CONFIG } from "@/lib/grade-logic";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

export function CreateEventForm({ teams, eventTemplates = [], locationTemplates = [], descTemplates = [] }: any) {
    const router = useRouter();
    const [isRecurring, setIsRecurring] = useState(false);
    const [selectedTeamId, setSelectedTeamId] = useState<string>(teams[0]?.id || "");
    const [date, setDate] = useState<Date | undefined>(new Date());
    const [isSubmitting, setIsSubmitting] = useState(false);

    const currentTeam = teams.find((t: any) => t.id === selectedTeamId);
    const eventTypes = currentTeam?.event_type_config || ['練習', '試合', 'その他'];
    const gradeOptions = currentTeam?.grade_config || DEFAULT_GRADE_CONFIG;

    const myEventTemplates = eventTemplates.filter((t: any) => t.team_id === selectedTeamId);
    const myLocTemplates = locationTemplates.filter((t: any) => t.team_id === selectedTeamId);
    const myDescTemplates = descTemplates.filter((t: any) => t.team_id === selectedTeamId);

    const [formData, setFormData] = useState({
        title: "", eventType: eventTypes[0], startTime: "09:00", endTime: "", location: "", locationUrl: "", description: "", scheduledAt: ""
    });

    useEffect(() => {
        if (currentTeam?.event_type_config?.length > 0) {
            setFormData(prev => ({ ...prev, eventType: currentTeam.event_type_config[0] }));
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
        const tpl = myEventTemplates.find((t: any) => t.id === templateId);
        if (!tpl) return;

        setFormData(prev => ({
            ...prev,
            title: tpl.title,
            startTime: tpl.start_time || prev.startTime,
            endTime: tpl.end_time || prev.endTime,
            location: tpl.location || prev.location,
        }));
        toast.success("雛形を適用しました");
    };

    const insertDescription = (content: string) => {
        setFormData(prev => ({
            ...prev,
            description: prev.description ? `${prev.description}\n${content}` : content
        }));
    };

    const handleAction = async (fd: FormData) => {
        if (!date && !isRecurring) {
            toast.error("日付を選択してください");
            return;
        }

        setIsSubmitting(true);
        Object.entries(formData).forEach(([key, value]) => {
            if (value) fd.set(key, value);
        });

        // ★修正: 予約投稿日時をUTC ISO文字列に変換
        if (formData.scheduledAt) {
            const scheduledDate = new Date(formData.scheduledAt);
            fd.set("scheduledAt", scheduledDate.toISOString());
        }

        const startDateTime = new Date(isRecurring ? (fd.get("repeatStartDate") as string) : date!);
        const [sh, sm] = formData.startTime.split(":").map(Number);
        startDateTime.setHours(sh, sm);

        let endDateTime = null;
        if (formData.endTime) {
            endDateTime = new Date(startDateTime);
            const [eh, em] = formData.endTime.split(":").map(Number);
            endDateTime.setHours(eh, em);
        }

        if (isRecurring) {
            fd.set("anchorDate", startDateTime.toISOString());
            if (endDateTime) fd.set("anchorEndDate", endDateTime.toISOString());

            const res = await createRecurringEvents(fd);
            if (res.error) {
                toast.error(res.error);
                setIsSubmitting(false);
            } else {
                toast.success(`${res.count}件の予定を作成しました`);
                router.push("/events");
                router.refresh();
            }
        } else {
            fd.set("startAt", startDateTime.toISOString());
            if (endDateTime) fd.set("endAt", endDateTime.toISOString());

            const res = await createEvent(fd);
            if (res.error) {
                toast.error(res.error);
                setIsSubmitting(false);
            } else {
                toast.success("作成しました");
                router.push(`/events/${res.id}`);
                router.refresh();
            }
        }
    };

    const weekDays = [
        { label: "日", value: 0 }, { label: "月", value: 1 }, { label: "火", value: 2 },
        { label: "水", value: 3 }, { label: "木", value: 4 }, { label: "金", value: 5 }, { label: "土", value: 6 }
    ];

    return (
        <form action={handleAction} className="space-y-6 text-left">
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
                    <SelectContent>{teams.map((t: any) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
                </Select>
            </div>

            {!isRecurring && myEventTemplates.length > 0 && (
                <div className="bg-slate-50 p-3 rounded-xl border border-dashed border-slate-300 flex items-center gap-2">
                    <Copy className="h-4 w-4 text-primary" />
                    <Select onValueChange={applyEventTemplate}>
                        <SelectTrigger className="bg-white h-9 text-xs w-full border-slate-200"><SelectValue placeholder="イベント雛形から読み込む" /></SelectTrigger>
                        <SelectContent>
                            {myEventTemplates.map((t: any) => <SelectItem key={t.id} value={t.id}>{t.name} ({t.title})</SelectItem>)}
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
                    <Popover>
                        <PopoverTrigger asChild>
                            <Button variant="outline" className="w-full justify-start rounded-xl h-11 bg-white border-slate-200 text-left font-normal">
                                <CalendarIcon className="mr-2 h-4 w-4 text-primary" />
                                {date ? format(date, "yyyy/MM/dd (E)", { locale: ja }) : "日付を選択"}
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0"><Calendar mode="single" selected={date} onSelect={setDate} initialFocus /></PopoverContent>
                    </Popover>
                </div>
            )}

            <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                    <Label>開始時間</Label>
                    <Input type="time" name="startTime" value={formData.startTime} onChange={(e) => setFormData({ ...formData, startTime: e.target.value })} required className="rounded-xl h-11" />
                </div>
                <div className="space-y-2">
                    <Label>終了時間 (任意)</Label>
                    <Input type="time" name="endTime" value={formData.endTime} onChange={(e) => setFormData({ ...formData, endTime: e.target.value })} className="rounded-xl h-11" />
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                    <Label>属性</Label>
                    <Select value={formData.eventType} onValueChange={(v) => setFormData({ ...formData, eventType: v })}>
                        <SelectTrigger className="rounded-xl h-11"><SelectValue /></SelectTrigger>
                        <SelectContent>{eventTypes.map((t: string) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                    </Select>
                </div>
                <div className="space-y-2">
                    <Label>タイトル</Label>
                    <Input name="title" value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} required className="rounded-xl h-11 font-bold" />
                </div>
            </div>

            <div className="space-y-2">
                <Label>場所</Label>
                <div className="flex gap-2">
                    <Input placeholder="グラウンド名など" name="location" value={formData.location} onChange={(e) => setFormData({ ...formData, location: e.target.value })} className="rounded-xl h-11 flex-1" />
                    {myLocTemplates.length > 0 && (
                        <Select onValueChange={(id) => {
                            const loc = myLocTemplates.find((l: any) => l.id === id);
                            if (loc) setFormData(prev => ({ ...prev, location: loc.name, locationUrl: loc.url || "" }));
                        }}>
                            <SelectTrigger className="w-[100px] h-11 rounded-xl text-[10px]"><SelectValue placeholder="登録済" /></SelectTrigger>
                            <SelectContent>{myLocTemplates.map((l: any) => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}</SelectContent>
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
                        className="rounded-xl h-11 pl-9 text-sm"
                    />
                </div>
            </div>

            <div className="space-y-2">
                <Label>詳細・持ち物</Label>
                <Textarea
                    name="description"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="min-h-[120px] rounded-xl leading-relaxed"
                    placeholder="雨天時：7時に判断します など"
                />
                {myDescTemplates.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                        {myDescTemplates.map((d: any) => (
                            <Button key={d.id} type="button" variant="outline" size="sm" className="h-6 text-[10px] px-2 bg-slate-50" onClick={() => insertDescription(d.content)}>
                                <Plus className="h-3 w-3 mr-1" /> {d.title}
                            </Button>
                        ))}
                    </div>
                )}
            </div>

            {!isRecurring && (
                <div className="bg-slate-100 p-4 rounded-2xl border border-slate-200 space-y-2">
                    <Label className="flex items-center gap-2 text-sm font-bold text-slate-700">
                        <CalendarClock className="h-4 w-4 text-primary" /> 予約投稿 (任意)
                    </Label>
                    <Input
                        type="datetime-local"
                        name="scheduledAt"
                        value={formData.scheduledAt}
                        onChange={(e) => setFormData({ ...formData, scheduledAt: e.target.value })}
                        className="rounded-xl h-11 bg-white w-full sm:w-auto"
                    />
                    <p className="text-[10px] text-slate-400">指定した日時になるまで一般メンバーには表示されません。</p>
                </div>
            )}

            <div className="space-y-2">
                <Label>対象学年（未選択なら全員）</Label>
                <div className="grid grid-cols-3 gap-2 p-3 bg-slate-50 rounded-2xl border">
                    {gradeOptions.map((opt: any) => (
                        <div key={opt.offset} className="flex items-center gap-2">
                            <Checkbox name="gradeOffsets" value={opt.offset.toString()} id={`g-${opt.offset}`} className="rounded-md" />
                            <Label htmlFor={`g-${opt.offset}`} className="text-xs font-medium cursor-pointer">{opt.label}</Label>
                        </div>
                    ))}
                </div>
            </div>

            <Button type="submit" disabled={isSubmitting} className="w-full h-14 rounded-2xl bg-primary hover:bg-primary/90 font-bold text-lg shadow-lg transition-all active:scale-[0.98]">
                {isSubmitting ? <Loader2 className="animate-spin mr-2 h-5 w-5" /> : <Plus className="mr-2 h-5 w-5" />}
                {isRecurring ? "一括作成を開始する" : "イベントを作成する"}
            </Button>
        </form>
    );
}