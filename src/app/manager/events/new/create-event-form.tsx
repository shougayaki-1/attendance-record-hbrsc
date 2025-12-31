"use client";

import { useState, useEffect } from "react";
import { createEvent } from "@/app/teams/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format, nextDay, Day } from "date-fns";
import { ja } from "date-fns/locale";
import { CalendarIcon, Loader2, MapPin, Copy, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
// ★修正: DEFAULT_GRADE_CONFIG と GradeConfig をインポート
import { DEFAULT_GRADE_CONFIG, GradeConfig } from "@/lib/grade-logic";
import { MarkdownEditor } from "@/components/markdown-editor";

// ★修正: grade_config 型を追加
type TeamType = {
    id: string;
    name: string;
    category: "school" | "general";
    event_type_config?: string[];
    default_event_template_id?: string | null;
    grade_config?: GradeConfig[]; // 追加
};

type EventTemplateType = {
    id: string;
    name: string;
    title: string;
    event_type?: string;
    start_time: string | null;
    end_time?: string | null;
    location: string | null;
    description: string | null;
    target_weekday?: number | null;
    team_id: string;
};

type LocationTemplateType = {
    id: string;
    name: string;
    url: string | null;
    team_id: string;
};

type DescTemplateType = {
    id: string;
    title: string;
    content: string;
    team_id: string;
};

type Props = {
    teams: TeamType[];
    eventTemplates: EventTemplateType[];
    locationTemplates: LocationTemplateType[];
    descTemplates: DescTemplateType[];
};

export function CreateEventForm({ teams, eventTemplates, locationTemplates, descTemplates }: Props) {
    const [selectedTeamId, setSelectedTeamId] = useState<string>(teams[0]?.id || "");
    const [date, setDate] = useState<Date | undefined>(new Date());
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");

    const currentTeam = teams.find(t => t.id === selectedTeamId);
    const eventTypes = currentTeam?.event_type_config || ['練習', '試合', 'その他'];

    // ★追加: 現在のチームの学年設定を取得 (フォールバック付)
    const gradeOptions = currentTeam?.grade_config || DEFAULT_GRADE_CONFIG;

    const myEventTemplates = eventTemplates.filter(t => t.team_id === selectedTeamId);
    const myLocTemplates = locationTemplates.filter(t => t.team_id === selectedTeamId);
    const myDescTemplates = descTemplates.filter(t => t.team_id === selectedTeamId);

    // ... (以下、Stateやロジックは変更なし)
    const [formData, setFormData] = useState({
        title: "",
        eventType: eventTypes[0],
        startTime: "09:00",
        endTime: "",
        location: "",
        locationUrl: "",
        description: ""
    });

    const [isTitleManuallyEdited, setIsTitleManuallyEdited] = useState(false);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    useEffect(() => {
        if (!currentTeam) return;
        const defaultTplId = currentTeam.default_event_template_id;
        if (defaultTplId) {
            const tpl = eventTemplates.find(t => t.id === defaultTplId);
            if (tpl) {
                setSelectedTemplateId(tpl.id);
                if (tpl.target_weekday !== null && tpl.target_weekday !== undefined) {
                    const today = new Date();
                    setDate(nextDay(today, tpl.target_weekday as Day));
                }
                setFormData(prev => ({
                    ...prev,
                    title: tpl.title,
                    eventType: tpl.event_type || (currentTeam.event_type_config?.[0] || '練習'),
                    startTime: tpl.start_time?.slice(0, 5) || "09:00",
                    endTime: tpl.end_time?.slice(0, 5) || "",
                    location: tpl.location || "",
                    locationUrl: "",
                    description: tpl.description || ""
                }));
                setIsTitleManuallyEdited(false);
            }
        } else {
            setSelectedTemplateId("");
            setFormData(prev => ({
                ...prev,
                eventType: currentTeam.event_type_config?.[0] || '練習'
            }));
            setIsTitleManuallyEdited(false);
        }
    }, [selectedTeamId, currentTeam, eventTemplates]);

    useEffect(() => {
        if (!date || isTitleManuallyEdited) return;
        const dateStr = format(date, "M/d", { locale: ja });
        const typeStr = formData.eventType;
        setFormData(prev => ({ ...prev, title: `${dateStr} ${typeStr}` }));
    }, [date, formData.eventType, isTitleManuallyEdited]);

    const handleTemplateSelect = (tplId: string) => {
        setSelectedTemplateId(tplId);
        const tpl = myEventTemplates.find(t => t.id === tplId);
        if (!tpl) return;
        if (tpl.target_weekday !== null && tpl.target_weekday !== undefined) {
            const today = new Date();
            setDate(nextDay(today, tpl.target_weekday as Day));
        }
        setFormData({
            title: tpl.title,
            eventType: tpl.event_type || eventTypes[0],
            startTime: tpl.start_time?.slice(0, 5) || "09:00",
            endTime: tpl.end_time?.slice(0, 5) || "",
            location: tpl.location || "",
            locationUrl: "",
            description: tpl.description || ""
        });
        setIsTitleManuallyEdited(false);
    };

    const handleLocationSelect = (locId: string) => {
        const loc = myLocTemplates.find(l => l.id === locId);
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

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            const submitData = new FormData();
            submitData.set("teamId", selectedTeamId);
            submitData.set("title", formData.title);
            submitData.set("eventType", formData.eventType);
            submitData.set("location", formData.location);
            submitData.set("locationUrl", formData.locationUrl);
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

            const formEl = e.currentTarget;
            const grades = formEl.querySelectorAll('input[name="gradeOffsets"]:checked');
            grades.forEach((g: any) => submitData.append("gradeOffsets", g.value));

            await createEvent(submitData);
        } catch {
            alert("エラーが発生しました");
            setIsSubmitting(false);
        }
    };

    return (
        <form onSubmit={handleSubmit}>
            <Card className="mb-8">
                <CardHeader>
                    <CardTitle>イベント作成</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">

                    <div className="space-y-2">
                        <Label>チーム</Label>
                        <Select value={selectedTeamId} onValueChange={setSelectedTeamId}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>{teams.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
                        </Select>
                    </div>

                    {myEventTemplates.length > 0 && (
                        <div className="bg-slate-50 p-3 rounded border border-dashed flex items-center gap-2">
                            <Copy className="h-4 w-4 text-blue-600" />
                            <Select value={selectedTemplateId} onValueChange={handleTemplateSelect}>
                                <SelectTrigger className="bg-white h-8 text-xs w-[250px]">
                                    <SelectValue placeholder="テンプレートから読み込む" />
                                </SelectTrigger>
                                <SelectContent>
                                    {myEventTemplates.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                    )}

                    <div className="space-y-6">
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
                                    <PopoverContent className="w-auto p-0"><Calendar mode="single" selected={date} onSelect={setDate} initialFocus /></PopoverContent>
                                </Popover>
                            </div>

                            <div className="flex gap-4">
                                <div className="space-y-2 flex-1">
                                    <Label>開始</Label>
                                    <Input type="time" value={formData.startTime} onChange={handleInputChange} name="startTime" required />
                                </div>
                                <div className="space-y-2 flex-1">
                                    <Label>終了 (任意)</Label>
                                    <Input type="time" value={formData.endTime} onChange={handleInputChange} name="endTime" />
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
                                name="title"
                                value={formData.title}
                                onChange={e => {
                                    setFormData({ ...formData, title: e.target.value });
                                    setIsTitleManuallyEdited(true);
                                }}
                                required
                            />
                        </div>

                        <div className="space-y-2">
                            <div className="flex justify-between">
                                <Label>場所</Label>
                                {myLocTemplates.length > 0 && (
                                    <Select onValueChange={handleLocationSelect}>
                                        <SelectTrigger className="h-6 text-[10px] w-[120px]"><SelectValue placeholder="場所を選択" /></SelectTrigger>
                                        <SelectContent>{myLocTemplates.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}</SelectContent>
                                    </Select>
                                )}
                            </div>
                            <Input placeholder="場所名" name="location" value={formData.location} onChange={handleInputChange} />
                            <div className="relative pt-1">
                                <MapPin className="absolute left-2 top-3.5 h-4 w-4 text-gray-400" />
                                <Input className="pl-8" placeholder="Google Maps URL (任意)" name="locationUrl" value={formData.locationUrl} onChange={handleInputChange} />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label>詳細</Label>
                            <MarkdownEditor
                                name="description"
                                value={formData.description}
                                onChange={handleInputChange}
                                className="min-h-[150px]"
                                placeholder="持ち物: お弁当など..."
                            />

                            {myDescTemplates.length > 0 && (
                                <div className="flex flex-wrap gap-2 pt-2">
                                    {myDescTemplates.map(d => (
                                        <Button key={d.id} type="button" variant="outline" size="sm" className="h-6 text-xs" onClick={() => handleInsertDesc(d.content)}>
                                            <Plus className="h-3 w-3 mr-1" /> {d.title}
                                        </Button>
                                    ))}
                                </div>
                            )}
                        </div>

                        {currentTeam?.category === "school" && (
                            <div className="space-y-2 pt-2 border-t">
                                <Label>対象学年 (未選択＝全員)</Label>
                                <div className="grid grid-cols-3 gap-2 border p-2 rounded text-sm">
                                    {/* ★修正: gradeOptions (チーム設定) を使用 */}
                                    {gradeOptions.map((opt) => (
                                        <div key={opt.offset} className="flex items-center space-x-2">
                                            <Checkbox id={`g-${opt.offset}`} name="gradeOffsets" value={opt.offset.toString()} />
                                            <Label htmlFor={`g-${opt.offset}`} className="font-normal cursor-pointer">{opt.label}</Label>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </CardContent>
                <CardFooter className="justify-end bg-slate-50 p-4">
                    <Button type="submit" disabled={isSubmitting} className="w-[200px]">
                        {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} 作成する
                    </Button>
                </CardFooter>
            </Card>
        </form>
    );
}