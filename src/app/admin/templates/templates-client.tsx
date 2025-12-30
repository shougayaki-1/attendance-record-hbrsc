"use client";

import { useState } from "react";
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

type Props = {
    // default_event_template_id を追加
    teams: { id: string; name: string; event_type_config: string[]; default_event_template_id?: string | null }[];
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

    // ★追加: イベントテンプレート編集用フォームステート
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

    // 新規作成ボタン
    const openCreateDialog = () => {
        setEditItem(null);
        // フォーム初期化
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

    // 編集ボタン
    const openEditDialog = (item: any) => {
        setEditItem(item);
        // フォームに既存値をセット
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

    // ★追加: 場所テンプレート選択時の処理
    const handleLocationSelect = (locId: string) => {
        const loc = locationTemplates.find(l => l.id === locId);
        if (loc) {
            setEventFormData(prev => ({ ...prev, location: loc.name }));
        }
    };

    // ★追加: 定型文挿入時の処理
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
            {/* チーム選択バー */}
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

                {/* 1. イベントテンプレート */}
                <TabsContent value="event" className="space-y-4">

                    <Button onClick={openCreateDialog} className="w-full gap-2">
                        <Plus className="h-4 w-4" /> 新規テンプレート作成
                    </Button>

                    {/* 編集・新規作成用ダイアログ */}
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
                                        <Input
                                            name="name"
                                            value={eventFormData.name}
                                            onChange={e => setEventFormData({ ...eventFormData, name: e.target.value })}
                                            placeholder="例: 土曜練習"
                                            required
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label>属性</Label>
                                        <Select
                                            name="event_type"
                                            value={eventFormData.event_type}
                                            onValueChange={v => setEventFormData({ ...eventFormData, event_type: v })}
                                        >
                                            <SelectTrigger><SelectValue /></SelectTrigger>
                                            <SelectContent>{eventTypes.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                                        </Select>
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <Label>イベント名</Label>
                                    <Input
                                        name="title"
                                        value={eventFormData.title}
                                        onChange={e => setEventFormData({ ...eventFormData, title: e.target.value })}
                                        placeholder="例: 合同練習"
                                        required
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label>開始時間</Label>
                                        <Input
                                            name="start_time"
                                            type="time"
                                            value={eventFormData.start_time}
                                            onChange={e => setEventFormData({ ...eventFormData, start_time: e.target.value })}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label>終了時間</Label>
                                        <Input
                                            name="end_time"
                                            type="time"
                                            value={eventFormData.end_time}
                                            onChange={e => setEventFormData({ ...eventFormData, end_time: e.target.value })}
                                        />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <Label>直近の日付指定 (任意)</Label>
                                    <Select
                                        name="target_weekday"
                                        value={eventFormData.target_weekday}
                                        onValueChange={v => setEventFormData({ ...eventFormData, target_weekday: v })}
                                    >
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
                                        {/* ★追加: 場所テンプレート選択 */}
                                        {locationTemplates.length > 0 && (
                                            <Select onValueChange={handleLocationSelect}>
                                                <SelectTrigger className="h-6 w-[140px] text-xs"><SelectValue placeholder="登録場所から選択" /></SelectTrigger>
                                                <SelectContent>
                                                    {locationTemplates.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                        )}
                                    </div>
                                    <Input
                                        name="location"
                                        value={eventFormData.location}
                                        onChange={e => setEventFormData({ ...eventFormData, location: e.target.value })}
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label>詳細</Label>
                                    <Textarea
                                        name="description"
                                        value={eventFormData.description}
                                        onChange={e => setEventFormData({ ...eventFormData, description: e.target.value })}
                                        className="min-h-[100px]"
                                    />
                                    {/* ★追加: 定型文ボタン */}
                                    {descTemplates.length > 0 && (
                                        <div className="flex flex-wrap gap-2 pt-1">
                                            {descTemplates.map(d => (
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
                                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEditDialog(t)}>
                                            <Edit2 className="h-4 w-4" />
                                        </Button>
                                        <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500" onClick={() => handleDelete(t.id, t.name, deleteEventTemplate)}>
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                </CardHeader>
                                <CardContent className="text-sm text-gray-500">
                                    <div className="flex flex-col gap-1">
                                        {t.target_weekday !== null && <Badge variant="outline" className="w-fit">次の{["日", "月", "火", "水", "木", "金", "土"][t.target_weekday]}曜日</Badge>}
                                        {t.start_time && (
                                            <div className="flex items-center gap-1">
                                                <Clock className="h-3 w-3" />
                                                {t.start_time.slice(0, 5)} {t.end_time ? `~ ${t.end_time.slice(0, 5)}` : ""}
                                            </div>
                                        )}
                                        {t.location && (
                                            <div className="flex items-center gap-1">
                                                <MapPin className="h-3 w-3" />
                                                {t.location}
                                            </div>
                                        )}
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </TabsContent>

                {/* 2. 場所テンプレート (変更なし) */}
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
                                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleDelete(l.id, l.name, deleteLocationTemplate)}>
                                    <Trash2 className="h-4 w-4 text-gray-400" />
                                </Button>
                            </div>
                        ))}
                    </div>
                </TabsContent>

                {/* 3. 定型文テンプレート (変更なし) */}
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
                                    <Button variant="ghost" size="icon" className="h-6 w-6 absolute top-2 right-2" onClick={() => handleDelete(d.id, d.title, deleteDescriptionTemplate)}>
                                        <Trash2 className="h-3 w-3 text-gray-400" />
                                    </Button>
                                </div>
                                <p className="text-xs text-gray-500 line-clamp-2 mt-2">{d.content}</p>
                            </div>
                        ))}
                    </div>
                </TabsContent>

                {/* 4. 設定 */}
                <TabsContent value="config" className="space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>チーム設定</CardTitle>
                            <CardDescription>イベント作成時のデフォルト値などを設定します</CardDescription>
                        </CardHeader>
                        {/* ★修正: action={handleSubmitConfig} に変更 */}
                        <form action={handleSubmitConfig}>
                            <CardContent className="space-y-6">
                                <input type="hidden" name="teamId" value={currentTeamId} />

                                {/* デフォルトテンプレート選択 */}
                                <div className="space-y-2">
                                    <Label>デフォルトのイベントテンプレート</Label>
                                    <Select
                                        name="default_event_template_id"
                                        // nullの場合は "none" をセット
                                        defaultValue={currentTeam?.default_event_template_id || "none"}
                                    >
                                        <SelectTrigger><SelectValue placeholder="指定なし" /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="none">指定なし</SelectItem>
                                            {eventTemplates.map(t => (
                                                <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <p className="text-[10px] text-gray-400">
                                        イベント作成画面を開いたときに、このテンプレートが自動的に適用されます。
                                    </p>
                                </div>

                                {/* イベント属性 */}
                                <div className="space-y-2">
                                    <Label>イベント属性の選択肢 (改行区切り)</Label>
                                    <Textarea
                                        name="event_type_config"
                                        // 配列がない場合のフォールバックを追加
                                        defaultValue={eventTypes?.join("\n") || "練習\n試合\nその他"}
                                        rows={6}
                                    />
                                </div>
                            </CardContent>
                            <CardFooter>
                                <Button type="submit">設定を保存</Button>
                            </CardFooter>
                        </form>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
}