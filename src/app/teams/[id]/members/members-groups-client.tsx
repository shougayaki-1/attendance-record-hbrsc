"use client";

import { useState, useEffect } from "react";
import { upsertGroup, deleteGroup, addMemberSimple, updateMember, deleteMember, updateUserRole, unarchiveMember } from "./actions";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FolderOpen, UserPlus, Edit2, CheckCircle2, UserCog, Plus, Trash2, Settings, Archive, Undo2 } from "lucide-react";
import { getGradeLabel, getCurrentFiscalYear } from "@/lib/grade-logic";
import { ImageUpload } from "@/components/ui/image-upload";
import { CsvManager } from "@/components/csv-manager";
import { toast } from "sonner";
import { Role, getRoleLabel } from "@/lib/permissions";
import { createClient } from "@/utils/supabase/client";

export function MembersGroupsClient({ teamId, initialGroups, initialMembers, initialTeamUsers, gradeConfig, teamCategory, fMonth, fDay }: any) {
    const [viewMode, setViewMode] = useState<"members" | "roles">("members");
    const [showArchived, setShowArchived] = useState(false);
    const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState("");

    const [isMemberDialogOpen, setIsMemberDialogOpen] = useState(false);
    const [editMember, setEditMember] = useState<any>(null);
    const [editAvatarUrl, setEditAvatarUrl] = useState("");

    const [roleDialogOpen, setRoleDialogOpen] = useState(false);
    const [selectedStaff, setSelectedStaff] = useState<any>(null);
    const [currentUserId, setCurrentUserId] = useState<string>("");

    const [isGroupDialogOpen, setIsGroupDialogOpen] = useState(false);

    useEffect(() => {
        const supabase = createClient();
        supabase.auth.getUser().then(({ data }) => {
            if (data.user) setCurrentUserId(data.user.id);
        });
    }, []);

    const handleAction = async (promise: Promise<any>) => {
        const res = await promise;
        if (res?.error) { toast.error(res.error); return false; }
        toast.success("完了しました");
        return true;
    };

    const filteredMembers = initialMembers.filter((m: any) => {
        const isStatusMatch = showArchived ? m.status === 'archived' : m.status !== 'archived';
        const matchSearch = m.name.toLowerCase().includes(searchQuery.toLowerCase());
        const matchGroup = selectedGroupId ? m.group_ids.includes(selectedGroupId) : true;
        return isStatusMatch && matchSearch && matchGroup;
    });

    return (
        <div className="h-[calc(100vh-200px)] min-h-[600px] flex flex-col text-left">
            <Tabs value={viewMode} onValueChange={(v: any) => setViewMode(v)} className="mb-4">
                <TabsList className="bg-white p-1 rounded-xl border grid grid-cols-2 w-full sm:w-auto shadow-sm">
                    <TabsTrigger value="members" className="rounded-lg font-bold"><UsersIcon size={16} className="mr-2" />選手</TabsTrigger>
                    <TabsTrigger value="roles" className="rounded-lg font-bold"><UserCog size={16} className="mr-2" />スタッフ</TabsTrigger>
                </TabsList>
            </Tabs>

            <div className="flex flex-col lg:flex-row gap-6 flex-1 overflow-hidden">
                <Card className="hidden lg:flex w-72 flex-col border-0 shadow-soft rounded-3xl overflow-hidden bg-white">
                    <div className="p-5 border-b bg-slate-50/50 flex justify-between items-center">
                        <h3 className="font-bold text-slate-700 text-sm">GROUPS</h3>
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setIsGroupDialogOpen(true)}>
                            <Plus size={16} className="text-primary" />
                        </Button>
                    </div>
                    <div className="flex-1 overflow-y-auto p-2">
                        <div className={`p-3 rounded-xl cursor-pointer text-sm font-bold flex items-center justify-between ${selectedGroupId === null ? "bg-primary text-white" : "text-slate-600"}`} onClick={() => setSelectedGroupId(null)}>
                            <div className="flex items-center gap-2"><FolderOpen size={16} /><span>全員</span></div>
                            <Badge variant={selectedGroupId === null ? "outline" : "secondary"}>{initialMembers.filter((m: any) => m.status !== 'archived').length}</Badge>
                        </div>
                        {initialGroups.map((g: any) => (
                            <div key={g.id} className={`group relative p-3 rounded-xl cursor-pointer text-sm font-medium mt-1 flex items-center justify-between ${selectedGroupId === g.id ? "bg-primary text-white" : "text-slate-600 hover:bg-slate-50"}`} onClick={() => setSelectedGroupId(g.id)}>
                                <div className="flex items-center gap-2 overflow-hidden">
                                    <FolderOpen size={16} className="flex-shrink-0" />
                                    <span className="truncate">{g.name}</span>
                                </div>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity text-slate-400 hover:text-red-500 hover:bg-white/20"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        if (confirm(`グループ「${g.name}」を削除しますか？`)) {
                                            handleAction(deleteGroup(g.id, teamId));
                                            if (selectedGroupId === g.id) setSelectedGroupId(null);
                                        }
                                    }}
                                >
                                    <Trash2 size={12} />
                                </Button>
                            </div>
                        ))}
                    </div>
                    <div className="p-4 border-t bg-slate-50/30">
                        <Button
                            variant={showArchived ? "secondary" : "ghost"}
                            className={`w-full justify-start ${showArchived ? "bg-amber-100 text-amber-800" : "text-slate-500"}`}
                            onClick={() => setShowArchived(!showArchived)}
                        >
                            <Archive className="mr-2 h-4 w-4" />
                            {showArchived ? "現役メンバーに戻る" : "アーカイブ (OB/OG)"}
                        </Button>
                    </div>
                </Card>

                <Card className="flex-1 flex flex-col border-0 shadow-soft rounded-3xl overflow-hidden bg-white">
                    <div className="p-4 border-b flex flex-wrap gap-3 items-center bg-white">
                        <Input placeholder="名前で検索..." className="rounded-xl h-11 flex-1 min-w-[150px]" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
                        {viewMode === "members" && !showArchived && (
                            <>
                                <CsvManager teamId={teamId} members={initialMembers} />
                                <Button onClick={() => { setEditMember(null); setIsMemberDialogOpen(true); }} className="rounded-xl font-bold h-11">
                                    <UserPlus size={16} className="mr-2" />追加
                                </Button>
                            </>
                        )}
                        {showArchived && <Badge variant="outline" className="h-11 px-4 bg-amber-50 text-amber-600 border-amber-200">アーカイブ表示中</Badge>}
                    </div>
                    <div className="flex-1 overflow-y-auto p-4 bg-slate-50/50">
                        {viewMode === "members" ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                                {filteredMembers.map((m: any) => (
                                    <div key={m.id} className="bg-white p-4 rounded-2xl border shadow-sm flex items-center gap-4 hover:border-primary/20 transition-all cursor-pointer group" onClick={() => { setEditMember(m); setEditAvatarUrl(m.avatar_url || ""); setIsMemberDialogOpen(true); }}>
                                        <Avatar className="h-12 w-12 border shadow-sm"><AvatarImage src={m.avatar_url || ""} /><AvatarFallback className="bg-primary/5 text-primary font-bold">{m.name[0]}</AvatarFallback></Avatar>
                                        <div className="flex-1 min-w-0">
                                            <div className="font-bold text-slate-800 truncate">{m.name}</div>
                                            <div className="text-[10px] text-slate-400 font-bold flex items-center gap-2">
                                                <Badge variant="secondary" className="bg-slate-100">{teamCategory === 'school' ? getGradeLabel(m.graduation_year, gradeConfig, fMonth, fDay) : "一般"}</Badge>
                                                {m.family_id ? <span className="text-green-500 flex items-center gap-1"><CheckCircle2 size={10} />連携済</span> : <span className="font-mono bg-primary/5 text-primary px-1 rounded">{m.claim_code}</span>}
                                            </div>
                                        </div>
                                        <Edit2 size={14} className="text-slate-300 opacity-0 group-hover:opacity-100" />
                                    </div>
                                ))}
                                {filteredMembers.length === 0 && (
                                    <div className="col-span-full text-center py-10 text-slate-400">メンバーが見つかりません</div>
                                )}
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {initialTeamUsers.map((u: any) => {
                                    const isMe = u.id === currentUserId;
                                    const isOwner = u.role === "owner";
                                    const canEdit = !isMe && !isOwner;

                                    return (
                                        <div key={u.id} className="bg-white p-4 rounded-xl border shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                            <div className="flex items-center gap-3">
                                                <Avatar className="h-10 w-10 border shadow-sm"><AvatarFallback className="bg-slate-100 text-slate-600 font-bold">{u.name[0]}</AvatarFallback></Avatar>
                                                <div>
                                                    <div className="font-bold text-sm text-slate-800 flex items-center gap-2">
                                                        {u.name}
                                                        {isMe && <Badge variant="secondary" className="text-[10px] h-5">YOU</Badge>}
                                                    </div>
                                                    <div className="text-xs text-slate-400">{u.email}</div>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2 self-end sm:self-auto">
                                                <Badge variant="outline" className={`font-bold border px-2 py-1 ${u.role === 'owner' ? 'text-amber-600 bg-amber-50 border-amber-200' : 'text-primary bg-primary/5 border-primary/20'}`}>
                                                    {getRoleLabel(u.role)}
                                                </Badge>
                                                {canEdit && (
                                                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-full" onClick={() => { setSelectedStaff(u); setRoleDialogOpen(true); }}>
                                                        <Settings className="h-4 w-4" />
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </Card>
            </div>

            <Dialog open={isMemberDialogOpen} onOpenChange={setIsMemberDialogOpen}>
                <DialogContent className="text-left sm:max-w-[500px]">
                    <DialogHeader><DialogTitle>{editMember ? "メンバー編集" : "メンバー登録"}</DialogTitle></DialogHeader>
                    <form key={editMember?.id || 'new'} action={async (fd) => {
                        const res = editMember ? await updateMember(fd) : await addMemberSimple(fd);
                        if (await handleAction(Promise.resolve(res))) setIsMemberDialogOpen(false);
                    }} className="space-y-4 py-4">
                        <input type="hidden" name="teamId" value={teamId} /><input type="hidden" name="id" value={editMember?.id || ""} />

                        {editMember && (
                            <div className="flex justify-center mb-4">
                                <input type="hidden" name="avatar_url" value={editAvatarUrl} />
                                <ImageUpload currentUrl={editAvatarUrl} onUploadComplete={setEditAvatarUrl} folder="members" />
                            </div>
                        )}

                        <div className="grid gap-2"><Label>名前</Label><Input name="name" defaultValue={editMember?.name} required className="rounded-xl h-11" /></div>

                        {/* ★追加: 誕生月 */}
                        <div className="grid gap-2"><Label>誕生月</Label>
                            <Select name="birthMonth" defaultValue={editMember?.birth_month?.toString() || "4"}>
                                <SelectTrigger className="rounded-xl h-11"><SelectValue /></SelectTrigger>
                                <SelectContent>{Array.from({ length: 12 }, (_, i) => i + 1).map((m) => <SelectItem key={m} value={m.toString()}>{m}月</SelectItem>)}</SelectContent>
                            </Select>
                        </div>

                        {teamCategory === "school" && editMember && (
                            <div className="grid gap-2"><Label>学年（今年度）</Label>
                                <Select name="gradeOffset" defaultValue={editMember ? (editMember.graduation_year - getCurrentFiscalYear(fMonth, fDay)).toString() : "0"}>
                                    <SelectTrigger className="rounded-xl h-11"><SelectValue /></SelectTrigger>
                                    <SelectContent>{gradeConfig.map((opt: any) => <SelectItem key={opt.offset} value={opt.offset.toString()}>{opt.label}</SelectItem>)}</SelectContent>
                                </Select>
                            </div>
                        )}

                        <div className="space-y-3 pt-2">
                            <Label>所属グループ</Label>
                            {initialGroups.length > 0 ? (
                                <div className="grid grid-cols-2 gap-2 border p-3 rounded-xl bg-slate-50 max-h-40 overflow-y-auto">
                                    {initialGroups.map((g: any) => {
                                        const isChecked = editMember?.group_ids?.includes(g.id);
                                        return (
                                            <div key={g.id} className="flex items-center gap-2">
                                                <Checkbox name="groups" value={g.id} id={`grp-${g.id}`} defaultChecked={isChecked} />
                                                <Label htmlFor={`grp-${g.id}`} className="font-normal cursor-pointer truncate">{g.name}</Label>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <p className="text-xs text-slate-400">グループがまだありません</p>
                            )}
                        </div>

                        <DialogFooter className="pt-4 flex justify-between">
                            {editMember && (
                                showArchived ? (
                                    <Button type="button" variant="outline" className="text-blue-600 border-blue-200 bg-blue-50" onClick={async () => { if (confirm("このメンバーを現役メンバーに復元しますか？")) { await handleAction(unarchiveMember(editMember.id, teamId)); setIsMemberDialogOpen(false); } }}>
                                        <Undo2 className="mr-2 h-4 w-4" /> 復元する
                                    </Button>
                                ) : (
                                    <Button type="button" variant="ghost" className="text-red-500" onClick={async () => { if (confirm("削除しますか？")) { await handleAction(deleteMember(editMember.id, teamId)); setIsMemberDialogOpen(false); } }}>
                                        削除
                                    </Button>
                                )
                            )}
                            <Button type="submit" className="rounded-xl px-8 font-bold">保存</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={roleDialogOpen} onOpenChange={setRoleDialogOpen}>
                <DialogContent className="sm:max-w-[400px]">
                    <DialogHeader>
                        <DialogTitle>権限の変更</DialogTitle>
                        <DialogDescription>{selectedStaff?.name} さんのチーム権限を設定します。</DialogDescription>
                    </DialogHeader>
                    {selectedStaff && (
                        <div className="space-y-4 py-4">
                            <div className="space-y-2">
                                <Label>役割を選択</Label>
                                <div className="grid gap-2">
                                    <Button variant={selectedStaff.role === 'admin' ? "default" : "outline"} className="justify-start h-12" onClick={() => handleAction(updateUserRole(teamId, selectedStaff.id, 'admin')).then(() => setRoleDialogOpen(false))}><span className="font-bold mr-2">Admin</span> (管理者)</Button>
                                    <Button variant={selectedStaff.role === 'manager' ? "default" : "outline"} className="justify-start h-12" onClick={() => handleAction(updateUserRole(teamId, selectedStaff.id, 'manager')).then(() => setRoleDialogOpen(false))}><span className="font-bold mr-2">Manager</span> (運営)</Button>
                                    <Button variant={selectedStaff.role === 'coach' ? "default" : "outline"} className="justify-start h-12" onClick={() => handleAction(updateUserRole(teamId, selectedStaff.id, 'coach')).then(() => setRoleDialogOpen(false))}><span className="font-bold mr-2">Coach</span> (コーチ)</Button>
                                </div>
                            </div>
                            <div className="pt-4 border-t">
                                <Button variant="ghost" className="w-full text-red-600 hover:bg-red-50" onClick={() => { if (confirm("本当に削除しますか？")) handleAction(updateUserRole(teamId, selectedStaff.id, 'general')).then(() => setRoleDialogOpen(false)); }}>スタッフから削除</Button>
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            <Dialog open={isGroupDialogOpen} onOpenChange={setIsGroupDialogOpen}>
                <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader><DialogTitle>グループ作成</DialogTitle></DialogHeader>
                    <form action={async (fd) => { if (await handleAction(upsertGroup(fd))) setIsGroupDialogOpen(false); }} className="space-y-4 py-4">
                        <input type="hidden" name="teamId" value={teamId} />
                        <div className="grid gap-2"><Label>グループ名</Label><Input name="name" required className="rounded-xl" /></div>
                        <DialogFooter><Button type="submit" className="rounded-xl font-bold">作成する</Button></DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
}

function UsersIcon({ size, className }: { size: number, className?: string }) { return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>; }