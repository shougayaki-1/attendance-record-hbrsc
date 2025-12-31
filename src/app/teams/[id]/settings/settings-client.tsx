"use client";

import { useState, useEffect } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MapPin, FileText, Settings as SettingsIcon, Save, ExternalLink, Trash2, AlertTriangle, Loader2, Bell, Plus } from "lucide-react";
import {
    updateTeamConfig,
    upsertLocationTemplate,
    upsertDescriptionTemplate,
    deleteLocationTemplate,
    deleteDescriptionTemplate,
    upsertAnnouncementTemplate,
    deleteAnnouncementTemplate
} from "@/actions/template-actions";
import { deleteTeam } from "@/actions/team-actions";
import { ImageUpload } from "@/components/image-upload";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useMediaQuery } from "@/hooks/use-media-query";
import { toast } from "sonner";
import { Role } from "@/lib/permissions"; // ★追加

// userRoleを追加
export function SettingsClient({ team, eventTemplates = [], locationTemplates = [], descTemplates = [], announcementTemplates = [], userRole }: any & { userRole: Role }) {
    const [activeTab, setActiveTab] = useState("general");
    const [logoUrl, setLogoUrl] = useState(team.logo_url || "");
    const [isDeleting, setIsDeleting] = useState(false);

    const isDesktop = useMediaQuery("(min-width: 1024px)");

    const [mounted, setMounted] = useState(false);
    useEffect(() => setMounted(true), []);

    if (!mounted) return null;

    const handleConfigSave = async (formData: FormData) => {
        try {
            await updateTeamConfig(formData);
            toast.success("設定を保存しました");
        } catch {
            toast.error("保存に失敗しました");
        }
    };

    const handleDeleteTeam = async () => {
        if (!confirm("本当に削除しますか？この操作は取り消せません。")) return;

        setIsDeleting(true);
        try {
            await deleteTeam(team.id);
            toast.success("チームを削除しました");
        } catch (e: any) {
            toast.error(e.message || "削除に失敗しました");
            setIsDeleting(false);
        }
    };

    // --- 共通パーツ ---
    const AddButton = ({ label, icon: Icon, children }: any) => (
        <Sheet>
            <SheetTrigger asChild>
                <Button className="w-full h-12 rounded-xl bg-primary hover:bg-primary/90 font-bold shadow-soft mb-4">
                    <Icon className="mr-2 h-5 w-5" /> {label}
                </Button>
            </SheetTrigger>
            <SheetContent side="bottom" className="rounded-t-2xl p-6 h-[85vh] overflow-y-auto">
                <SheetHeader className="mb-6 text-left">
                    <SheetTitle className="flex items-center gap-2">
                        <Icon className="h-5 w-5 text-primary" /> {label}
                    </SheetTitle>
                </SheetHeader>
                {children}
            </SheetContent>
        </Sheet>
    );

    const ListItem = ({ title, subtitle, icon: Icon, onDelete }: any) => (
        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-3 overflow-hidden">
                <div className="p-2.5 bg-primary/10 rounded-lg text-primary flex-shrink-0">
                    <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                    <p className="font-bold text-slate-800 text-sm truncate">{title}</p>
                    {subtitle && <p className="text-xs text-slate-500 truncate">{subtitle}</p>}
                </div>
            </div>
            <Button variant="ghost" size="icon" onClick={onDelete} className="text-slate-400 hover:text-red-500 hover:bg-red-50 flex-shrink-0">
                <Trash2 className="h-5 w-5" />
            </Button>
        </div>
    );

    const wrapAction = async (action: any, formData: FormData) => {
        try {
            await action(formData);
            toast.success("完了しました");
        } catch {
            toast.error("エラーが発生しました");
        }
    };

    return (
        <div className="max-w-4xl mx-auto pb-24 px-4 md:px-0">
            <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">

                <div className="sticky top-0 z-10 bg-[#F8F9FA] pt-2 pb-2 -mx-4 px-4 md:static md:mx-0 md:p-0 md:bg-transparent">
                    <TabsList className="flex w-full md:w-auto overflow-x-auto no-scrollbar gap-2 bg-transparent h-auto p-0 justify-start">
                        {[
                            { id: "general", label: "基本設定", icon: SettingsIcon },
                            { id: "locations", label: "場所", icon: MapPin },
                            { id: "templates", label: "定型文", icon: FileText },
                            { id: "announcement-templates", label: "お知らせ", icon: Bell },
                        ].map((tab) => (
                            <TabsTrigger
                                key={tab.id}
                                value={tab.id}
                                className="rounded-full border border-slate-200 bg-white data-[state=active]:bg-primary data-[state=active]:text-white data-[state=active]:border-primary py-2.5 px-4 flex-shrink-0 shadow-sm text-xs font-bold transition-all"
                            >
                                <tab.icon className="mr-1.5 h-4 w-4" /> {tab.label}
                            </TabsTrigger>
                        ))}
                    </TabsList>
                </div>

                {/* --- 基本設定 --- */}
                <TabsContent value="general" className="space-y-6">
                    <Card className="border-0 shadow-none bg-transparent md:bg-white md:shadow-soft md:rounded-2xl">
                        <form action={handleConfigSave}>
                            <input type="hidden" name="teamId" value={team.id} />
                            <CardContent className="space-y-6 p-0 md:p-6">
                                <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm space-y-4">
                                    <Label className="text-base font-bold">チームロゴ</Label>
                                    <input type="hidden" name="logo_url" value={logoUrl} />
                                    <ImageUpload currentUrl={logoUrl} onUploadComplete={setLogoUrl} folder="teams" />
                                </div>

                                <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm space-y-4">
                                    <div className="space-y-2">
                                        <Label className="text-base font-bold">チーム名</Label>
                                        <Input name="name" defaultValue={team.name} required className="h-12 rounded-xl text-lg font-bold" />
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-base font-bold">イベント属性</Label>
                                        <Textarea
                                            name="event_type_config"
                                            defaultValue={team.event_type_config?.join("\n") || "練習\n試合"}
                                            className="rounded-xl text-base"
                                            rows={5}
                                        />
                                        <p className="text-xs text-slate-400">改行区切りで入力してください。</p>
                                    </div>
                                </div>
                            </CardContent>
                            <CardFooter className="p-0 md:p-6 md:pt-0 mt-6 md:mt-0 flex justify-end">
                                <Button type="submit" className="w-full md:w-auto h-12 rounded-xl bg-primary hover:bg-primary/90 font-bold shadow-md text-base">
                                    <Save className="mr-2 h-5 w-5" /> 設定を保存
                                </Button>
                            </CardFooter>
                        </form>
                    </Card>

                    {/* ★修正: チーム削除はOwnerのみ表示 */}
                    {userRole === 'owner' && (
                        <div className="pt-8">
                            <button
                                onClick={handleDeleteTeam}
                                disabled={isDeleting}
                                className="w-full py-4 text-red-500 text-sm font-bold bg-red-50 rounded-xl hover:bg-red-100 transition-colors flex items-center justify-center gap-2"
                            >
                                {isDeleting ? <Loader2 className="animate-spin h-4 w-4" /> : <Trash2 className="h-4 w-4" />}
                                このチームを削除する
                            </button>
                        </div>
                    )}
                </TabsContent>

                {/* --- 場所リスト --- */}
                <TabsContent value="locations">
                    <AddButton label="新しい場所を追加" icon={Plus}>
                        <form action={(fd) => wrapAction(upsertLocationTemplate, fd)} className="space-y-4">
                            <input type="hidden" name="teamId" value={team.id} />
                            <div className="space-y-2">
                                <Label>場所名</Label>
                                <Input name="name" required placeholder="市民グラウンド" className="h-12 rounded-xl" />
                            </div>
                            <div className="space-y-2">
                                <Label>地図URL (任意)</Label>
                                <Input name="url" placeholder="https://maps.google..." className="h-12 rounded-xl" />
                            </div>
                            <Button type="submit" className="w-full h-12 rounded-xl bg-primary font-bold mt-4">保存する</Button>
                        </form>
                    </AddButton>
                    <div className="space-y-1">
                        {locationTemplates.length === 0 && <p className="text-center text-slate-400 py-10 text-sm">登録された場所はありません</p>}
                        {locationTemplates.map((l: any) => (
                            <ListItem
                                key={l.id}
                                title={l.name}
                                subtitle={l.url ? "地図リンクあり" : ""}
                                icon={MapPin}
                                onDelete={async () => {
                                    if (confirm("削除しますか？")) {
                                        await deleteLocationTemplate(l.id);
                                        toast.success("削除しました");
                                    }
                                }}
                            />
                        ))}
                    </div>
                </TabsContent>

                {/* --- 定型文 --- */}
                <TabsContent value="templates">
                    <AddButton label="定型文を追加" icon={Plus}>
                        <form action={(fd) => wrapAction(upsertDescriptionTemplate, fd)} className="space-y-4">
                            <input type="hidden" name="teamId" value={team.id} />
                            <div className="space-y-2">
                                <Label>タイトル (ボタン名)</Label>
                                <Input name="title" required placeholder="例: 雨天時" className="h-12 rounded-xl" />
                            </div>
                            <div className="space-y-2">
                                <Label>内容</Label>
                                <Textarea name="content" required placeholder="中止となります..." className="min-h-[150px] rounded-xl" />
                            </div>
                            <Button type="submit" className="w-full h-12 rounded-xl bg-primary font-bold mt-4">保存する</Button>
                        </form>
                    </AddButton>
                    <div className="space-y-1">
                        {descTemplates.length === 0 && <p className="text-center text-slate-400 py-10 text-sm">登録された定型文はありません</p>}
                        {descTemplates.map((d: any) => (
                            <ListItem
                                key={d.id}
                                title={d.title}
                                subtitle={d.content}
                                icon={FileText}
                                onDelete={async () => {
                                    if (confirm("削除しますか？")) {
                                        await deleteDescriptionTemplate(d.id);
                                        toast.success("削除しました");
                                    }
                                }}
                            />
                        ))}
                    </div>
                </TabsContent>

                {/* --- お知らせ定型文 --- */}
                <TabsContent value="announcement-templates">
                    <AddButton label="お知らせ定型文を追加" icon={Plus}>
                        <form action={(fd) => wrapAction(upsertAnnouncementTemplate, fd)} className="space-y-4">
                            <input type="hidden" name="teamId" value={team.id} />
                            <div className="space-y-2">
                                <Label>タイトル</Label>
                                <Input name="title" required placeholder="例: 月間予定" className="h-12 rounded-xl" />
                            </div>
                            <div className="space-y-2">
                                <Label>本文</Label>
                                <Textarea name="content" required placeholder="来月の予定です..." className="min-h-[150px] rounded-xl" />
                            </div>
                            <Button type="submit" className="w-full h-12 rounded-xl bg-primary font-bold mt-4">保存する</Button>
                        </form>
                    </AddButton>
                    <div className="space-y-1">
                        {announcementTemplates.length === 0 && <p className="text-center text-slate-400 py-10 text-sm">登録された定型文はありません</p>}
                        {announcementTemplates.map((t: any) => (
                            <ListItem
                                key={t.id}
                                title={t.title}
                                subtitle={t.content}
                                icon={Bell}
                                onDelete={async () => {
                                    if (confirm("削除しますか？")) {
                                        await deleteAnnouncementTemplate(t.id);
                                        toast.success("削除しました");
                                    }
                                }}
                            />
                        ))}
                    </div>
                </TabsContent>

            </Tabs>
        </div>
    );
}