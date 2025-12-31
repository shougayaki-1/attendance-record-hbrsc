"use client";

import { useState } from "react";
import { updateEvent } from "../actions";
import { Button } from "@/components/ui/button";
import {
    Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Edit, Loader2, CalendarIcon, MapPin, Plus, CalendarClock } from "lucide-react";
import { format } from "date-fns";
import { ja } from "date-fns/locale";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type Props = {
    event: any;
    teamConfig: string[] | null;
    locationTemplates: any[];
    descriptionTemplates: any[];
};

export function EditEventDialog({ event, teamConfig, locationTemplates, descriptionTemplates }: Props) {
    const [open, setOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const startDate = new Date(event.start_at);
    const endDate = event.end_at ? new Date(event.end_at) : null;

    // 予約日時の初期値 (DBに値がなければ空文字)
    // datetime-local input用にフォーマット変換 (YYYY-MM-DDThh:mm)
    const initialScheduledAt = event.scheduled_at
        ? new Date(event.scheduled_at).toISOString().slice(0, 16)
        : "";

    const [date, setDate] = useState<Date | undefined>(startDate);
    const [formData, setFormData] = useState({
        title: event.title,
        eventType: event.event_type || "練習",
        startTime: format(startDate, "HH:mm"),
        endTime: endDate ? format(endDate, "HH:mm") : "",
        location: event.location || "",
        locationUrl: event.location_url || "",
        description: event.description || "",
        scheduledAt: initialScheduledAt, // ★追加
    });

    const eventTypes = teamConfig || ['練習', '試合', 'その他'];

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            const submitData = new FormData();
            submitData.set("id", event.id);
            submitData.set("title", formData.title);
            submitData.set("eventType", formData.eventType);
            submitData.set("location", formData.location);
            submitData.set("locationUrl", formData.locationUrl);
            submitData.set("description", formData.description);
            // ★追加: 予約日時 (空文字なら削除したいが、updateEvent側で処理が必要)
            // ここでは値をそのまま送ります。サーバー側で null ハンドリングするか、
            // 「現在時刻」を入れて即時公開にする運用にします。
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

            await updateEvent(submitData);
            setOpen(false);
            toast.success("イベントを更新しました");
        } catch (error) {
            toast.error("更新に失敗しました");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleLocationSelect = (locId: string) => {
        const loc = locationTemplates.find(l => l.id === locId);
        if (loc) {
            setFormData(prev => ({
                ...prev,
                location: loc.name,
                locationUrl: loc.url || ""
            }));
        }
    };
    const handleInsertDesc = (content: string) => {
        setFormData(prev => ({
            ...prev,
            description: prev.description ? `${prev.description}\n${content}` : content
        }));
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="ghost" size="icon" className="text-slate-400 hover:text-primary hover:bg-slate-50">
                    <Edit className="h-5 w-5" />
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>イベント編集</DialogTitle>
                    <DialogDescription>イベントの内容を修正します。</DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-6 py-4">

                    <div className="space-y-4">
                        <div className="space-y-2">
                            <Label>日付</Label>
                            <Popover>
                                <PopoverTrigger asChild>
                                    <Button variant="outline" className={cn("w-full justify-start text-left font-normal rounded-xl h-10", !date && "text-muted-foreground")}>
                                        <CalendarIcon className="mr-2 h-4 w-4" />
                                        {date ? format(date, "yyyy/MM/dd (E)", { locale: ja }) : "日付を選択"}
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-0">
                                    <Calendar mode="single" selected={date} onSelect={setDate} initialFocus />
                                </PopoverContent>
                            </Popover>
                        </div>
                        <div className="flex gap-2">
                            <div className="space-y-2 flex-1">
                                <Label>開始</Label>
                                <Input type="time" value={formData.startTime} onChange={e => setFormData({ ...formData, startTime: e.target.value })} required className="rounded-xl h-10" />
                            </div>
                            <div className="space-y-2 flex-1">
                                <Label>終了 (任意)</Label>
                                <Input type="time" value={formData.endTime} onChange={e => setFormData({ ...formData, endTime: e.target.value })} className="rounded-xl h-10" />
                            </div>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label>属性</Label>
                        <Select value={formData.eventType} onValueChange={v => setFormData({ ...formData, eventType: v })}>
                            <SelectTrigger className="rounded-xl h-10"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                {eventTypes.map((t) => (<SelectItem key={t} value={t}>{t}</SelectItem>))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-2">
                        <Label>タイトル</Label>
                        <Input value={formData.title} onChange={e => setFormData({ ...formData, title: e.target.value })} required className="rounded-xl h-10 font-bold" />
                    </div>

                    <div className="space-y-2">
                        <div className="flex justify-between items-center">
                            <Label>場所</Label>
                            {locationTemplates.length > 0 && (
                                <Select onValueChange={handleLocationSelect}>
                                    <SelectTrigger className="h-6 w-[140px] text-xs rounded-lg"><SelectValue placeholder="登録場所から選択" /></SelectTrigger>
                                    <SelectContent>{locationTemplates.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}</SelectContent>
                                </Select>
                            )}
                        </div>
                        <Input placeholder="場所名" value={formData.location} onChange={e => setFormData({ ...formData, location: e.target.value })} className="rounded-xl h-10" />
                        <div className="relative pt-1">
                            <MapPin className="absolute left-2 top-3.5 h-4 w-4 text-gray-400" />
                            <Input className="pl-8 rounded-xl h-10" placeholder="Google Maps URL (任意)" value={formData.locationUrl} onChange={e => setFormData({ ...formData, locationUrl: e.target.value })} />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label>詳細</Label>
                        <Textarea value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })} className="min-h-[100px] rounded-xl" />
                        {descriptionTemplates.length > 0 && (
                            <div className="flex flex-wrap gap-2 pt-1">
                                {descriptionTemplates.map(d => (
                                    <Button key={d.id} type="button" variant="outline" size="sm" className="h-6 text-[10px] px-2" onClick={() => handleInsertDesc(d.content)}>
                                        <Plus className="h-3 w-3 mr-1" /> {d.title}
                                    </Button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* ★追加: 予約投稿日時 */}
                    <div className="space-y-2 pt-2 border-t">
                        <Label className="flex items-center gap-2 text-slate-700"><CalendarClock className="h-4 w-4" /> 予約投稿日時</Label>
                        <Input
                            type="datetime-local"
                            className="rounded-xl h-10 w-full sm:w-auto"
                            value={formData.scheduledAt}
                            onChange={e => setFormData({ ...formData, scheduledAt: e.target.value })}
                        />
                        <p className="text-[10px] text-slate-400">設定しない（空欄の）場合は即時公開扱いになります。</p>
                    </div>

                    <DialogFooter>
                        <Button type="submit" disabled={isSubmitting} className="w-full h-12 rounded-xl bg-primary hover:bg-primary/90 font-bold shadow-soft">
                            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} 更新する
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}