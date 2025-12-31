"use client";

import { useState } from "react";
import {
    upsertGroup, deleteGroup, assignMembersToGroup, removeMembersFromGroup, addMemberSimple, updateMember, deleteMember
} from "./actions";
import { createMemberInvite } from "@/actions/member-invite-actions";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
    Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import {
    Search, FolderOpen, UserPlus, FolderPlus,
    Edit2, CheckCircle2, UserMinus, X,
    Link as LinkIcon, Copy
} from "lucide-react";
import { getGradeLabel, getCurrentFiscalYear } from "@/lib/grade-logic";
import { ImageUpload } from "@/components/image-upload";
import { CsvManager } from "@/components/csv-manager";
import { Sheet, SheetContent, SheetTrigger, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { useMediaQuery } from "@/hooks/use-media-query";
import { toast } from "sonner"; // ★あとで追加するライブラリ用（今はコメントアウトでも可ですが、次で入れます）

// 型定義
type Group = { id: string; name: string; parent_group_id: string | null };
type Member = {
    id: string;
    name: string;
    group_ids: string[];
    graduation_year: number | null;
    birth_month: number;
    avatar_url: string | null;
    family_id: string | null;
    claim_code: string;
};

export function MembersGroupsClient({ teamId, initialGroups, initialMembers, gradeConfig, teamCategory }: any) {
    // ... (State等は変更なし)
    const [groups, setGroups] = useState<Group[]>(initialGroups);
    const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);

    const isDesktop = useMediaQuery("(min-width: 1024px)");
    const [isGroupSheetOpen, setIsGroupSheetOpen] = useState(false);

    // ダイアログ状態
    const [isGroupDialogOpen, setIsGroupDialogOpen] = useState(false);
    const [editGroup, setEditGroup] = useState<Group | null>(null);
    const [isMemberDialogOpen, setIsMemberDialogOpen] = useState(false);
    const [editMember, setEditMember] = useState<Member | null>(null);
    const [editAvatarUrl, setEditAvatarUrl] = useState("");

    // 招待ダイアログ
    const [inviteUrl, setInviteUrl] = useState("");
    const [isInviteDialogOpen, setIsInviteDialogOpen] = useState(false);

    // フィルタリング
    const filteredMembers = initialMembers.filter((m: Member) => {
        const matchSearch = m.name.toLowerCase().includes(searchQuery.toLowerCase());
        const matchGroup = selectedGroupId ? m.group_ids.includes(selectedGroupId) : true;
        return matchSearch && matchGroup;
    });

    // ハンドラ類 (alertをtoastに変更する準備)
    const handleGroupSelect = (id: string | null) => {
        setSelectedGroupId(id);
        setSelectedMemberIds([]);
        setIsGroupSheetOpen(false);
    };

    const toggleMemberSelect = (id: string) => {
        setSelectedMemberIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
    };

    const handleAssignToGroup = async (targetGroupId: string) => {
        if (selectedMemberIds.length === 0) return;
        await assignMembersToGroup(teamId, targetGroupId, selectedMemberIds);
        setSelectedMemberIds([]);
        toast.success("グループに追加しました"); // alert -> toast
    };

    const handleRemoveFromGroup = async () => {
        if (!selectedGroupId || selectedMemberIds.length === 0) return;
        if (!confirm("選択したメンバーをこのグループから外しますか？")) return;
        await removeMembersFromGroup(teamId, selectedGroupId, selectedMemberIds);
        setSelectedMemberIds([]);
        toast.success("解除しました");
    };

    const handleGenerateInvite = async () => {
        if (selectedMemberIds.length === 0) return;
        try {
            const token = await createMemberInvite(teamId, selectedMemberIds);
            const url = `${window.location.origin}/invite/member/${token}`;
            setInviteUrl(url);
            setIsInviteDialogOpen(true);
        } catch { toast.error("発行エラー"); }
    };

    const openMemberEdit = (member: Member) => {
        setEditMember(member);
        setEditAvatarUrl(member.avatar_url || "");
        setIsMemberDialogOpen(true);
    };

    const getInitialGradeOffset = (gradYear: number | null) => {
        if (!gradYear) return "0";
        return (gradYear - getCurrentFiscalYear()).toString();
    };

    // グループツリー (変更なし)
    const GroupTreeContent = (
        <div className="flex flex-col h-full bg-white">
            <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                <h3 className="font-bold text-slate-700 font-poppins text-sm tracking-wide">GROUPS</h3>
                <Button size="icon" variant="ghost" onClick={() => { setEditGroup(null); setIsGroupDialogOpen(true); }} className="h-8 w-8 text-primary hover:bg-primary-light">
                    <FolderPlus className="h-4 w-4" />
                </Button>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
                <div
                    className={`p-3 rounded-xl cursor-pointer text-sm font-medium flex items-center justify-between transition-all ${selectedGroupId === null ? "bg-primary-light text-primary border border-blue-100 font-bold" : "text-slate-600 hover:bg-slate-50"}`}
                    onClick={() => handleGroupSelect(null)}
                >
                    <div className="flex items-center gap-2">
                        <FolderOpen className="h-4 w-4" />
                        <span>全員</span>
                    </div>
                    <Badge variant="secondary" className="bg-white text-slate-500">{initialMembers.length}</Badge>
                </div>
                {initialGroups.map((group: Group) => {
                    const count = initialMembers.filter((m: Member) => m.group_ids.includes(group.id)).length;
                    const isSelected = selectedGroupId === group.id;
                    return (
                        <div key={group.id} className={`group relative p-3 rounded-xl cursor-pointer text-sm font-medium flex items-center justify-between transition-all ${isSelected ? "bg-primary-light text-primary border border-blue-100 font-bold" : "text-slate-600 hover:bg-slate-50"}`}
                            onClick={() => handleGroupSelect(group.id)}
                        >
                            <div className="flex items-center gap-2 truncate">
                                <FolderOpen className={isSelected ? "text-primary" : "text-slate-400"} size={16} />
                                <span className="truncate">{group.name}</span>
                            </div>
                            <div className="flex items-center gap-1">
                                <Badge variant="secondary" className="bg-white text-slate-500 shadow-sm">{count}</Badge>
                                <div className="hidden group-hover:flex ml-1">
                                    <Button size="icon" variant="ghost" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); setEditGroup(group); setIsGroupDialogOpen(true); }}>
                                        <Edit2 size={12} />
                                    </Button>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );

    return (
        <div className="flex flex-col lg:flex-row gap-6 h-[calc(100vh-200px)] min-h-[500px]">
            {!isDesktop && (
                <div className="mb-2 lg:hidden">
                    <Sheet open={isGroupSheetOpen} onOpenChange={setIsGroupSheetOpen}>
                        <SheetTrigger asChild>
                            <Button variant="outline" className="w-full justify-between rounded-xl border-slate-300 h-12 bg-white">
                                <span className="flex items-center gap-2 text-slate-700">
                                    <FolderOpen className="h-4 w-4 text-primary" />
                                    {selectedGroupId ? initialGroups.find((g: Group) => g.id === selectedGroupId)?.name : "グループ: 全員"}
                                </span>
                                <span className="text-xs text-primary font-bold">グループ変更</span>
                            </Button>
                        </SheetTrigger>
                        <SheetContent side="left" className="p-0 w-80">
                            <SheetHeader className="sr-only">
                                <SheetTitle>グループ選択</SheetTitle>
                                <SheetDescription>メンバーを表示するグループを選択します</SheetDescription>
                            </SheetHeader>
                            {GroupTreeContent}
                        </SheetContent>
                    </Sheet>
                </div>
            )}

            {isDesktop && (
                <Card className="w-80 flex-shrink-0 flex flex-col border-0 shadow-soft rounded-2xl overflow-hidden h-full">
                    {GroupTreeContent}
                </Card>
            )}

            <Card className="flex-1 flex flex-col border-0 shadow-soft rounded-2xl overflow-hidden h-full bg-white">
                <div className="p-4 border-b border-slate-100 flex flex-col xl:flex-row justify-between gap-4 items-start xl:items-center bg-white sticky top-0 z-10">

                    {/* モバイル調整: 縦並び＆全幅 */}
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full xl:w-auto">
                        <div className="relative w-full xl:w-64">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                            <Input placeholder="名前で検索..." className="pl-9 bg-slate-50 border-slate-200 rounded-xl focus:ring-primary h-10 w-full" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
                        </div>

                        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                            {selectedGroupId && isDesktop && (
                                <Badge className="h-8 px-3 bg-primary-light text-primary hover:bg-primary-light text-sm whitespace-nowrap">
                                    {initialGroups.find((g: Group) => g.id === selectedGroupId)?.name}
                                </Badge>
                            )}
                            <CsvManager teamId={teamId} members={initialMembers} />
                        </div>
                    </div>

                    <div className="flex gap-2 w-full xl:w-auto justify-end items-center overflow-x-auto">
                        {selectedMemberIds.length > 0 ? (
                            <>
                                <span className="text-sm font-bold text-primary mr-2 whitespace-nowrap">{selectedMemberIds.length}名選択</span>
                                <Button onClick={handleGenerateInvite} className="h-10 rounded-xl bg-primary hover:bg-primary/90 text-white font-bold gap-2 shadow-sm whitespace-nowrap flex-shrink-0"><LinkIcon className="h-4 w-4" /> 招待</Button>
                                <Select onValueChange={handleAssignToGroup}>
                                    <SelectTrigger className="h-10 rounded-xl border-dashed border-primary text-primary font-bold bg-primary-light w-[160px] flex-shrink-0"><SelectValue placeholder="グループへ追加" /></SelectTrigger>
                                    <SelectContent>{initialGroups.filter((g: Group) => g.id !== selectedGroupId).map((g: Group) => (<SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>))}</SelectContent>
                                </Select>
                                {selectedGroupId && (
                                    <Button variant="ghost" onClick={handleRemoveFromGroup} className="h-10 rounded-xl text-red-500 hover:bg-red-50 hover:text-red-600 whitespace-nowrap flex-shrink-0"><UserMinus className="mr-1 h-4 w-4" /> 解除</Button>
                                )}
                                <Button variant="ghost" size="icon" onClick={() => setSelectedMemberIds([])} className="h-10 w-10 rounded-xl flex-shrink-0"><X className="h-4 w-4" /></Button>
                            </>
                        ) : (
                            <Button onClick={() => { setEditMember(null); setIsMemberDialogOpen(true); }} className="rounded-xl font-bold bg-primary hover:bg-primary/90 shadow-md h-10 whitespace-nowrap w-full sm:w-auto"><UserPlus className="mr-2 h-4 w-4" /> メンバー追加</Button>
                        )}
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 bg-[#f8f9fa]">
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                        {filteredMembers.map((member: Member) => {
                            const isChecked = selectedMemberIds.includes(member.id);
                            return (
                                <div
                                    key={member.id}
                                    // ★重要: min-w-0 を追加してFlexアイテムの縮小を許可
                                    className={`relative bg-white p-3 rounded-xl border shadow-sm flex items-center gap-3 transition-all cursor-pointer group w-full ${isChecked ? "border-primary ring-1 ring-primary bg-primary-light/30" : "border-slate-100 hover:shadow-md hover:border-blue-200"}`}
                                    onClick={() => toggleMemberSelect(member.id)}
                                >
                                    <Checkbox
                                        checked={isChecked}
                                        className="rounded-md border-slate-300 data-[state=checked]:bg-primary data-[state=checked]:border-primary flex-shrink-0"
                                    />

                                    <Avatar className="h-10 w-10 border border-white shadow-sm flex-shrink-0"><AvatarImage src={member.avatar_url || ""} className="object-cover" /><AvatarFallback className="bg-primary-light text-primary text-xs font-bold">{member.name[0]}</AvatarFallback></Avatar>

                                    {/* ★重要: min-w-0 と truncate でテキストのはみ出し防止 */}
                                    <div className="flex-1 min-w-0">
                                        <div className="font-bold text-sm text-slate-800 truncate">{member.name}</div>
                                        <div className="text-xs text-slate-500 truncate flex gap-1">
                                            {teamCategory === 'school' && (<span className="bg-slate-100 px-1.5 rounded text-slate-600 truncate">{getGradeLabel(member.graduation_year, gradeConfig)}</span>)}
                                            <span className="truncate">{member.birth_month}月生まれ</span>
                                        </div>
                                    </div>

                                    {/* バッジも縮まないように */}
                                    <div className="flex-shrink-0">
                                        {member.family_id ? <CheckCircle2 className="h-4 w-4 text-green-500" /> : <span className="text-[10px] font-mono bg-slate-100 text-slate-400 px-1 rounded border">{member.claim_code}</span>}
                                    </div>

                                    <Button size="icon" variant="ghost" className="absolute right-2 top-2 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity bg-white/80 hover:bg-white shadow-sm" onClick={(e) => { e.stopPropagation(); openMemberEdit(member); }}><Edit2 size={12} className="text-slate-500" /></Button>
                                </div>
                            );
                        })}
                        {filteredMembers.length === 0 && <div className="col-span-full py-10 text-center text-slate-400 text-sm">該当するメンバーがいません</div>}
                    </div>
                </div>
            </Card>

            {/* ダイアログ類は変更なし (省略) */}
            <Dialog open={isGroupDialogOpen} onOpenChange={setIsGroupDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{editGroup ? "グループ編集" : "新規グループ"}</DialogTitle>
                        <DialogDescription>グループの作成・編集を行います。</DialogDescription>
                    </DialogHeader>
                    <form action={async (fd) => { await upsertGroup(fd); setIsGroupDialogOpen(false); toast.success("保存しました"); }}>
                        <input type="hidden" name="teamId" value={teamId} />
                        <input type="hidden" name="id" value={editGroup?.id || ""} />
                        <div className="space-y-4 py-4">
                            <div className="space-y-2"><Label>グループ名</Label><Input name="name" defaultValue={editGroup?.name} required placeholder="例: Aチーム" /></div>
                            <div className="space-y-2"><Label>親グループ</Label><Select name="parentId" defaultValue={editGroup?.parent_group_id || "none"}><SelectTrigger><SelectValue placeholder="なし" /></SelectTrigger><SelectContent><SelectItem value="none">なし</SelectItem>{initialGroups.filter((g: Group) => g.id !== editGroup?.id).map((g: Group) => (<SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>))}</SelectContent></Select></div>
                        </div>
                        <DialogFooter>{editGroup && <Button type="button" variant="ghost" onClick={async () => { if (confirm("削除?")) { await deleteGroup(editGroup.id, teamId); setIsGroupDialogOpen(false); toast.success("削除しました"); } }}>削除</Button>}<Button type="submit">保存</Button></DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={isMemberDialogOpen} onOpenChange={setIsMemberDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{editMember ? "メンバー編集" : "メンバー追加"}</DialogTitle>
                        <DialogDescription>メンバー情報の入力・編集を行います。</DialogDescription>
                    </DialogHeader>
                    {editMember ? (
                        <form action={async (fd) => { await updateMember(fd); setIsMemberDialogOpen(false); toast.success("保存しました"); }}>
                            <input type="hidden" name="teamId" value={teamId} /><input type="hidden" name="id" value={editMember.id} />
                            <div className="flex justify-center mb-4"><input type="hidden" name="avatar_url" value={editAvatarUrl} /><ImageUpload currentUrl={editAvatarUrl} onUploadComplete={setEditAvatarUrl} folder="members" /></div>
                            <div className="grid gap-4 py-4">
                                <div className="space-y-2"><Label>名前</Label><Input name="name" defaultValue={editMember.name} required /></div>
                                {teamCategory === "school" && <div className="space-y-2"><Label>学年</Label><Select name="gradeOffset" defaultValue={getInitialGradeOffset(editMember.graduation_year)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{gradeConfig.map((opt: any) => (<SelectItem key={opt.offset} value={opt.offset.toString()}>{opt.label}</SelectItem>))}</SelectContent></Select></div>}
                                <div className="space-y-2"><Label>誕生月</Label><Select name="birthMonth" defaultValue={editMember.birth_month.toString()}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Array.from({ length: 12 }, (_, i) => i + 1).map(m => (<SelectItem key={m} value={m.toString()}>{m}月</SelectItem>))}</SelectContent></Select></div>
                            </div>
                            <DialogFooter><Button type="button" variant="ghost" onClick={async () => { if (confirm("削除?")) { await deleteMember(editMember.id, teamId); setIsMemberDialogOpen(false); toast.success("削除しました"); } }}>削除</Button><Button type="submit">保存</Button></DialogFooter>
                        </form>
                    ) : (
                        <form action={async (fd) => { await addMemberSimple(fd); setIsMemberDialogOpen(false); toast.success("登録しました"); }}>
                            <input type="hidden" name="teamId" value={teamId} />
                            <div className="space-y-4 py-4"><div className="space-y-2"><Label>名前</Label><Input name="name" required placeholder="山田 太郎" /></div></div>
                            <DialogFooter><Button type="submit">登録</Button></DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>

            <Dialog open={isInviteDialogOpen} onOpenChange={setIsInviteDialogOpen}>
                <DialogContent><DialogHeader><DialogTitle>招待リンク発行</DialogTitle><DialogDescription>URLをコピーして共有してください。</DialogDescription></DialogHeader><div className="space-y-4 py-4"><div className="flex gap-2"><Input value={inviteUrl} readOnly /><Button size="icon" onClick={() => { navigator.clipboard.writeText(inviteUrl); toast.success("コピーしました"); }}><Copy className="h-4 w-4" /></Button></div></div><DialogFooter><Button onClick={() => setIsInviteDialogOpen(false)}>閉じる</Button></DialogFooter></DialogContent>
            </Dialog>
        </div>
    );
}