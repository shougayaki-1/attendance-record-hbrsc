"use client";

import { useState, useEffect } from "react";
import { createEvent } from "@/actions/event-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format, nextDay, Day } from "date-fns";
import { ja } from "date-fns/locale";
import { CalendarIcon, Loader2, MapPin, Copy, Plus, CalendarClock } from "lucide-react";
import { cn } from "@/lib/utils";
import { DEFAULT_GRADE_CONFIG, GradeConfig } from "@/lib/grade-logic";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

type TeamType = { id: string; name: string; category: "school" | "general"; event_type_config?: string[]; default_event_template_id?: string | null; grade_config?: GradeConfig[]; };
type EventTemplateType = { id: string; name: string; title: string; event_type?: string; start_time: string | null; end_time?: string | null; location: string | null; description: string | null; target_weekday?: number | null; team_id: string; };
type LocationTemplateType = { id: string; name: string; url: string | null; team_id: string; };
type DescTemplateType = { id: string; title: string; content: string; team_id: string; };

type Props = {
    teams: TeamType[];
    eventTemplates: EventTemplateType[];
    locationTemplates: LocationTemplateType[];
    descTemplates: DescTemplateType[];
};

export function CreateEventForm({ teams, eventTemplates, locationTemplates, descTemplates }: Props) {
    const router = useRouter();
    const [selectedTeamId, setSelectedTeamId] = useState<string>(teams[0]?.id || "");
    const [date, setDate] = useState<Date | undefined>(new Date());
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");

    const currentTeam = teams.find(t => t.id === selectedTeamId);
    const eventTypes = currentTeam?.event_type_config || ['練習', '試合', 'その他'];
    const gradeOptions = currentTeam?.grade_config || DEFAULT_GRADE_CONFIG;

    const myEventTemplates = eventTemplates.filter(t => t.team_id === selectedTeamId);
    const myLocTemplates = locationTemplates.filter(t => t.team_id === selectedTeamId);
    const myDescTemplates = descTemplates.filter(t => t.team_id === selectedTeamId);

    const [formData, setFormData] = useState({
        title: "", eventType: eventTypes[0], startTime: "09:00", endTime: "", location: "", locationUrl: "", description: "", scheduledAt: ""
    });

    const [isTitleManuallyEdited, setIsTitleManuallyEdited] = useState(false);

    useEffect(() => {
        if (!date || isTitleManuallyEdited) return;
        setFormData(prev => ({ ...prev, title: `${format(date, "M/d", { locale: ja })} ${formData.eventType}` }));
    }, [date, formData.eventType, isTitleManuallyEdited]);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleTemplateSelect = (tplId: string) => {
        const tpl = myEventTemplates.find(t => t.id === tplId);
        if (!tpl) return;
        setSelectedTemplateId(tplId);
        setFormData({
            title: tpl.title,
            eventType: tpl.event_type || eventTypes[0],
            startTime: tpl.start_time?.slice(0, 5) || "09:00",
            endTime: tpl.end_time?.slice(0, 5) || "",
            location: tpl.location || "",
            locationUrl: "",
            description: tpl.description || "",
            scheduledAt: ""
        });
        setIsTitleManuallyEdited(false);
    };

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setIsSubmitting(true);

        const submitData = new FormData();
        submitData.set("teamId", selectedTeamId);
        submitData.set("title", formData.title);
        submitData.set("eventType", formData.eventType);
        submitData.set("location", formData.location);
        submitData.set("locationUrl", formData.locationUrl);
        submitData.set("description", formData.description);
        submitData.set("scheduledAt", formData.scheduledAt);

        if (date) {
            const startDateTime = new Date(date);
            const [sh, sm] = formData.startTime.split(":").map(Number);
            startDateTime.setHours(sh, sm);
            submitData.set("startAt", startDateTime.toISOString());
            if (formData.endTime) {
                const endDateTime = new Date(date);
                const [eh, em] = formData.endTime.split(":").map(Number);
                endDateTime.setHours(eh, em);
                submitData.set("endAt", endDateTime.toISOString());
            }
        }

        const res = await createEvent(submitData);
        if (res?.error) {
            toast.error(res.error);
            setIsSubmitting(false);
        } else {
            toast.success("イベントを作成しました");
            router.push(`/events/${res.id}`);
            router.refresh();
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
                <Label>チーム</Label>
                <Select value={selectedTeamId} onValueChange={setSelectedTeamId}>
                    <SelectTrigger className="rounded-xl h-11"><SelectValue /></SelectTrigger>
                    <SelectContent>{teams.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
                </Select>
            </div>

            {myEventTemplates.length > 0 && (
                <div className="bg-blue-50/50 p-3 rounded-xl border border-blue-100 flex items-center gap-3">
                    <Copy className="h-4 w-4 text-primary" />
                    <Select value={selectedTemplateId} onValueChange={handleTemplateSelect}>
                        <SelectTrigger className="bg-white h-9 text-xs flex-1 rounded-lg border-blue-200">
                            <SelectValue placeholder="テンプレートから読み込む" />
                        </SelectTrigger>
                        <SelectContent>
                            {myEventTemplates.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                    <Label>日付</Label>
                    <Popover>
                        <PopoverTrigger asChild>
                            <Button variant="outline" className={cn("w-full justify-start text-left font-normal rounded-xl h-11", !date && "text-muted-foreground")}>
                                <CalendarIcon className="mr-2 h-4 w-4" />
                                {date ? format(date, "yyyy/MM/dd (E)", { locale: ja }) : "日付を選択"}
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0"><Calendar mode="single" selected={date} onSelect={setDate} initialFocus /></PopoverContent>
                    </Popover>
                </div>
                <div className="flex gap-2">
                    <div className="flex-1 space-y-1">
                        <Label className="text-[10px]">開始</Label>
                        <Input type="time" name="startTime" value={formData.startTime} onChange={handleInputChange} required className="rounded-xl h-11" />
                    </div>
                    <div className="flex-1 space-y-1">
                        <Label className="text-[10px]">終了</Label>
                        <Input type="time" name="endTime" value={formData.endTime} onChange={handleInputChange} className="rounded-xl h-11" />
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                    <Label>属性</Label>
                    <Select value={formData.eventType} onValueChange={v => setFormData({ ...formData, eventType: v })}>
                        <SelectTrigger className="rounded-xl h-11"><SelectValue /></SelectTrigger>
                        <SelectContent>{eventTypes.map((t) => (<SelectItem key={t} value={t}>{t}</SelectItem>))}</SelectContent>
                    </Select>
                </div>
                <div className="space-y-2">
                    <Label>タイトル</Label>
                    <Input name="title" value={formData.title} onChange={e => { setFormData({ ...formData, title: e.target.value }); setIsTitleManuallyEdited(true); }} required className="rounded-xl h-11 font-bold" />
                </div>
            </div>

            <div className="space-y-2">
                <Label>場所</Label>
                <div className="flex gap-2 mb-2">
                    <Input placeholder="場所名" name="location" value={formData.location} onChange={handleInputChange} className="rounded-xl h-11 flex-1" />
                    {myLocTemplates.length > 0 && (
                        <Select onValueChange={(id) => {
                            const loc = myLocTemplates.find(l => l.id === id);
                            if (loc) setFormData(prev => ({ ...prev, location: loc.name, locationUrl: loc.url || "" }));
                        }}>
                            <SelectTrigger className="w-[100px] h-11 rounded-xl text-[10px]"><SelectValue placeholder="登録場所" /></SelectTrigger>
                            <SelectContent>{myLocTemplates.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}</SelectContent>
                        </Select>
                    )}
                </div>
                <div className="relative">
                    <MapPin className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                    <Input className="pl-10 rounded-xl h-11" placeholder="Google Maps URL" name="locationUrl" value={formData.locationUrl} onChange={handleInputChange} />
                </div>
            </div>

            <div className="space-y-2">
                <Label>詳細</Label>
                <textarea
                    name="description"
                    value={formData.description}
                    onChange={handleInputChange}
                    className="w-full min-h-[120px] rounded-xl border border-input bg-transparent px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    placeholder="持ち物など"
                />
            </div>

            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
                <div className="flex items-center gap-2 text-slate-700 font-bold text-sm">
                    <CalendarClock className="h-4 w-4 text-primary" />
                    予約投稿設定
                </div>
                <Input
                    type="datetime-local"
                    name="scheduledAt"
                    value={formData.scheduledAt}
                    onChange={handleInputChange}
                    className="rounded-xl h-11 bg-white"
                />
                <p className="text-[10px] text-slate-500">空欄の場合は即時公開されます。</p>
            </div>

            <Button type="submit" disabled={isSubmitting} className="w-full h-12 rounded-xl bg-primary hover:bg-primary/90 font-bold text-lg shadow-md">
                {isSubmitting ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Plus className="mr-2 h-5 w-5" />}
                イベントを作成する
            </Button>
        </form>
    );
}