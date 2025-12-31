"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
    upsertEventTemplate, deleteEventTemplate,
    upsertLocationTemplate, deleteLocationTemplate,
    upsertDescriptionTemplate, deleteDescriptionTemplate,
    updateTeamConfig
} from "./actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Trash2, Edit2, MapPin, AlignLeft, ExternalLink, Copy, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { DEFAULT_GRADE_CONFIG, GradeConfig, GRADE_PRESETS } from "@/lib/grade-logic";
import { ImageUpload } from "@/components/image-upload";

// --- サブコンポーネント: 学年設定エディタ ---
function GradeConfigEditor({
    defaultValue,
    defaultStartMonth,
    onChangeConfig,
    onChangeStartMonth
}: {
    defaultValue: GradeConfig[],
    defaultStartMonth: number,
    onChangeConfig: (val: GradeConfig[]) => void,
    onChangeStartMonth: (val: number) => void
}) {
    const [grades, setGrades] = useState<GradeConfig[]>(defaultValue);
    const [startMonth, setStartMonth] = useState(defaultStartMonth);

    const applyPreset = (key: string) => {
        const preset = GRADE_PRESETS[key];
        if (preset) {
            if (confirm(`「${preset.label}」の設定を適用しますか？\n現在の設定は上書きされます。`)) {
                setGrades(preset.config);
                setStartMonth(preset.startMonth);
                onChangeConfig(preset.config);
                onChangeStartMonth(preset.startMonth);
            }
        }
    };

    const addGrade = () => {
        const maxOffset = Math.max(...grades.map(g => g.offset), -1);
        const newGrades = [...grades, { label: "新規", offset: maxOffset + 1 }];
        setGrades(newGrades);
        onChangeConfig(newGrades);
    };

    const removeGrade = (index: number) => {
        const newGrades = grades.filter((_, i) => i !== index);
        setGrades(newGrades);
        onChangeConfig(newGrades);
    };

    const updateGrade = (index: number, key: keyof GradeConfig, val: string | number) => {
        const newGrades = [...grades];
        // @ts-ignore
        newGrades[index] = { ...newGrades[index], [key]: val };
        setGrades(newGrades);
        onChangeConfig(newGrades);
    };

    return (
        <div className="space-y-4 border p-4 rounded-md bg-slate-50">
            <div className="space-y-2">
                <Label className="text-xs text-gray-500">プリセットから一括設定</Label>
                <div className="flex flex-wrap gap-2">
                    {Object.entries(GRADE_PRESETS).map(([key, preset]) => (
                        <Button key={key} type="button" variant="outline" size="sm" onClick={() => applyPreset(key)} className="text-xs">
                            {preset.label}
                        </Button>
                    ))}
                </div>
            </div>
            <div className="border-t my-4" />
            <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                    <Label>年度切り替わり月</Label>
                    <Select
                        value={startMonth.toString()}
                        onValueChange={(v) => { setStartMonth(parseInt(v)); onChangeStartMonth(parseInt(v)); }}
                    >
                        <SelectTrigger className="w-[80px] h-8 bg-white"><SelectValue /></SelectTrigger>
                        <SelectContent>
                            {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
                                <SelectItem key={m} value={m.toString()}>{m}月</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                <Button type="button" size="sm" variant="ghost" onClick={addGrade} className="text-blue-600"><Plus className="h-3 w-3 mr-1" />行を追加</Button>
            </div>
            <div className="space-y-2">
                {grades.map((g, i) => (
                    <div key={i} className="flex items-center gap-2">
                        <Input
                            value={g.label}
                            onChange={(e) => updateGrade(i, "label", e.target.value)}
                            className="h-8 text-sm bg-white"
                            placeholder="名称"
                        />
                        <div className="flex items-center gap-1 w-[130px] shrink-0">
                            <span className="text-xs text-gray-500">あと</span>
                            <Input
                                type="number"
                                value={g.offset}
                                onChange={(e) => updateGrade(i, "offset", parseInt(e.target.value))}
                                className="h-8 text-sm w-16 bg-white"
                            />
                            <span className="text-xs text-gray-500">年で卒業</span>
                        </div>
                        <Button type="button" size="icon" variant="ghost" className="h-8 w-8 text-red-400" onClick={() => removeGrade(i)}>
                            <Trash2 className="h-4 w-4" />
                        </Button>
                    </div>
                ))}
            </div>
            <div className="text-[10px] text-gray-400 bg-white p-2 rounded border">
                <strong>設定のヒント:</strong><br />
                ・「あと0年」＝ 今年度が最終学年（例: 小6, 中3, 高3）<br />
                ・「あと1年」＝ その1つ下の学年（例: 小5, 中2）<br />
                年度が替わると自動的に全員の持ち年数が減り、学年表示が繰り上がります。
            </div>
        </div>
    );
}

// --- メインコンポーネント ---

type Props = {
    teams: {
        id: string;
        name: string;
        event_type_config: string[];
        default_event_template_id?: string | null;
        grade_config?: GradeConfig[];
        fiscal_year_start_month?: number;
        base_graduation_age?: number;
        logo_url?: string | null;
    }[];
    eventTemplates: any[];
    locationTemplates: any[];
    descTemplates: any[];
};

export function TemplatesClient({ teams, eventTemplates, locationTemplates, descTemplates }: Props) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const currentTeamId = searchParams.get("teamId") || "";

    const currentTeam = teams.find(t => t.id === currentTeamId);
    const eventTypes = currentTeam?.event_type_config || ['練習', '試合', 'その他'];

    const [editItem, setEditItem] = useState<any>(null);
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [activeTab, setActiveTab] = useState("event");

    const [gradeConfigState, setGradeConfigState] = useState<GradeConfig[]>([]);
    const [startMonthState, setStartMonthState] = useState(4);
    const [baseAgeState, setBaseAgeState] = useState(12);
    const [logoUrl, setLogoUrl] = useState("");

    useEffect(() => {
        if (currentTeam) {
            setGradeConfigState(currentTeam.grade_config || DEFAULT_GRADE_CONFIG);
            setStartMonthState(currentTeam.fiscal_year_start_month || 4);
            setBaseAgeState(currentTeam.base_graduation_age || 12);
            setLogoUrl(currentTeam.logo_url || "");
        }
    }, [currentTeam]);

    const [eventFormData, setEventFormData] = useState({
        name: "",
        title: "",
        event_type: "",
        start_time: "",
        end_time: "",
        target_weekday: "none",
        location: "",
        description: ""
    });

    const handleTeamChange = (val: string) => router.push(`/admin/templates?teamId=${val}`);

    const handleDelete = async (id: string, name: string, action: (id: string) => Promise<void>) => {
        if (confirm(`「${name}」を削除しますか？`)) await action(id);
    };

    const handleSubmitConfig = async (formData: FormData) => {
        try {
            await updateTeamConfig(formData);
            alert("設定を保存しました");
        } catch (e) {
            alert("保存に失敗しました");
        }
    };

    const openCreateDialog = () => {
        setEditItem(null);
        setEventFormData({
            name: "",
            title: "",
            event_type: eventTypes[0],
            start_time: "",
            end_time: "",
            target_weekday: "none",
            location: "",
            description: ""
        });
        setIsDialogOpen(true);
    };

    const openEditDialog = (item: any) => {
        setEditItem(item);
        setEventFormData({
            name: item.name,
            title: item.title,
            event_type: item.event_type || eventTypes[0],
            start_time: item.start_time || "",
            end_time: item.end_time || "",
            target_weekday: item.target_weekday !== null ? item.target_weekday.toString() : "none",
            location: item.location || "",
            description: item.description || ""
        });
        setIsDialogOpen(true);
    };

    const handleLocationSelect = (locId: string) => {
        const loc = locationTemplates.find(l => l.id === locId);
        if (loc) {
            setEventFormData(prev => ({ ...prev, location: loc.name }));
        }
    };

    const handleInsertDesc = (text: string) => {
        setEventFormData(prev => ({
            ...prev,
            description: prev.description ? `${prev.description}\n${text}` : text
        }));
    };

    if (!currentTeamId) {
        return (
            <div className="bg-white p-6 rounded-lg border shadow-sm space-y-4">
                <Label>管理するチームを選択</Label>
                <Select onValueChange={handleTeamChange}>
                    <SelectTrigger><SelectValue placeholder="チームを選択" /></SelectTrigger>
                    <SelectContent>{teams.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
                </Select>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="bg-white p-4 rounded-lg border shadow-sm flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-gray-500">Selected Team:</span>
                    <span className="font-bold">{currentTeam?.name}</span>
                </div>
                <Button variant="outline" size="sm" onClick={() => router.push("/admin/templates")}>変更</Button>
            </div>

            <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList className="grid w-full grid-cols-4">
                    <TabsTrigger value="event">イベント雛形</TabsTrigger>
                    <TabsTrigger value="location">場所リスト</TabsTrigger>
                    <TabsTrigger value="desc">定型文</TabsTrigger>
                    <TabsTrigger value="config">設定</TabsTrigger>
                </TabsList>

                <TabsContent value="event" className="space-y-4">
                    <Button onClick={openCreateDialog} className="w-full gap-2">
                        <Plus className="h-4 w-4" /> 新規テンプレート作成
                    </Button>
                    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                        <DialogContent className="max-h-[90vh] overflow-y-auto">
                            <DialogHeader>
                                <DialogTitle>{editItem ? "テンプレート編集" : "新規作成"}</DialogTitle>
                            </DialogHeader>
                            <form action={async (fd) => { await upsertEventTemplate(fd); setIsDialogOpen(false); }} className="space-y-4 py-2">
                                <input type="hidden" name="teamId" value={currentTeamId} />
                                <input type="hidden" name="id" value={editItem?.id || ""} />

                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label>管理名</Label>
                                        <Input name="name" value={eventFormData.name} onChange={e => setEventFormData({ ...eventFormData, name: e.target.value })} placeholder="例: 土曜練習" required />
                                    </div>
                                    <div className="space-y-2">
                                        <Label>属性</Label>
                                        <Select name="event_type" value={eventFormData.event_type} onValueChange={v => setEventFormData({ ...eventFormData, event_type: v })}>
                                            <SelectTrigger><SelectValue /></SelectTrigger>
                                            <SelectContent>{eventTypes.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                                        </Select>
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <Label>イベント名</Label>
                                    <Input name="title" value={eventFormData.title} onChange={e => setEventFormData({ ...eventFormData, title: e.target.value })} placeholder="例: 合同練習" required />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label>開始時間</Label>
                                        <Input name="start_time" type="time" value={eventFormData.start_time} onChange={e => setEventFormData({ ...eventFormData, start_time: e.target.value })} />
                                    </div>
                                    <div className="space-y-2">
                                        <Label>終了時間</Label>
                                        <Input name="end_time" type="time" value={eventFormData.end_time} onChange={e => setEventFormData({ ...eventFormData, end_time: e.target.value })} />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <Label>直近の日付指定 (任意)</Label>
                                    <Select name="target_weekday" value={eventFormData.target_weekday} onValueChange={v => setEventFormData({ ...eventFormData, target_weekday: v })}>
                                        <SelectTrigger><SelectValue placeholder="指定なし" /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="none">指定なし</SelectItem>
                                            {["日", "月", "火", "水", "木", "金", "土"].map((d, i) => (
                                                <SelectItem key={i} value={i.toString()}>次の{d}曜日</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <p className="text-[10px] text-gray-400">イベント作成時、自動で直近の曜日の日付をセットします</p>
                                </div>
                                <div className="space-y-2">
                                    <div className="flex justify-between items-center">
                                        <Label>場所</Label>
                                        {locationTemplates.length > 0 && (
                                            <Select onValueChange={handleLocationSelect}>
                                                <SelectTrigger className="h-6 w-[140px] text-xs"><SelectValue placeholder="登録場所から選択" /></SelectTrigger>
                                                <SelectContent>{locationTemplates.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}</SelectContent>
                                            </Select>
                                        )}
                                    </div>
                                    <Input name="location" value={eventFormData.location} onChange={e => setEventFormData({ ...eventFormData, location: e.target.value })} />
                                </div>
                                <div className="space-y-2">
                                    <Label>詳細</Label>
                                    <Textarea name="description" value={eventFormData.description} onChange={e => setEventFormData({ ...eventFormData, description: e.target.value })} className="min-h-[100px]" />
                                    {descTemplates.length > 0 && (
                                        <div className="flex flex-wrap gap-2 pt-1">
                                            {descTemplates.map(d => (
                                                <Button key={d.id} type="button" variant="outline" size="sm" className="h-6 text-[10px] px-2" onClick={() => handleInsertDesc(d.content)}>
                                                    <Plus className="h-3 w-3 mr-1" /> {d.title}
                                                </Button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                <Button type="submit" className="w-full">保存</Button>
                            </form>
                        </DialogContent>
                    </Dialog>

                    <div className="grid gap-4 md:grid-cols-2">
                        {eventTemplates.map(t => (
                            <Card key={t.id} className="relative group">
                                <CardHeader className="pb-2 flex flex-row justify-between items-start">
                                    <div>
                                        <CardTitle className="text-base">{t.name}</CardTitle>
                                        <CardDescription>{t.title} ({t.event_type})</CardDescription>
                                    </div>
                                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition">
                                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEditDialog(t)}><Edit2 className="h-4 w-4" /></Button>
                                        <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500" onClick={() => handleDelete(t.id, t.name, deleteEventTemplate)}><Trash2 className="h-4 w-4" /></Button>
                                    </div>
                                </CardHeader>
                                <CardContent className="text-sm text-gray-500">
                                    <div className="flex flex-col gap-1">
                                        {t.target_weekday !== null && <Badge variant="outline" className="w-fit">次の{["日", "月", "火", "水", "木", "金", "土"][t.target_weekday]}曜日</Badge>}
                                        {t.start_time && (<div className="flex items-center gap-1"><Clock className="h-3 w-3" />{t.start_time.slice(0, 5)} {t.end_time ? `~ ${t.end_time.slice(0, 5)}` : ""}</div>)}
                                        {t.location && (<div className="flex items-center gap-1"><MapPin className="h-3 w-3" />{t.location}</div>)}
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </TabsContent>

                <TabsContent value="location" className="space-y-4">
                    <div className="border p-4 rounded-md bg-white">
                        <h3 className="font-bold mb-4 text-sm">新しい場所を追加</h3>
                        <form action={upsertLocationTemplate} className="flex flex-col sm:flex-row gap-2 items-end">
                            <input type="hidden" name="teamId" value={currentTeamId} />
                            <div className="space-y-1 flex-1 w-full">
                                <Label>場所名</Label>
                                <Input name="name" placeholder="市民グラウンド" required />
                            </div>
                            <div className="space-y-1 flex-1 w-full">
                                <Label>Google Maps URL (任意)</Label>
                                <Input name="url" placeholder="https://maps.google.com/..." />
                            </div>
                            <Button type="submit" className="w-full sm:w-auto"><Plus className="h-4 w-4" /></Button>
                        </form>
                    </div>
                    <div className="grid gap-2">
                        {locationTemplates.map(l => (
                            <div key={l.id} className="flex justify-between items-center p-3 bg-white border rounded-md">
                                <div className="flex items-center gap-2">
                                    <MapPin className="h-4 w-4 text-orange-500" />
                                    <span className="font-bold text-sm">{l.name}</span>
                                    {l.url && <a href={l.url} target="_blank" className="text-blue-500"><ExternalLink className="h-3 w-3" /></a>}
                                </div>
                                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleDelete(l.id, l.name, deleteLocationTemplate)}><Trash2 className="h-4 w-4 text-gray-400" /></Button>
                            </div>
                        ))}
                    </div>
                </TabsContent>

                <TabsContent value="desc" className="space-y-4">
                    <div className="border p-4 rounded-md bg-white">
                        <h3 className="font-bold mb-4 text-sm">新しい定型文を追加</h3>
                        <form action={upsertDescriptionTemplate} className="space-y-4">
                            <input type="hidden" name="teamId" value={currentTeamId} />
                            <div className="space-y-1">
                                <Label>ボタン表示名</Label>
                                <Input name="title" placeholder="例: 雨天時の注意" required />
                            </div>
                            <div className="space-y-1">
                                <Label>挿入される文章</Label>
                                <Textarea name="content" placeholder="雨天の場合は中止となります..." required />
                            </div>
                            <Button type="submit" className="w-full">追加</Button>
                        </form>
                    </div>
                    <div className="grid gap-2">
                        {descTemplates.map(d => (
                            <div key={d.id} className="p-3 bg-white border rounded-md group relative">
                                <div className="flex justify-between items-center mb-1">
                                    <Badge variant="secondary">{d.title}</Badge>
                                    <Button variant="ghost" size="icon" className="h-6 w-6 absolute top-2 right-2" onClick={() => handleDelete(d.id, d.title, deleteDescriptionTemplate)}><Trash2 className="h-3 w-3 text-gray-400" /></Button>
                                </div>
                                <p className="text-xs text-gray-500 line-clamp-2 mt-2">{d.content}</p>
                            </div>
                        ))}
                    </div>
                </TabsContent>

                <TabsContent value="config" className="space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>チーム設定</CardTitle>
                            <CardDescription>イベント作成時のデフォルト値などを設定します</CardDescription>
                        </CardHeader>
                        <form action={handleSubmitConfig}>
                            <CardContent className="space-y-6">
                                <input type="hidden" name="teamId" value={currentTeamId} />

                                <div className="space-y-2">
                                    <Label>チームロゴ</Label>
                                    <input type="hidden" name="logo_url" value={logoUrl} />
                                    <ImageUpload
                                        currentUrl={logoUrl}
                                        onUploadComplete={setLogoUrl}
                                        folder="teams"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label>デフォルトのイベントテンプレート</Label>
                                    <Select name="default_event_template_id" defaultValue={currentTeam?.default_event_template_id || "none"}>
                                        <SelectTrigger><SelectValue placeholder="指定なし" /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="none">指定なし</SelectItem>
                                            {eventTemplates.map(t => (<SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>))}
                                        </SelectContent>
                                    </Select>
                                    <p className="text-[10px] text-gray-400">イベント作成画面を開いたときに、このテンプレートが自動的に適用されます。</p>
                                </div>

                                <div className="space-y-2">
                                    <Label>卒業基準年齢 (CSVインポート計算用)</Label>
                                    <Select name="base_graduation_age" value={baseAgeState.toString()} onValueChange={(v) => setBaseAgeState(parseInt(v))}>
                                        <SelectTrigger><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="6">6歳 (幼稚園・保育園卒)</SelectItem>
                                            <SelectItem value="12">12歳 (小学校卒)</SelectItem>
                                            <SelectItem value="15">15歳 (中学校卒)</SelectItem>
                                            <SelectItem value="18">18歳 (高校卒)</SelectItem>
                                            <SelectItem value="22">22歳 (大学卒)</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <p className="text-[10px] text-gray-400">生年月日からの自動計算で、「何歳の年度」を卒業年度として登録するか設定します。</p>
                                </div>

                                <input type="hidden" name="grade_config" value={JSON.stringify(gradeConfigState)} />
                                <input type="hidden" name="fiscal_year_start_month" value={startMonthState} />
                                <GradeConfigEditor
                                    key={currentTeamId}
                                    defaultValue={currentTeam?.grade_config || DEFAULT_GRADE_CONFIG}
                                    defaultStartMonth={currentTeam?.fiscal_year_start_month || 4}
                                    onChangeConfig={setGradeConfigState}
                                    onChangeStartMonth={setStartMonthState}
                                />

                                <div className="space-y-2">
                                    <Label>イベント属性の選択肢 (改行区切り)</Label>
                                    <Textarea name="event_type_config" defaultValue={eventTypes.join("\n")} rows={6} />
                                </div>
                            </CardContent>
                            <CardFooter><Button type="submit">設定を保存</Button></CardFooter>
                        </form>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
}