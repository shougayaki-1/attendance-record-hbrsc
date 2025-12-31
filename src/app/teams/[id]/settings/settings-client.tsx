"use client";

import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MapPin, FileText, Settings as SettingsIcon, Save, ExternalLink, Trash2, AlertTriangle, Loader2, Bell } from "lucide-react";
import {
    updateTeamConfig,
    upsertLocationTemplate,
    upsertDescriptionTemplate,
    deleteLocationTemplate,
    deleteDescriptionTemplate,
    // ★追加: お知らせテンプレート用アクション
    upsertAnnouncementTemplate,
    deleteAnnouncementTemplate
} from "@/actions/template-actions";
import { deleteTeam } from "@/actions/team-actions";
import { ImageUpload } from "@/components/image-upload";

// Propsに announcementTemplates を追加
export function SettingsClient({ team, eventTemplates, locationTemplates, descTemplates, announcementTemplates }: any) {
    const [activeTab, setActiveTab] = useState("general");
    const [logoUrl, setLogoUrl] = useState(team.logo_url || "");
    const [isDeleting, setIsDeleting] = useState(false);

    const handleConfigSave = async (formData: FormData) => {
        await updateTeamConfig(formData);
        alert("設定を保存しました");
    };

    const handleDeleteTeam = async () => {
        if (!confirm("【警告】\n本当にチームを削除しますか？\n\n・全てのメンバー、イベント、記録データが完全に削除されます。\n・この操作は取り消せません。")) return;
        if (!confirm("本当に削除してよろしいですか？")) return;

        setIsDeleting(true);
        try {
            await deleteTeam(team.id);
        } catch (e: any) {
            alert(e.message || "削除に失敗しました");
            setIsDeleting(false);
        }
    };

    return (
        <div className="max-w-4xl mx-auto pb-20">
            <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
                <TabsList className="bg-white p-1 rounded-xl border border-slate-100 shadow-sm w-full justify-start h-auto flex-wrap">
                    <TabsTrigger value="general" className="rounded-lg data-[state=active]:bg-primary-light data-[state=active]:text-primary py-2.5 px-4 gap-2">
                        <SettingsIcon className="h-4 w-4" /> 基本設定
                    </TabsTrigger>
                    <TabsTrigger value="locations" className="rounded-lg data-[state=active]:bg-primary-light data-[state=active]:text-primary py-2.5 px-4 gap-2">
                        <MapPin className="h-4 w-4" /> 場所リスト
                    </TabsTrigger>
                    <TabsTrigger value="templates" className="rounded-lg data-[state=active]:bg-primary-light data-[state=active]:text-primary py-2.5 px-4 gap-2">
                        <FileText className="h-4 w-4" /> 定型文
                    </TabsTrigger>
                    {/* ★追加: お知らせ定型文タブ */}
                    <TabsTrigger value="announcement-templates" className="rounded-lg data-[state=active]:bg-primary-light data-[state=active]:text-primary py-2.5 px-4 gap-2">
                        <Bell className="h-4 w-4" /> お知らせ定型文
                    </TabsTrigger>
                </TabsList>

                {/* --- 基本設定 --- */}
                <TabsContent value="general" className="space-y-8">
                    <Card className="shadow-soft border-0 rounded-2xl">
                        <CardHeader>
                            <CardTitle>チーム設定</CardTitle>
                            <CardDescription>チームの基本情報やデフォルト値を設定します。</CardDescription>
                        </CardHeader>
                        <form action={handleConfigSave}>
                            <input type="hidden" name="teamId" value={team.id} />
                            <CardContent className="space-y-6">
                                <div className="space-y-2">
                                    <Label>チームロゴ</Label>
                                    <input type="hidden" name="logo_url" value={logoUrl} />
                                    <ImageUpload currentUrl={logoUrl} onUploadComplete={setLogoUrl} folder="teams" />
                                </div>
                                <div className="space-y-2">
                                    <Label>チーム名</Label>
                                    <Input name="name" defaultValue={team.name} required className="rounded-xl h-10 font-bold" />
                                </div>
                                <div className="space-y-2">
                                    <Label>イベント属性 (改行区切り)</Label>
                                    <Textarea
                                        name="event_type_config"
                                        defaultValue={team.event_type_config?.join("\n") || "練習\n試合"}
                                        className="rounded-xl border-slate-200 focus:ring-primary"
                                        rows={5}
                                    />
                                    <p className="text-xs text-slate-400">イベント作成時に選択できる種類です。</p>
                                </div>
                            </CardContent>
                            <CardFooter className="bg-slate-50 rounded-b-2xl p-4 flex justify-end">
                                <Button type="submit" className="rounded-xl bg-primary hover:bg-primary/90 font-bold">
                                    <Save className="mr-2 h-4 w-4" /> 保存する
                                </Button>
                            </CardFooter>
                        </form>
                    </Card>

                    {/* Danger Zone */}
                    <Card className="border border-red-100 bg-red-50/30 rounded-2xl shadow-none">
                        <CardHeader>
                            <div className="flex items-center gap-2 text-red-600">
                                <AlertTriangle className="h-5 w-5" />
                                <CardTitle className="text-lg">Danger Zone</CardTitle>
                            </div>
                            <CardDescription>この操作は取り消すことができません。</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <p className="text-sm text-slate-600">
                                チーム「<strong>{team.name}</strong>」を削除すると、所属メンバー、スケジュール、過去の出欠記録など、すべてのデータが永久に失われます。
                            </p>
                        </CardContent>
                        <CardFooter className="flex justify-end p-4 border-t border-red-100">
                            <Button variant="destructive" onClick={handleDeleteTeam} disabled={isDeleting} className="rounded-xl font-bold bg-red-600 hover:bg-red-700">
                                {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                チームを削除する
                            </Button>
                        </CardFooter>
                    </Card>
                </TabsContent>

                {/* --- 場所リスト --- */}
                <TabsContent value="locations">
                    <div className="grid gap-6">
                        <Card className="shadow-soft border-0 rounded-2xl">
                            <CardHeader><CardTitle>新しい場所を追加</CardTitle></CardHeader>
                            <CardContent>
                                <form action={upsertLocationTemplate} className="flex gap-4 items-end">
                                    <input type="hidden" name="teamId" value={team.id} />
                                    <div className="flex-1 space-y-2">
                                        <Label>場所名</Label>
                                        <Input name="name" required placeholder="市民グラウンド" className="rounded-xl" />
                                    </div>
                                    <div className="flex-1 space-y-2">
                                        <Label>地図URL (任意)</Label>
                                        <Input name="url" placeholder="https://maps.google..." className="rounded-xl" />
                                    </div>
                                    <Button type="submit" className="rounded-xl bg-primary hover:bg-primary/90">追加</Button>
                                </form>
                            </CardContent>
                        </Card>
                        <div className="space-y-2">
                            {locationTemplates.map((l: any) => (
                                <div key={l.id} className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm flex justify-between items-center">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-orange-50 rounded-lg text-orange-500"><MapPin className="h-5 w-5" /></div>
                                        <div className="flex flex-col">
                                            <span className="font-bold text-slate-700">{l.name}</span>
                                            {l.url && <a href={l.url} target="_blank" className="text-xs text-blue-500 flex items-center gap-1"><ExternalLink className="h-3 w-3" />地図を開く</a>}
                                        </div>
                                    </div>
                                    <Button variant="ghost" size="sm" onClick={() => { if (confirm("削除しますか？")) deleteLocationTemplate(l.id); }} className="text-red-400 hover:text-red-500 hover:bg-red-50">
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                </div>
                            ))}
                        </div>
                    </div>
                </TabsContent>

                {/* --- 定型文 (イベント詳細用) --- */}
                <TabsContent value="templates">
                    <div className="grid gap-6">
                        <Card className="shadow-soft border-0 rounded-2xl">
                            <CardHeader><CardTitle>新しい定型文を追加</CardTitle></CardHeader>
                            <CardContent>
                                <form action={upsertDescriptionTemplate} className="space-y-4">
                                    <input type="hidden" name="teamId" value={team.id} />
                                    <div className="space-y-2">
                                        <Label>タイトル (ボタン名)</Label>
                                        <Input name="title" required placeholder="例: 雨天時" className="rounded-xl" />
                                    </div>
                                    <div className="space-y-2">
                                        <Label>内容</Label>
                                        <Textarea name="content" required placeholder="雨天の場合は中止となります..." className="rounded-xl" />
                                    </div>
                                    <div className="flex justify-end">
                                        <Button type="submit" className="rounded-xl bg-primary hover:bg-primary/90">追加</Button>
                                    </div>
                                </form>
                            </CardContent>
                        </Card>
                        <div className="space-y-2">
                            {descTemplates.map((d: any) => (
                                <div key={d.id} className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                                    <div className="flex justify-between items-center mb-2">
                                        <span className="font-bold text-slate-700">{d.title}</span>
                                        <Button variant="ghost" size="sm" onClick={() => { if (confirm("削除しますか？")) deleteDescriptionTemplate(d.id); }} className="text-red-400 hover:text-red-500 hover:bg-red-50">
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                    <p className="text-sm text-slate-500 bg-slate-50 p-2 rounded-lg">{d.content}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </TabsContent>

                {/* --- お知らせ定型文 (新規追加) --- */}
                <TabsContent value="announcement-templates">
                    <div className="grid gap-6">
                        <Card className="shadow-soft border-0 rounded-2xl">
                            <CardHeader>
                                <CardTitle>お知らせ定型文を追加</CardTitle>
                                <CardDescription>お知らせ作成時に読み込める雛形です。</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <form action={upsertAnnouncementTemplate} className="space-y-4">
                                    <input type="hidden" name="teamId" value={team.id} />
                                    <div className="space-y-2">
                                        <Label>タイトル</Label>
                                        <Input name="title" required placeholder="例: 月間予定の共有" className="rounded-xl" />
                                    </div>
                                    <div className="space-y-2">
                                        <Label>本文</Label>
                                        <Textarea name="content" required placeholder="今月の予定を共有します..." className="rounded-xl" />
                                    </div>
                                    <div className="flex justify-end">
                                        <Button type="submit" className="rounded-xl bg-primary hover:bg-primary/90">追加</Button>
                                    </div>
                                </form>
                            </CardContent>
                        </Card>
                        <div className="space-y-2">
                            {announcementTemplates?.map((t: any) => (
                                <div key={t.id} className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                                    <div className="flex justify-between items-center mb-1">
                                        <span className="font-bold text-slate-700">{t.title}</span>
                                        <Button variant="ghost" size="sm" onClick={() => { if (confirm("削除しますか？")) deleteAnnouncementTemplate(t.id); }} className="text-red-400 hover:text-red-500 hover:bg-red-50">
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                    <p className="text-xs text-slate-500 line-clamp-2">{t.content}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </TabsContent>
            </Tabs>
        </div>
    );
}