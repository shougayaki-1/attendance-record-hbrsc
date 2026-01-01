"use client";

import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
    MapPin, FileText, Settings as SettingsIcon, Save, Trash2, Loader2, Bell, Plus,
    CalendarClock, Info, GraduationCap, ShieldAlert, UserCheck
} from "lucide-react";
import {
    updateTeamConfig, upsertLocationTemplate, upsertDescriptionTemplate, deleteLocationTemplate,
    deleteDescriptionTemplate, upsertAnnouncementTemplate, deleteAnnouncementTemplate,
    upsertEventTemplate, deleteEventTemplate
} from "@/actions/template-actions";
import { deleteTeam, transferTeamOwnership } from "@/actions/team-actions";
import { archiveGraduatedMembers } from "@/actions/member-actions";
import { ImageUpload } from "@/components/ui/image-upload";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

export function SettingsClient({ team, eventTemplates = [], locationTemplates = [], descTemplates = [], announcementTemplates = [], userRole, staffCandidates = [] }: any) {
    const router = useRouter();
    const [activeTab, setActiveTab] = useState("general");
    const [logoUrl, setLogoUrl] = useState(team.logo_url || "");
    const [isDeleting, setIsDeleting] = useState(false);
    const [isTransferring, setIsTransferring] = useState(false);
    const [isArchiving, setIsArchiving] = useState(false);
    const [selectedNewOwner, setSelectedNewOwner] = useState("");

    const isOwner = userRole === 'owner';

    const handleAction = async (promise: Promise<any>) => {
        const res = await promise;
        if (res.error) { toast.error(res.error); return false; }
        toast.success("完了しました");
        return true;
    };

    const handleTransfer = async () => {
        if (!selectedNewOwner) return;
        const candidate = staffCandidates.find((c: any) => c.id === selectedNewOwner);
        if (!confirm(`本当に「${candidate.name}」さんにオーナー権限を譲渡しますか？\n譲渡後、あなたはオーナーではなくなります（管理職として残ります）。`)) return;

        setIsTransferring(true);
        const res = await transferTeamOwnership(team.id, selectedNewOwner);
        setIsTransferring(false);

        if (res.error) toast.error(res.error);
        else {
            toast.success("オーナー権限を譲渡しました");
            router.refresh();
            setActiveTab("general");
        }
    };

    const handleArchive = async () => {
        if (!confirm("現在の年度設定に基づき、卒業年度を過ぎたメンバーを一括でアーカイブ（OB/OG化）します。\nよろしいですか？")) return;

        setIsArchiving(true);
        const res = await archiveGraduatedMembers(team.id);
        setIsArchiving(false);

        if (res.error) {
            toast.error(res.error);
        } else {
            toast.success(`${res.count}名のメンバーをアーカイブしました`);
            router.refresh();
        }
    };

    const ListItem = ({ title, subtitle, icon: Icon, onDelete }: any) => (
        <div className="bg-white p-4 rounded-xl border shadow-sm flex items-center justify-between gap-3 mb-3 text-left">
            <div className="flex items-center gap-3 overflow-hidden">
                <div className="p-2.5 bg-primary/10 rounded-lg text-primary flex-shrink-0"><Icon className="h-5 w-5" /></div>
                <div className="min-w-0">
                    <p className="font-bold text-slate-800 text-sm truncate">{title}</p>
                    {subtitle && <p className="text-xs text-slate-500 truncate">{subtitle}</p>}
                </div>
            </div>
            <Button variant="ghost" size="icon" onClick={onDelete} className="text-slate-400 hover:text-red-500 rounded-full flex-shrink-0"><Trash2 className="h-4 w-4" /></Button>
        </div>
    );

    return (
        <div className="max-w-4xl mx-auto pb-24 space-y-6 text-left">
            <div className="bg-white p-2 rounded-2xl border shadow-sm sticky top-0 z-10">
                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                    <TabsList className="grid grid-cols-5 h-12 bg-transparent p-0">
                        <TabsTrigger value="general" className="rounded-xl font-bold data-[state=active]:bg-primary data-[state=active]:text-white"><SettingsIcon className="h-4 w-4 md:mr-2" /><span className="hidden md:inline">基本設定</span></TabsTrigger>
                        <TabsTrigger value="event-tpl" className="rounded-xl font-bold data-[state=active]:bg-primary data-[state=active]:text-white"><CalendarClock className="h-4 w-4 md:mr-2" /><span className="hidden md:inline">イベント雛形</span></TabsTrigger>
                        <TabsTrigger value="locations" className="rounded-xl font-bold data-[state=active]:bg-primary data-[state=active]:text-white"><MapPin className="h-4 w-4 md:mr-2" /><span className="hidden md:inline">場所</span></TabsTrigger>
                        <TabsTrigger value="templates" className="rounded-xl font-bold data-[state=active]:bg-primary data-[state=active]:text-white"><FileText className="h-4 w-4 md:mr-2" /><span className="hidden md:inline">定型文</span></TabsTrigger>
                        <TabsTrigger value="info-tpl" className="rounded-xl font-bold data-[state=active]:bg-primary data-[state=active]:text-white"><Bell className="h-4 w-4 md:mr-2" /><span className="hidden md:inline">お知らせ</span></TabsTrigger>
                    </TabsList>
                </Tabs>
            </div>

            <TabsContent value="general" className="space-y-6">
                <Card className="border-0 shadow-soft rounded-3xl">
                    <form action={async (fd) => { await handleAction(updateTeamConfig(fd)); }}>
                        <input type="hidden" name="teamId" value={team.id} />
                        <input type="hidden" name="logo_url" value={logoUrl} />
                        <CardContent className="space-y-8 pt-6">
                            <div className="space-y-4">
                                <Label className="text-base font-bold">チームロゴ</Label>
                                <ImageUpload currentUrl={logoUrl} onUploadComplete={setLogoUrl} folder="teams" />
                            </div>
                            <Separator />
                            <div className="space-y-4">
                                <Label className="text-base font-bold">チーム名</Label>
                                <Input name="name" defaultValue={team.name} required className="h-12 rounded-xl text-lg font-bold" />
                            </div>
                            <Separator />
                            <div className="space-y-4">
                                <div className="flex items-center gap-2 text-primary"><CalendarClock className="h-5 w-5" /><Label className="text-base font-bold">年度更新の基準日</Label></div>
                                <div className="flex gap-4">
                                    <div className="flex-1 space-y-1"><Label className="text-[10px]">月</Label><Select name="fiscal_year_start_month" defaultValue={(team.fiscal_year_start_month || 4).toString()}><SelectTrigger className="rounded-xl h-11"><SelectValue /></SelectTrigger><SelectContent>{Array.from({ length: 12 }, (_, i) => i + 1).map(m => <SelectItem key={m} value={m.toString()}>{m}月</SelectItem>)}</SelectContent></Select></div>
                                    <div className="flex-1 space-y-1"><Label className="text-[10px]">日</Label><Select name="fiscal_year_start_day" defaultValue={(team.fiscal_year_start_day || 1).toString()}><SelectTrigger className="rounded-xl h-11"><SelectValue /></SelectTrigger><SelectContent>{Array.from({ length: 31 }, (_, i) => i + 1).map(d => <SelectItem key={d} value={d.toString()}>{d}日</SelectItem>)}</SelectContent></Select></div>
                                </div>
                            </div>
                            <Separator />
                            {/* ★追加: イベント種別設定 */}
                            <div className="space-y-4">
                                <div className="flex items-center gap-2 text-primary"><FileText className="h-5 w-5" /><Label className="text-base font-bold">イベント種別設定</Label></div>
                                <p className="text-xs text-slate-500">イベント作成時に選択できる属性（練習、試合など）を設定します。1行に1つ入力してください。</p>
                                <Textarea
                                    name="event_type_config"
                                    defaultValue={team.event_type_config?.join("\n") || "練習\n試合\n合宿\nイベント"}
                                    className="rounded-xl min-h-[120px] font-medium"
                                />
                            </div>
                        </CardContent>
                        <CardFooter className="justify-end border-t p-4"><Button type="submit" className="rounded-xl px-8 font-bold">設定を保存</Button></CardFooter>
                    </form>
                </Card>

                <Card className="border-0 shadow-soft rounded-3xl bg-blue-50/30 border-2 border-blue-100">
                    <CardHeader>
                        <CardTitle className="text-blue-700 flex items-center gap-2">
                            <GraduationCap className="h-6 w-6" /> 卒業・進級の整理
                        </CardTitle>
                        <CardDescription>
                            年度設定（{team.fiscal_year_start_month}月{team.fiscal_year_start_day}日）を過ぎ、卒業年度に達したメンバーを「OB/OG」としてアーカイブします。
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="bg-white p-4 rounded-2xl border border-blue-100 flex items-start gap-3">
                            <Info className="h-5 w-5 text-blue-500 mt-0.5 shrink-0" />
                            <div className="text-sm text-blue-800">
                                <p className="font-bold">アーカイブとは？</p>
                                <p className="text-xs mt-1">
                                    メンバー一覧や出欠確認リストから非表示になりますが、過去のデータは保持されます。<br />
                                    誤ってアーカイブした場合でも、管理者メニューから元に戻すことが可能です。
                                </p>
                            </div>
                        </div>
                    </CardContent>
                    <CardFooter>
                        <Button
                            onClick={handleArchive}
                            disabled={isArchiving}
                            className="w-full h-12 rounded-xl font-bold bg-blue-600 hover:bg-blue-700 shadow-md text-white"
                        >
                            {isArchiving ? <Loader2 className="animate-spin mr-2" /> : <GraduationCap className="mr-2" />}
                            卒業生を一括アーカイブする
                        </Button>
                    </CardFooter>
                </Card>

                {isOwner && (
                    <Card className="border-0 shadow-soft rounded-3xl bg-amber-50/30 border-2 border-amber-100">
                        <CardHeader>
                            <CardTitle className="text-amber-700 flex items-center gap-2"><UserCheck className="h-6 w-6" /> オーナー権限の譲渡</CardTitle>
                            <CardDescription>チームの所有権を他の管理者に移譲します。</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="bg-white p-4 rounded-2xl border border-amber-100 flex items-start gap-3">
                                <ShieldAlert className="h-5 w-5 text-amber-500 mt-0.5 shrink-0" />
                                <div className="text-sm text-amber-800">
                                    <p className="font-bold">注意してください：</p>
                                    <p className="text-xs">譲渡が完了すると、あなたはこのチームの「オーナー」ではなくなります。チームの削除や重要な設定の変更ができなくなる可能性があります。</p>
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label>新しいオーナーを選択</Label>
                                <Select value={selectedNewOwner} onValueChange={setSelectedNewOwner}>
                                    <SelectTrigger className="h-12 rounded-xl bg-white"><SelectValue placeholder="スタッフから選択してください" /></SelectTrigger>
                                    <SelectContent>
                                        {staffCandidates.length > 0 ? (
                                            staffCandidates.map((c: any) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)
                                        ) : (
                                            <SelectItem value="none" disabled>候補がいません（スタッフを登録してください）</SelectItem>
                                        )}
                                    </SelectContent>
                                </Select>
                            </div>
                        </CardContent>
                        <CardFooter>
                            <Button
                                onClick={handleTransfer}
                                disabled={!selectedNewOwner || isTransferring}
                                className="w-full h-12 rounded-xl font-bold bg-amber-600 hover:bg-amber-700 shadow-md"
                            >
                                {isTransferring ? <Loader2 className="animate-spin mr-2" /> : <UserCheck className="mr-2" />}
                                オーナー権限を譲渡する
                            </Button>
                        </CardFooter>
                    </Card>
                )}

                {isOwner && (
                    <Card className="border-red-200 bg-red-50/50 rounded-3xl border-2">
                        <CardHeader><CardTitle className="text-red-600 flex items-center gap-2"><Trash2 className="h-5 w-5" /> Danger Zone</CardTitle><CardDescription>すべてのデータが完全に削除されます。</CardDescription></CardHeader>
                        <CardFooter><Button variant="destructive" onClick={async () => { if (confirm("チームを完全に削除しますか？")) { setIsDeleting(true); await deleteTeam(team.id); router.push("/"); } }} disabled={isDeleting} className="w-full rounded-xl font-bold h-12">{isDeleting ? <Loader2 className="animate-spin h-5 w-5" /> : "このチームを完全に削除する"}</Button></CardFooter>
                    </Card>
                )}
            </TabsContent>

            <TabsContent value="event-tpl" className="space-y-4">
                <Sheet><SheetTrigger asChild><Button className="w-full h-14 rounded-2xl bg-primary font-bold"><Plus className="mr-2 h-5 w-5" /> 雛形を作成</Button></SheetTrigger>
                    <SheetContent side="bottom" className="h-[80vh] rounded-t-3xl p-6 overflow-y-auto">
                        <SheetHeader className="mb-6 text-left"><SheetTitle>イベント雛形の作成</SheetTitle></SheetHeader>
                        <form action={async (fd) => { if (await handleAction(upsertEventTemplate(fd))) router.refresh(); }} className="space-y-4 text-left">
                            <input type="hidden" name="teamId" value={team.id} />
                            <div className="grid gap-2"><Label>管理名</Label><Input name="name" required className="rounded-xl h-11" /></div>
                            <div className="grid gap-2"><Label>タイトル</Label><Input name="title" required className="rounded-xl h-11" /></div>
                            <div className="grid grid-cols-2 gap-4"><div className="grid gap-1"><Label>開始</Label><Input name="start_time" type="time" className="rounded-xl h-11" /></div><div className="grid gap-1"><Label>終了</Label><Input name="end_time" type="time" className="rounded-xl h-11" /></div></div>
                            <div className="grid gap-2"><Label>場所</Label><Input name="location" className="rounded-xl h-11" /></div>
                            <Button type="submit" className="w-full h-12 rounded-xl font-bold mt-4">保存する</Button>
                        </form>
                    </SheetContent>
                </Sheet>
                {eventTemplates.map((t: any) => <ListItem key={t.id} title={t.name} subtitle={t.title} icon={CalendarClock} onDelete={async () => { if (confirm("削除？")) await handleAction(deleteEventTemplate(t.id)); }} />)}
            </TabsContent>

            <TabsContent value="locations" className="space-y-4">
                <Sheet><SheetTrigger asChild><Button className="w-full h-14 rounded-2xl bg-primary font-bold"><Plus className="mr-2 h-5 w-5" /> 場所を追加</Button></SheetTrigger>
                    <SheetContent side="bottom" className="h-[60vh] rounded-t-3xl p-6 text-left">
                        <SheetHeader className="mb-6"><SheetTitle>場所の追加</SheetTitle></SheetHeader>
                        <form action={async (fd) => { await handleAction(upsertLocationTemplate(fd)); }} className="space-y-4"><input type="hidden" name="teamId" value={team.id} /><div className="grid gap-2"><Label>場所名</Label><Input name="name" required className="rounded-xl h-11" /></div><div className="grid gap-2"><Label>URL</Label><Input name="url" className="rounded-xl h-11" /></div><Button type="submit" className="w-full h-12 rounded-xl font-bold mt-4">保存</Button></form>
                    </SheetContent>
                </Sheet>
                {locationTemplates.map((l: any) => <ListItem key={l.id} title={l.name} subtitle={l.url} icon={MapPin} onDelete={async () => { if (confirm("削除？")) await handleAction(deleteLocationTemplate(l.id)); }} />)}
            </TabsContent>

            <TabsContent value="templates" className="space-y-4">
                <Sheet><SheetTrigger asChild><Button className="w-full h-14 rounded-2xl bg-primary font-bold"><Plus className="mr-2 h-5 w-5" /> 定型文を追加</Button></SheetTrigger>
                    <SheetContent side="bottom" className="h-[70vh] rounded-t-3xl p-6 text-left">
                        <SheetHeader className="mb-6"><SheetTitle>定型文の追加</SheetTitle></SheetHeader>
                        <form action={async (fd) => { await handleAction(upsertDescriptionTemplate(fd)); }} className="space-y-4"><input type="hidden" name="teamId" value={team.id} /><div className="grid gap-2"><Label>タイトル</Label><Input name="title" required className="rounded-xl h-11" /></div><div className="grid gap-2"><Label>本文</Label><Textarea name="content" className="rounded-xl min-h-[150px]" /></div><Button type="submit" className="w-full h-12 rounded-xl font-bold mt-4">保存</Button></form>
                    </SheetContent>
                </Sheet>
                {descTemplates.map((d: any) => <ListItem key={d.id} title={d.title} subtitle={d.content} icon={FileText} onDelete={async () => { if (confirm("削除？")) await handleAction(deleteDescriptionTemplate(d.id)); }} />)}
            </TabsContent>

            <TabsContent value="info-tpl" className="space-y-4">
                <Sheet><SheetTrigger asChild><Button className="w-full h-14 rounded-2xl bg-primary font-bold"><Plus className="mr-2 h-5 w-5" /> お知らせ雛形を追加</Button></SheetTrigger>
                    <SheetContent side="bottom" className="h-[70vh] rounded-t-3xl p-6 text-left">
                        <SheetHeader className="mb-6"><SheetTitle>お知らせ雛形</SheetTitle></SheetHeader>
                        <form action={async (fd) => { await handleAction(upsertAnnouncementTemplate(fd)); }} className="space-y-4"><input type="hidden" name="teamId" value={team.id} /><div className="grid gap-2"><Label>タイトル</Label><Input name="title" required className="rounded-xl h-11" /></div><div className="grid gap-2"><Label>本文</Label><Textarea name="content" className="rounded-xl min-h-[150px]" /></div><Button type="submit" className="w-full h-12 rounded-xl font-bold mt-4">保存</Button></form>
                    </SheetContent>
                </Sheet>
                {announcementTemplates.map((a: any) => <ListItem key={a.id} title={a.title} subtitle={a.content} icon={Bell} onDelete={async () => { if (confirm("削除？")) await handleAction(deleteAnnouncementTemplate(a.id)); }} />)}
            </TabsContent>
        </div>
    );
}