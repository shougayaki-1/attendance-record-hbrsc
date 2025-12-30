"use client";

import { useState } from "react";
import { updateEvent } from "../actions";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
    DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Edit, Loader2, CalendarIcon, MapPin, Plus } from "lucide-react";
import { format } from "date-fns";
import { ja } from "date-fns/locale";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";

type Props = {
    event: any;
    teamConfig: string[] | null;
    locationTemplates: any[];
    descriptionTemplates: any[];
};

export function EditEventDialog({ event, teamConfig, locationTemplates, descriptionTemplates }: Props) {
    const [open, setOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // 初期値
    const startDate = new Date(event.start_at);
    const endDate = event.end_at ? new Date(event.end_at) : null;

    // State管理
    const [date, setDate] = useState<Date | undefined>(startDate);
    const [formData, setFormData] = useState({
        title: event.title,
        eventType: event.event_type || "練習",
        startTime: format(startDate, "HH:mm"),
        endTime: endDate ? format(endDate, "HH:mm") : "",
        location: event.location || "",
        locationUrl: event.location_url || "",
        description: event.description || "",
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
            submitData.set("locationUrl", formData.locationUrl); // updateEvent側で対応が必要(後述)
            submitData.set("description", formData.description);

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
        } catch (error) {
            alert("更新に失敗しました");
        } finally {
            setIsSubmitting(false);
        }
    };

    // 場所テンプレート選択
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

    // 定型文挿入
    const handleInsertDesc = (content: string) => {
        setFormData(prev => ({
            ...prev,
            description: prev.description ? `${prev.description}\n${content}` : content
        }));
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="ghost" size="icon">
                    <Edit className="h-5 w-5 text-gray-500" />
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>イベント編集</DialogTitle>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-6 py-4">

                    {/* 日時設定エリア */}
                    <div className="space-y-4">
                        <div className="space-y-2">
                            <Label>日付</Label>
                            <Popover>
                                <PopoverTrigger asChild>
                                    <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !date && "text-muted-foreground")}>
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
                                <Input type="time" value={formData.startTime} onChange={e => setFormData({ ...formData, startTime: e.target.value })} required />
                            </div>
                            <div className="space-y-2 flex-1">
                                <Label>終了 (任意)</Label>
                                <Input type="time" value={formData.endTime} onChange={e => setFormData({ ...formData, endTime: e.target.value })} />
                            </div>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label>属性</Label>
                        <Select value={formData.eventType} onValueChange={v => setFormData({ ...formData, eventType: v })}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                                {eventTypes.map((t) => (
                                    <SelectItem key={t} value={t}>{t}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-2">
                        <Label>タイトル</Label>
                        <Input
                            value={formData.title}
                            onChange={e => setFormData({ ...formData, title: e.target.value })}
                            required
                        />
                    </div>

                    {/* 場所設定エリア */}
                    <div className="space-y-2">
                        <div className="flex justify-between items-center">
                            <Label>場所</Label>
                            {locationTemplates.length > 0 && (
                                <Select onValueChange={handleLocationSelect}>
                                    <SelectTrigger className="h-6 w-[140px] text-xs"><SelectValue placeholder="登録場所から選択" /></SelectTrigger>
                                    <SelectContent>
                                        {locationTemplates.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            )}
                        </div>
                        <Input placeholder="場所名" value={formData.location} onChange={e => setFormData({ ...formData, location: e.target.value })} />
                        <div className="relative">
                            <MapPin className="absolute left-2 top-2.5 h-4 w-4 text-gray-400" />
                            <Input className="pl-8" placeholder="Google Maps URL (任意)" value={formData.locationUrl} onChange={e => setFormData({ ...formData, locationUrl: e.target.value })} />
                        </div>
                    </div>

                    {/* 詳細設定エリア */}
                    <div className="space-y-2">
                        <Label>詳細</Label>
                        <Textarea
                            value={formData.description}
                            onChange={e => setFormData({ ...formData, description: e.target.value })}
                            className="min-h-[100px]"
                        />
                        {descriptionTemplates.length > 0 && (
                            <div className="flex flex-wrap gap-2 pt-1">
                                {descriptionTemplates.map(d => (
                                    <Button
                                        key={d.id}
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        className="h-6 text-[10px] px-2"
                                        onClick={() => handleInsertDesc(d.content)}
                                    >
                                        <Plus className="h-3 w-3 mr-1" /> {d.title}
                                    </Button>
                                ))}
                            </div>
                        )}
                    </div>

                    <DialogFooter>
                        <Button type="submit" disabled={isSubmitting}>
                            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            更新する
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}