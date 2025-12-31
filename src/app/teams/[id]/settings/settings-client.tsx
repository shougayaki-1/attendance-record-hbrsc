"use client";

import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { MapPin, FileText, Settings as SettingsIcon, Save, Trash2, Loader2, Bell, Plus, CalendarClock } from "lucide-react";
import {
    updateTeamConfig,
    upsertLocationTemplate,
    upsertDescriptionTemplate,
    deleteLocationTemplate,
    deleteDescriptionTemplate,
    upsertAnnouncementTemplate,
    deleteAnnouncementTemplate,
    upsertEventTemplate,
    deleteEventTemplate
} from "@/actions/template-actions";
import { deleteTeam } from "@/actions/team-actions";
import { ImageUpload } from "@/components/image-upload";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

export function SettingsClient({ team, eventTemplates = [], locationTemplates = [], descTemplates = [], announcementTemplates = [], userRole }: any) {
    const router = useRouter();
    const [activeTab, setActiveTab] = useState("general");
    const [logoUrl, setLogoUrl] = useState(team.logo_url || "");
    const [isDeleting, setIsDeleting] = useState(false);

    const isOwner = userRole === 'owner' || team.owner_id === team.current_user_id;

    // アクションの戻り値を安全に処理するヘルパー
    const handleAction = async (actionPromise: Promise<{ error?: string; success?: boolean }>) => {
        const res = await actionPromise;
        if (res.error) {
            toast.error(res.error);
            return false;
        }
        toast.success("完了しました");
        return true;
    };

    const handleConfigSave = async (formData: FormData) => {
        await handleAction(updateTeamConfig(formData));
    };

    const handleDeleteTeam = async () => {
        if (!confirm("本当にチームを削除しますか？この操作は取り消せません。")) return;
        setIsDeleting(true);
        const res = await deleteTeam(team.id);
        if (res && 'error' in res) {
            toast.error(res.error as string);
            setIsDeleting(false);
        } else {
            toast.success("チームを削除しました");
            router.push("/");
        }
    };

    const ListItem = ({ title, subtitle, icon: Icon, onDelete }: any) => (
        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm flex items-center justify-between gap-3 mb-3 text-left">
            <div className="flex items-center gap-3 overflow-hidden">
                <div className="p-2.5 bg-primary/10 rounded-lg text-primary flex-shrink-0">
                    <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                    <p className="font-bold text-slate-800 text-sm truncate">{title}</p>
                    {subtitle && <p className="text-xs text-slate-500 truncate">{subtitle}</p>}
                </div>
            </div>
            <Button variant="ghost" size="icon" onClick={onDelete} className="text-slate-400 hover:text-red-500 rounded-full flex-shrink-0">
                <Trash2 className="h-4 w-4" />
            </Button>
        </div>
    );

    return (
        <div className="max-w-4xl mx-auto pb-24 space-y-6">
            <div className="bg-white p-2 rounded-2xl border shadow-sm sticky top-0 z-10">
                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                    <TabsList className="grid grid-cols-5 h-12 bg-transparent p-0">
                        <TabsTrigger value="general" className="rounded-xl data-[state=active]:bg-primary data-[state=active]:text-white"><SettingsIcon className="h-4 w-4 md:mr-2" /><span className="hidden md:inline">基本設定</span></TabsTrigger>
                        <TabsTrigger value="event-tpl" className="rounded-xl data-[state=active]:bg-primary data-[state=active]:text-white"><CalendarClock className="h-4 w-4 md:mr-2" /><span className="hidden md:inline">イベント雛形</span></TabsTrigger>
                        <TabsTrigger value="locations" className="rounded-xl data-[state=active]:bg-primary data-[state=active]:text-white"><MapPin className="h-4 w-4 md:mr-2" /><span className="hidden md:inline">場所</span></TabsTrigger>
                        <TabsTrigger value="templates" className="rounded-xl data-[state=active]:bg-primary data-[state=active]:text-white"><FileText className="h-4 w-4 md:mr-2" /><span className="hidden md:inline">定型文</span></TabsTrigger>
                        <TabsTrigger value="info-tpl" className="rounded-xl data-[state=active]:bg-primary data-[state=active]:text-white"><Bell className="h-4 w-4 md:mr-2" /><span className="hidden md:inline">お知らせ</span></TabsTrigger>
                    </TabsList>
                </Tabs>
            </div>

            <TabsContent value="general" className="space-y-6">
                <Card className="border-0 shadow-soft rounded-2xl">
                    <form action={handleConfigSave}>
                        <input type="hidden" name="teamId" value={team.id} />
                        <input type="hidden" name="logo_url" value={logoUrl} />
                        <CardContent className="space-y-6 pt-6 text-left">
                            <div className="space-y-4">
                                <Label className="text-base font-bold">チームロゴ</Label>
                                <ImageUpload currentUrl={logoUrl} onUploadComplete={setLogoUrl} folder="teams" />
                            </div>
                            <Separator />
                            <div className="space-y-4">
                                <Label className="text-base font-bold">チーム名</Label>
                                <Input name="name" defaultValue={team.name} required className="h-12 rounded-xl text-lg font-bold" />
                            </div>
                            <div className="space-y-4">
                                <Label className="text-base font-bold">イベント属性 (改行区切り)</Label>
                                <Textarea name="event_type_config" defaultValue={team.event_type_config?.join("\n")} className="rounded-xl min-h-[100px]" />
                            </div>
                        </CardContent>
                        <CardFooter className="justify-end border-t p-4">
                            <Button type="submit" className="rounded-xl px-8 font-bold"><Save className="mr-2 h-4 w-4" /> 設定を保存</Button>
                        </CardFooter>
                    </form>
                </Card>

                {isOwner && (
                    <Card className="border-red-200 bg-red-50/50 rounded-2xl border-2">
                        <CardHeader className="text-left">
                            <CardTitle className="text-red-600 flex items-center gap-2"><Trash2 className="h-5 w-5" /> Danger Zone</CardTitle>
                            <CardDescription>チームを削除すると、すべてのデータ（出欠、メンバー、予定）が復元不可能な状態で削除されます。</CardDescription>
                        </CardHeader>
                        <CardFooter>
                            <Button variant="destructive" onClick={handleDeleteTeam} disabled={isDeleting} className="w-full rounded-xl font-bold h-12">
                                {isDeleting ? <Loader2 className="animate-spin h-5 w-5" /> : "このチームを完全に削除する"}
                            </Button>
                        </CardFooter>
                    </Card>
                )}
            </TabsContent>

            <TabsContent value="event-tpl" className="space-y-4">
                <Sheet>
                    <SheetTrigger asChild><Button className="w-full h-14 rounded-2xl bg-primary font-bold shadow-md"><Plus className="mr-2 h-5 w-5" /> 新しいイベント雛形を作成</Button></SheetTrigger>
                    <SheetContent side="bottom" className="h-[80vh] rounded-t-3xl p-6 overflow-y-auto">
                        <SheetHeader className="mb-6 text-left"><SheetTitle>イベント雛形の作成</SheetTitle></SheetHeader>
                        <form action={async (fd) => { await handleAction(upsertEventTemplate(fd)); }} className="space-y-4 text-left">
                            <input type="hidden" name="teamId" value={team.id} />
                            <div className="grid gap-2"><Label>管理名 (例: 毎週の練習)</Label><Input name="name" required className="rounded-xl h-11" /></div>
                            <div className="grid gap-2"><Label>デフォルトのタイトル</Label><Input name="title" required className="rounded-xl h-11" /></div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="grid gap-1"><Label>開始時間</Label><Input name="start_time" type="time" className="rounded-xl h-11" /></div>
                                <div className="grid gap-1"><Label>終了時間</Label><Input name="end_time" type="time" className="rounded-xl h-11" /></div>
                            </div>
                            <div className="grid gap-2"><Label>デフォルトの場所</Label><Input name="location" className="rounded-xl h-11" /></div>
                            <Button type="submit" className="w-full h-12 rounded-xl font-bold mt-4">雛形を保存する</Button>
                        </form>
                    </SheetContent>
                </Sheet>
                <div className="space-y-3">
                    {eventTemplates.map((t: any) => (
                        <ListItem key={t.id} title={t.name} subtitle={`${t.start_time || ""}〜 ${t.title}`} icon={CalendarClock} onDelete={async () => { if (confirm("削除しますか？")) { await handleAction(deleteEventTemplate(t.id)); } }} />
                    ))}
                </div>
            </TabsContent>

            <TabsContent value="locations" className="space-y-4">
                <Sheet>
                    <SheetTrigger asChild><Button className="w-full h-14 rounded-2xl bg-primary font-bold shadow-md"><Plus className="mr-2 h-5 w-5" /> 新しい場所を追加</Button></SheetTrigger>
                    <SheetContent side="bottom" className="h-[60vh] rounded-t-3xl p-6">
                        <SheetHeader className="mb-6 text-left"><SheetTitle>場所の追加</SheetTitle></SheetHeader>
                        <form action={async (fd) => { await handleAction(upsertLocationTemplate(fd)); }} className="space-y-4 text-left">
                            <input type="hidden" name="teamId" value={team.id} />
                            <div className="grid gap-2"><Label>場所名</Label><Input name="name" required className="rounded-xl h-11" /></div>
                            <div className="grid gap-2"><Label>Google Maps URL</Label><Input name="url" className="rounded-xl h-11" /></div>
                            <Button type="submit" className="w-full h-12 rounded-xl font-bold mt-4">場所を保存</Button>
                        </form>
                    </SheetContent>
                </Sheet>
                <div className="space-y-3">
                    {locationTemplates.map((l: any) => (
                        <ListItem key={l.id} title={l.name} subtitle={l.url} icon={MapPin} onDelete={async () => { if (confirm("削除しますか？")) { await handleAction(deleteLocationTemplate(l.id)); } }} />
                    ))}
                </div>
            </TabsContent>

            <TabsContent value="templates" className="space-y-4">
                <Sheet>
                    <SheetTrigger asChild><Button className="w-full h-14 rounded-2xl bg-primary font-bold shadow-md"><Plus className="mr-2 h-5 w-5" /> 新しい定型文を追加</Button></SheetTrigger>
                    <SheetContent side="bottom" className="h-[70vh] rounded-t-3xl p-6">
                        <SheetHeader className="mb-6 text-left"><SheetTitle>定型文の追加</SheetTitle></SheetHeader>
                        <form action={async (fd) => { await handleAction(upsertDescriptionTemplate(fd)); }} className="space-y-4 text-left">
                            <input type="hidden" name="teamId" value={team.id} />
                            <div className="grid gap-2"><Label>タイトル</Label><Input name="title" required className="rounded-xl h-11" /></div>
                            <div className="grid gap-2"><Label>本文</Label><Textarea name="content" className="rounded-xl min-h-[150px]" /></div>
                            <Button type="submit" className="w-full h-12 rounded-xl font-bold mt-4">定型文を保存</Button>
                        </form>
                    </SheetContent>
                </Sheet>
                <div className="space-y-3">
                    {descTemplates.map((d: any) => (
                        <ListItem key={d.id} title={d.title} subtitle={d.content} icon={FileText} onDelete={async () => { if (confirm("削除しますか？")) { await handleAction(deleteDescriptionTemplate(d.id)); } }} />
                    ))}
                </div>
            </TabsContent>

            <TabsContent value="info-tpl" className="space-y-4">
                <Sheet>
                    <SheetTrigger asChild><Button className="w-full h-14 rounded-2xl bg-primary font-bold shadow-md"><Plus className="mr-2 h-5 w-5" /> お知らせの雛形を追加</Button></SheetTrigger>
                    <SheetContent side="bottom" className="h-[70vh] rounded-t-3xl p-6">
                        <SheetHeader className="mb-6 text-left"><SheetTitle>お知らせ雛形の追加</SheetTitle></SheetHeader>
                        <form action={async (fd) => { await handleAction(upsertAnnouncementTemplate(fd)); }} className="space-y-4 text-left">
                            <input type="hidden" name="teamId" value={team.id} />
                            <div className="grid gap-2"><Label>タイトル</Label><Input name="title" required className="rounded-xl h-11" /></div>
                            <div className="grid gap-2"><Label>本文</Label><Textarea name="content" className="rounded-xl min-h-[150px]" /></div>
                            <Button type="submit" className="w-full h-12 rounded-xl font-bold mt-4">雛形を保存</Button>
                        </form>
                    </SheetContent>
                </Sheet>
                <div className="space-y-3">
                    {announcementTemplates.map((a: any) => (
                        <ListItem key={a.id} title={a.title} subtitle={a.content} icon={Bell} onDelete={async () => { if (confirm("削除しますか？")) { await handleAction(deleteAnnouncementTemplate(a.id)); } }} />
                    ))}
                </div>
            </TabsContent>
        </div>
    );
}