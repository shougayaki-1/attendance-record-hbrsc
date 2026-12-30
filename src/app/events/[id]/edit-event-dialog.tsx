"use client";

import { useState } from "react";
import { updateEvent, deleteEvent } from "@/actions/event-actions";
import { Button } from "@/components/ui/button";
import {
    Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Edit, Loader2, MapPin, Plus, CalendarClock, Trash2, X, Clock } from "lucide-react";
import { format } from "date-fns";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Checkbox } from "@/components/ui/checkbox";
import { DEFAULT_GRADE_CONFIG, getCurrentFiscalYear, GradeConfig } from "@/lib/grade-logic";
import { parseTimeString } from "@/lib/attendance-utils";
import { useConfirm } from "@/components/confirm-dialog";
import { VALIDATION } from "@/lib/messages";
import { FormError } from "@/components/ui/form-error";
import { Event, Team, LocationTemplate, DescriptionTemplate, AttachmentFile } from "@/types/app";
import { FileUpload } from "@/components/ui/file-upload";
import { Switch } from "@/components/ui/switch";
import { LocationPickerDialog, type LocationValue } from "@/components/lazy-location-picker";

type Props = {
    event: Event;
    teamConfig: string[] | null;
    locationTemplates: LocationTemplate[];
    descriptionTemplates: DescriptionTemplate[];
    team: Pick<Team, 'fiscal_year_start_month' | 'fiscal_year_start_day' | 'grade_config' | 'category'>;
};

const toLocalISOString = (date: Date) => {
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export function EditEventDialog({ event, teamConfig, locationTemplates, descriptionTemplates, team }: Props) {
    const router = useRouter();
    const confirm = useConfirm();
    const [open, setOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [errors, setErrors] = useState<Record<string, string[]>>({});

    const startDate = new Date(event.start_at);
    const endDate = event.end_at ? new Date(event.end_at) : null;

    const initialScheduledAt = event.scheduled_at ? toLocalISOString(new Date(event.scheduled_at)) : "";

    const initialDeadline = event.response_deadline ? toLocalISOString(new Date(event.response_deadline)) : "";
    const initialAttachments: AttachmentFile[] = event.attachments ? (event.attachments as any) : []; // eslint-disable-line @typescript-eslint/no-explicit-any

    const [dateStr, setDateStr] = useState<string>(format(startDate, "yyyy-MM-dd"));

    const fMonth = team?.fiscal_year_start_month || 4;
    const fDay = team?.fiscal_year_start_day || 1;
    const currentFY = getCurrentFiscalYear(fMonth, fDay);

    const initialGradeOffsets = (event.target_grad_years || []).map((gy: number) => (gy - currentFY).toString());

    const [formData, setFormData] = useState({
        title: event.title,
        eventType: event.event_type || "練習",
        startTime: format(startDate, "HH:mm"),
        endTime: endDate ? format(endDate, "HH:mm") : "",
        location: event.location || "",
        locationUrl: event.location_url || "",
        locationAddress: event.location_address || "",
        locationLatitude: event.location_latitude ?? null as number | null,
        locationLongitude: event.location_longitude ?? null as number | null,
        description: event.description || "",
        scheduledAt: initialScheduledAt,
        gradeOffsets: initialGradeOffsets as string[],
        responseDeadline: initialDeadline,
        allowLateAnswer: event.allow_late_answer || false,
    });

    const [attachments, setAttachments] = useState<AttachmentFile[]>(initialAttachments);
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

    const eventTypes = teamConfig || ['練習', '試合', 'その他'];
    const gradeOptions = (team.grade_config as unknown as GradeConfig[]) || DEFAULT_GRADE_CONFIG;

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setIsSubmitting(true);
        setErrors({});

        try {
            const submitData = new FormData();
            submitData.set("id", event.id);
            submitData.set("title", formData.title);
            submitData.set("eventType", formData.eventType);
            submitData.set("location", formData.location);
            submitData.set("locationUrl", formData.locationUrl);
            submitData.set("locationAddress", formData.locationAddress);
            if (formData.locationLatitude !== null) submitData.set("locationLatitude", String(formData.locationLatitude));
            if (formData.locationLongitude !== null) submitData.set("locationLongitude", String(formData.locationLongitude));
            submitData.set("description", formData.description);

            if (formData.scheduledAt) submitData.set("scheduledAt", new Date(formData.scheduledAt).toISOString());
            if (formData.responseDeadline) submitData.set("responseDeadline", new Date(formData.responseDeadline).toISOString());
            submitData.set("allowLateAnswer", String(formData.allowLateAnswer));
            submitData.set("attachments", JSON.stringify(attachments));

            if (dateStr) {
                const startDateTime = new Date(dateStr);
                const timeStr = formData.startTime || "00:00";
                const start = parseTimeString(timeStr);
                startDateTime.setHours(start.hours, start.minutes);
                submitData.set("startAt", startDateTime.toISOString());

                if (formData.endTime) {
                    const endDateTime = new Date(dateStr);
                    const end = parseTimeString(formData.endTime);
                    endDateTime.setHours(end.hours, end.minutes);
                    submitData.set("endAt", endDateTime.toISOString());
                }
            } else {
                setErrors({ startAt: [VALIDATION.DATE_REQUIRED_INPUT] });
                setIsSubmitting(false);
                return;
            }

            formData.gradeOffsets.forEach(g => submitData.append("gradeOffsets", g));

            const res = await updateEvent(submitData);

            if (res?.error || res?.fieldErrors) {
                if (res.fieldErrors) setErrors(res.fieldErrors);
                if (res.error) toast.error(res.error);
                setIsSubmitting(false);
            } else {
                toast.success("イベントを更新しました");
                setOpen(false);
                setIsSubmitting(false);
                router.refresh();
            }
        } catch (error) { // eslint-disable-line @typescript-eslint/no-unused-vars
            toast.error("更新に失敗しました");
            setIsSubmitting(false);
        }
    };

    const handleDelete = async () => {
        if (!(await confirm({
            title: "イベントの削除",
            description: "このイベントを削除しますか？\nこの操作は取り消せません。",
            confirmText: "削除する",
            variant: "destructive",
        }))) return;
        setIsDeleting(true);
        try {
            await deleteEvent(event.id);
            setOpen(false);
            toast.success("イベントを削除しました");
        } catch (error) { // eslint-disable-line @typescript-eslint/no-unused-vars
            toast.error("削除に失敗しました");
            setIsDeleting(false);
        }
    };

    const handleLocationSelect = (locId: string) => {
        const loc = locationTemplates.find(l => l.id === locId);
        if (loc) {
            setFormData(prev => ({
                ...prev,
                location: loc.name,
                locationUrl: loc.url || "",
                locationAddress: loc.address ?? "",
                locationLatitude: loc.latitude ?? null,
                locationLongitude: loc.longitude ?? null,
            }));
        }
    };
    const handleInsertDesc = (content: string) => {
        setFormData(prev => ({ ...prev, description: prev.description ? `${prev.description}\n${content}` : content }));
    };

    const handleGradeChange = (offset: string, checked: boolean) => {
        setFormData(prev => {
            const newOffsets = checked
                ? [...prev.gradeOffsets, offset]
                : prev.gradeOffsets.filter(o => o !== offset);
            return { ...prev, gradeOffsets: newOffsets };
        });
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="ghost" size="icon" className="text-slate-400 hover:text-primary hover:bg-slate-50">
                    <Edit className="h-5 w-5" />
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px] w-full max-w-[95vw] max-h-[90vh] overflow-y-auto p-4 sm:p-6 rounded-2xl">
                <DialogHeader>
                    <DialogTitle>イベント編集</DialogTitle>
                    <DialogDescription>イベントの内容を修正します。</DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-6 py-4 w-full">
                    <div className="space-y-4">
                        <div className="space-y-2">
                            <Label>日付</Label>
                            <Input
                                type="date"
                                value={dateStr}
                                onChange={(e) => setDateStr(e.target.value)}
                                required
                                className={cn("rounded-xl h-10 w-full block bg-white", errors.startAt && "border-red-300")}
                            />
                            <FormError messages={errors.startAt} />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>開始 (任意)</Label>
                                <Input type="time" value={formData.startTime} onChange={e => setFormData({ ...formData, startTime: e.target.value })} className="rounded-xl h-10 w-full" />
                            </div>
                            <div className="space-y-2">
                                <Label>終了 (任意)</Label>
                                <Input type="time" value={formData.endTime} onChange={e => setFormData({ ...formData, endTime: e.target.value })} className="rounded-xl h-10 w-full" />
                            </div>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label>属性</Label>
                        <Select value={formData.eventType} onValueChange={v => setFormData({ ...formData, eventType: v })}>
                            <SelectTrigger className="rounded-xl h-10"><SelectValue /></SelectTrigger>
                            <SelectContent>{eventTypes.map((t: any) => (<SelectItem key={t} value={t}>{t}</SelectItem>))}</SelectContent> {/* eslint-disable-line @typescript-eslint/no-explicit-any */}
                        </Select>
                    </div>

                    <div className="space-y-2">
                        <Label>タイトル</Label>
                        <Input
                            value={formData.title}
                            onChange={e => setFormData({ ...formData, title: e.target.value })}
                            required
                            className={cn("rounded-xl h-10 font-bold w-full", errors.title && "border-red-300")}
                        />
                        <FormError messages={errors.title} />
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
                        <div className="flex gap-2 w-full">
                            <Input
                                placeholder="場所名"
                                value={formData.location}
                                onChange={e => setFormData({ ...formData, location: e.target.value })}
                                className={cn("rounded-xl h-10 w-full", errors.location && "border-red-300")}
                            />
                        </div>
                        <div className="flex items-center gap-2 pt-1">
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
                        <div className="relative pt-1">
                            <MapPin className="absolute left-2 top-3.5 h-4 w-4 text-gray-400" />
                            <Input
                                className={cn("pl-8 rounded-xl h-10 w-full text-sm", errors.locationUrl && "border-red-300")}
                                placeholder="Google Maps URL (任意)"
                                value={formData.locationUrl}
                                onChange={e => setFormData({ ...formData, locationUrl: e.target.value })}
                            />
                        </div>
                    </div>
                    <LocationPickerDialog
                        value={locationValue}
                        onChange={applyLocationValue}
                        open={mapOpen}
                        onOpenChange={setMapOpen}
                    />

                    <div className="space-y-2">
                        <Label>詳細</Label>
                        <Textarea
                            value={formData.description}
                            onChange={e => setFormData({ ...formData, description: e.target.value })}
                            className={cn("min-h-[100px] rounded-xl w-full", errors.description && "border-red-300")}
                        />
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

                    <div className="space-y-2 pt-2 border-t">
                        <Label>添付ファイル</Label>
                        <FileUpload
                            teamId={event.team_id}
                            files={attachments}
                            onChange={setAttachments}
                        />
                    </div>

                    <div className="space-y-2 pt-2 border-t w-full overflow-hidden">
                        <Label className="flex items-center gap-2 text-slate-700 font-bold">
                            <Clock className="h-4 w-4 text-red-500" /> 回答期限 (任意)
                        </Label>
                        <div className="flex gap-2 items-center w-full">
                            <Input
                                type="datetime-local"
                                value={formData.responseDeadline}
                                onChange={(e) => setFormData({ ...formData, responseDeadline: e.target.value })}
                                className="rounded-xl h-10 flex-1 min-w-0 bg-white"
                            />
                            {formData.responseDeadline && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="h-10 w-10 shrink-0 rounded-xl bg-white border border-slate-200"
                                    onClick={() => {
                                        setFormData({ ...formData, responseDeadline: "", allowLateAnswer: false });
                                    }}
                                >
                                    <X className="h-5 w-5" />
                                </Button>
                            )}
                        </div>

                        <div className={cn("flex items-center gap-2 mt-2 transition-opacity", !formData.responseDeadline && "opacity-50")}>
                            <Switch
                                checked={formData.allowLateAnswer}
                                onCheckedChange={c => setFormData({ ...formData, allowLateAnswer: c })}
                                id="edit-allow-late"
                                disabled={!formData.responseDeadline}
                            />
                            <Label htmlFor="edit-allow-late" className="font-normal text-xs text-slate-600 cursor-pointer">
                                期限後の回答を受け付ける
                            </Label>
                        </div>
                    </div>

                    <div className="space-y-2 pt-2 border-t">
                        <Label>対象学年（未選択なら全員）</Label>
                        <div className="grid grid-cols-3 gap-2 p-3 bg-slate-50 rounded-2xl border">
                            {gradeOptions.map((opt: any) => ( // eslint-disable-line @typescript-eslint/no-explicit-any
                                <div key={opt.offset} className="flex items-center gap-2">
                                    <Checkbox
                                        id={`edit-g-${opt.offset}`}
                                        checked={formData.gradeOffsets.includes(opt.offset.toString())}
                                        onCheckedChange={(c) => handleGradeChange(opt.offset.toString(), !!c)}
                                        className="rounded-md"
                                    />
                                    <Label htmlFor={`edit-g-${opt.offset}`} className="text-xs font-medium cursor-pointer">{opt.label}</Label>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="space-y-2 pt-2 border-t w-full overflow-hidden">
                        <Label className="flex items-center gap-2 text-slate-700"><CalendarClock className="h-4 w-4" /> 予約投稿日時</Label>
                        <div className="flex gap-2 items-center w-full">
                            <Input
                                type="datetime-local"
                                className={cn("rounded-xl h-10 flex-1 min-w-0 bg-white", errors.scheduledAt && "border-red-300")}
                                value={formData.scheduledAt}
                                onChange={e => setFormData({ ...formData, scheduledAt: e.target.value })}
                            />
                            {formData.scheduledAt && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="h-10 w-10 shrink-0 rounded-xl bg-white border border-slate-200"
                                    onClick={() => setFormData({ ...formData, scheduledAt: "" })}
                                >
                                    <X className="h-5 w-5" />
                                </Button>
                            )}
                        </div>
                        <FormError messages={errors.scheduledAt} />
                    </div>

                    <DialogFooter className="flex items-center justify-between gap-2 sm:justify-between">
                        <Button type="button" variant="ghost" onClick={handleDelete} disabled={isDeleting || isSubmitting} className="text-red-500 hover:text-red-600 hover:bg-red-50 rounded-xl">
                            {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4 mr-1" />} 削除
                        </Button>
                        <Button type="submit" disabled={isSubmitting || isDeleting} className="h-12 rounded-xl bg-primary hover:bg-primary/90 font-bold shadow-soft px-8">
                            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} 更新する
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}