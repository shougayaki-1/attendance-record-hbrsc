"use client";

import { useState } from "react";
import {
    upsertGroup, deleteGroup, assignMembersToGroup, removeMembersFromGroup, addMemberSimple, updateMember, deleteMember,
    updateUserRole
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
    Search, FolderOpen, UserPlus, FolderPlus,
    Edit2, CheckCircle2, UserMinus, X,
    Link as LinkIcon, Copy, Shield, Users, UserCog, MailPlus // アイコン追加
} from "lucide-react";
import { getGradeLabel, getCurrentFiscalYear } from "@/lib/grade-logic";
import { ImageUpload } from "@/components/image-upload";
import { CsvManager } from "@/components/csv-manager";
import { Sheet, SheetContent, SheetTrigger, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { useMediaQuery } from "@/hooks/use-media-query";
import { toast } from "sonner";
import { Role, getRoleLabel } from "@/lib/permissions";

// ... (型定義は変更なし)
type Group = { id: string; name: string; parent_group_id: string | null };
type Member = { id: string; name: string; group_ids: string[]; graduation_year: number | null; birth_month: number; avatar_url: string | null; family_id: string | null; claim_code: string };
type TeamUser = { id: string; name: string; email: string; role: Role; is_parent: boolean };
const ROLES: Role[] = ['owner', 'admin', 'manager', 'coach', 'general'];

export function MembersGroupsClient({ teamId, initialGroups, initialMembers, initialTeamUsers, gradeConfig, teamCategory }: any) {
    const [viewMode, setViewMode] = useState<"members" | "roles">("members");

    // ... (既存のState群)
    const [groups, setGroups] = useState<Group[]>(initialGroups);
    const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);

    const [selectedRole, setSelectedRole] = useState<Role | null>(null);
    const [roleSearchQuery, setRoleSearchQuery] = useState("");

    const isDesktop = useMediaQuery("(min-width: 1024px)");
    const [isSheetOpen, setIsSheetOpen] = useState(false);

    // Dialogs
    const [isGroupDialogOpen, setIsGroupDialogOpen] = useState(false);
    const [editGroup, setEditGroup] = useState<Group | null>(null);
    const [isMemberDialogOpen, setIsMemberDialogOpen] = useState(false);
    const [editMember, setEditMember] = useState<Member | null>(null);
    const [editAvatarUrl, setEditAvatarUrl] = useState("");

    const [inviteUrl, setInviteUrl] = useState("");
    const [isInviteDialogOpen, setIsInviteDialogOpen] = useState(false);

    const [isRoleDialogOpen, setIsRoleDialogOpen] = useState(false);
    const [editingUser, setEditingUser] = useState<TeamUser | null>(null);

    // ★追加: スタッフ招待用State
    const [isStaffInviteDialogOpen, setIsStaffInviteDialogOpen] = useState(false);
    const [inviteStaffRole, setInviteStaffRole] = useState<string>("coach");

    // --- フィルタリング ---
    const filteredMembers = initialMembers.filter((m: Member) => {
        const matchSearch = m.name.toLowerCase().includes(searchQuery.toLowerCase());
        const matchGroup = selectedGroupId ? m.group_ids.includes(selectedGroupId) : true;
        return matchSearch && matchGroup;
    });

    const filteredUsers = (initialTeamUsers as TeamUser[]).filter((u) => {
        const matchSearch = u.name.toLowerCase().includes(roleSearchQuery.toLowerCase());
        const matchRole = selectedRole ? u.role === selectedRole : true;
        return matchSearch && matchRole;
    });

    // --- ハンドラ ---
    const handleGroupSelect = (id: string | null) => { setSelectedGroupId(id); setSelectedMemberIds([]); setIsSheetOpen(false); };
    const toggleMemberSelect = (id: string) => { setSelectedMemberIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]); };

    // アクション系 (toast対応済み)
    const handleAssignToGroup = async (targetGroupId: string) => {
        if (selectedMemberIds.length === 0) return;
        await assignMembersToGroup(teamId, targetGroupId, selectedMemberIds);
        setSelectedMemberIds([]);
        toast.success("追加しました");
    };

    const handleRemoveFromGroup = async () => {
        if (!selectedGroupId || selectedMemberIds.length === 0) return;
        if (!confirm("解除しますか？")) return;
        await removeMembersFromGroup(teamId, selectedGroupId, selectedMemberIds);
        setSelectedMemberIds([]);
        toast.success("解除しました");
    };

    // 保護者招待 (子供紐付けあり)
    const handleGenerateInvite = async () => {
        if (selectedMemberIds.length === 0) return;
        try {
            // 第3引数 role は指定しない（デフォルト: general）
            const token = await createMemberInvite(teamId, selectedMemberIds);
            setInviteUrl(`${window.location.origin}/invite/member/${token}`);
            setIsInviteDialogOpen(true);
        } catch { toast.error("エラー"); }
    };

    // ★追加: スタッフ招待 (子供なし・権限指定)
    const handleGenerateStaffInvite = async () => {
        try {
            // memberIds は空配列、role を指定
            const token = await createMemberInvite(teamId, [], inviteStaffRole);
            setInviteUrl(`${window.location.origin}/invite/member/${token}`);
            setIsStaffInviteDialogOpen(false);
            setIsInviteDialogOpen(true);
            toast.success("リンクを発行しました");
        } catch { toast.error("発行エラー"); }
    };

    const openMemberEdit = (member: Member) => { setEditMember(member); setEditAvatarUrl(member.avatar_url || ""); setIsMemberDialogOpen(true); };
    const getInitialGradeOffset = (gradYear: number | null) => { if (!gradYear) return "0"; return (gradYear - getCurrentFiscalYear()).toString(); };

    const handleRoleSelect = (role: Role | null) => { setSelectedRole(role); setIsSheetOpen(false); };
    const openRoleEdit = (user: TeamUser) => { setEditingUser(user); setIsRoleDialogOpen(true); };
    const handleUpdateRole = async (newRole: string) => {
        if (!editingUser) return;
        try {
            await updateUserRole(teamId, editingUser.id, newRole as Role);
            toast.success("権限を変更しました");
            setIsRoleDialogOpen(false);
        } catch (e: any) { toast.error(e.message); }
    };

    // サイドコンテンツ (変更なし、省略せず記載)
    const SideTreeContent = viewMode === "members" ? (
        <div className="flex flex-col h-full bg-white">
            <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                <h3 className="font-bold text-slate-700 font-poppins text-sm tracking-wide">GROUPS</h3>
                <Button size="icon" variant="ghost" onClick={() => { setEditGroup(null); setIsGroupDialogOpen(true); }} className="h-8 w-8 text-primary hover:bg-primary-light"><FolderPlus className="h-4 w-4" /></Button>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
                <div className={`p-3 rounded-xl cursor-pointer text-sm font-medium flex items-center justify-between transition-all ${selectedGroupId === null ? "bg-primary-light text-primary border border-blue-100 font-bold" : "text-slate-600 hover:bg-slate-50"}`} onClick={() => handleGroupSelect(null)}>
                    <div className="flex items-center gap-2"><FolderOpen className="h-4 w-4" /><span>全員</span></div>
                    <Badge variant="secondary" className="bg-white text-slate-500">{initialMembers.length}</Badge>
                </div>
                {groups.map((group: Group) => {
                    const count = initialMembers.filter((m: Member) => m.group_ids.includes(group.id)).length;
                    const isSelected = selectedGroupId === group.id;
                    return (
                        <div key={group.id} className={`group relative p-3 rounded-xl cursor-pointer text-sm font-medium flex items-center justify-between transition-all ${isSelected ? "bg-primary-light text-primary border border-blue-100 font-bold" : "text-slate-600 hover:bg-slate-50"}`} onClick={() => handleGroupSelect(group.id)}>
                            <div className="flex items-center gap-2 truncate"><FolderOpen className={isSelected ? "text-primary" : "text-slate-400"} size={16} /><span className="truncate">{group.name}</span></div>
                            <div className="flex items-center gap-1"><Badge variant="secondary" className="bg-white text-slate-500 shadow-sm">{count}</Badge><div className="hidden group-hover:flex ml-1"><Button size="icon" variant="ghost" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); setEditGroup(group); setIsGroupDialogOpen(true); }}><Edit2 size={12} /></Button></div></div>
                        </div>
                    );
                })}
            </div>
        </div>
    ) : (
        <div className="flex flex-col h-full bg-white">
            <div className="p-4 border-b border-slate-100 bg-slate-50/50">
                <h3 className="font-bold text-slate-700 font-poppins text-sm tracking-wide">ROLES</h3>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
                <div className={`p-3 rounded-xl cursor-pointer text-sm font-medium flex items-center justify-between transition-all ${selectedRole === null ? "bg-primary-light text-primary border border-blue-100 font-bold" : "text-slate-600 hover:bg-slate-50"}`} onClick={() => handleRoleSelect(null)}>
                    <div className="flex items-center gap-2"><Users className="h-4 w-4" /><span>全員</span></div>
                    <Badge variant="secondary" className="bg-white text-slate-500">{initialTeamUsers.length}</Badge>
                </div>
                {ROLES.map((role) => {
                    const count = (initialTeamUsers as TeamUser[]).filter(u => u.role === role).length;
                    const isSelected = selectedRole === role;
                    return (
                        <div key={role} className={`p-3 rounded-xl cursor-pointer text-sm font-medium flex items-center justify-between transition-all ${isSelected ? "bg-primary-light text-primary border border-blue-100 font-bold" : "text-slate-600 hover:bg-slate-50"}`} onClick={() => handleRoleSelect(role)}>
                            <div className="flex items-center gap-2"><Shield className="h-4 w-4" /><span>{getRoleLabel(role)}</span></div>
                            <Badge variant="secondary" className="bg-white text-slate-500">{count}</Badge>
                        </div>
                    );
                })}
            </div>
        </div>
    );

    return (
        <div className="h-[calc(100vh-200px)] min-h-[600px] flex flex-col">
            {/* 上部タブ切り替え */}
            <div className="mb-4">
                <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as any)} className="w-full">
                    <TabsList className="bg-white p-1 rounded-xl border border-slate-200 w-full sm:w-auto grid grid-cols-2">
                        <TabsTrigger value="members" className="rounded-lg data-[state=active]:bg-primary-light data-[state=active]:text-primary font-bold"><Users className="mr-2 h-4 w-4" /> 選手 (メンバー)</TabsTrigger>
                        <TabsTrigger value="roles" className="rounded-lg data-[state=active]:bg-primary-light data-[state=active]:text-primary font-bold"><UserCog className="mr-2 h-4 w-4" /> スタッフ (権限)</TabsTrigger>
                    </TabsList>
                </Tabs>
            </div>

            <div className="flex flex-col lg:flex-row gap-6 flex-1 overflow-hidden">
                {/* モバイル用: 選択ボタン */}
                {!isDesktop && (
                    <div className="mb-2 lg:hidden">
                        <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
                            <SheetTrigger asChild>
                                <Button variant="outline" className="w-full justify-between rounded-xl border-slate-300 h-12 bg-white">
                                    <span className="flex items-center gap-2 text-slate-700">
                                        {viewMode === "members" ? <FolderOpen className="h-4 w-4 text-primary" /> : <Shield className="h-4 w-4 text-primary" />}
                                        {viewMode === "members" ? (selectedGroupId ? groups.find(g => g.id === selectedGroupId)?.name : "全員") : (selectedRole ? getRoleLabel(selectedRole) : "全員")}
                                    </span>
                                    <span className="text-xs text-primary font-bold">変更</span>
                                </Button>
                            </SheetTrigger>
                            <SheetContent side="left" className="p-0 w-80">
                                <SheetHeader className="sr-only"><SheetTitle>Menu</SheetTitle><SheetDescription>Menu</SheetDescription></SheetHeader>
                                {SideTreeContent}
                            </SheetContent>
                        </Sheet>
                    </div>
                )}

                {/* PC用: 左サイド */}
                {isDesktop && (
                    <Card className="w-80 flex-shrink-0 flex flex-col border-0 shadow-soft rounded-2xl overflow-hidden h-full">
                        {SideTreeContent}
                    </Card>
                )}

                {/* 右サイド */}
                <Card className="flex-1 flex flex-col border-0 shadow-soft rounded-2xl overflow-hidden h-full bg-white">
                    {viewMode === "members" ? (
                        <>
                            {/* メンバーモード ツールバー */}
                            <div className="p-4 border-b border-slate-100 flex flex-col xl:flex-row justify-between gap-4 items-center bg-white sticky top-0 z-10">
                                <div className="flex items-center gap-2 w-full xl:w-auto">
                                    <Input placeholder="名前で検索..." className="bg-slate-50 border-slate-200 rounded-xl focus:ring-primary h-10 w-full xl:w-64" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
                                    <CsvManager teamId={teamId} members={initialMembers} />
                                </div>
                                <div className="flex gap-2 w-full xl:w-auto justify-end items-center overflow-x-auto">
                                    {selectedMemberIds.length > 0 ? (
                                        <>
                                            <span className="text-sm font-bold text-primary mr-2 whitespace-nowrap">{selectedMemberIds.length}名</span>
                                            <Button onClick={handleGenerateInvite} className="h-10 rounded-xl bg-primary hover:bg-primary/90 text-white font-bold gap-2 shadow-sm whitespace-nowrap"><LinkIcon className="h-4 w-4" /> 招待</Button>
                                            <Select onValueChange={handleAssignToGroup}>
                                                <SelectTrigger className="h-10 rounded-xl border-dashed border-primary text-primary font-bold bg-primary-light w-[140px]"><SelectValue placeholder="追加" /></SelectTrigger>
                                                <SelectContent>{groups.filter(g => g.id !== selectedGroupId).map(g => (<SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>))}</SelectContent>
                                            </Select>
                                            {selectedGroupId && <Button variant="ghost" onClick={handleRemoveFromGroup} className="h-10 rounded-xl text-red-500 hover:bg-red-50"><UserMinus className="h-4 w-4" /></Button>}
                                            <Button variant="ghost" size="icon" onClick={() => setSelectedMemberIds([])} className="h-10 w-10 rounded-xl"><X className="h-4 w-4" /></Button>
                                        </>
                                    ) : (
                                        <Button onClick={() => { setEditMember(null); setIsMemberDialogOpen(true); }} className="rounded-xl font-bold bg-primary hover:bg-primary/90 shadow-md h-10 whitespace-nowrap"><UserPlus className="mr-2 h-4 w-4" /> 追加</Button>
                                    )}
                                </div>
                            </div>
                            {/* メンバーリスト */}
                            <div className="flex-1 overflow-y-auto p-4 bg-[#f8f9fa]">
                                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                                    {filteredMembers.map((member: Member) => {
                                        const isChecked = selectedMemberIds.includes(member.id);
                                        return (
                                            <div key={member.id} className={`relative bg-white p-3 rounded-xl border shadow-sm flex items-center gap-3 transition-all cursor-pointer group ${isChecked ? "border-primary ring-1 ring-primary bg-primary-light/30" : "border-slate-100 hover:shadow-md hover:border-blue-200"}`} onClick={() => toggleMemberSelect(member.id)}>
                                                <Checkbox checked={isChecked} className="rounded-md border-slate-300 data-[state=checked]:bg-primary" />
                                                <Avatar className="h-10 w-10 border border-white shadow-sm flex-shrink-0"><AvatarImage src={member.avatar_url || ""} /><AvatarFallback className="bg-primary-light text-primary text-xs font-bold">{member.name[0]}</AvatarFallback></Avatar>
                                                <div className="flex-1 min-w-0">
                                                    <div className="font-bold text-sm text-slate-800 truncate">{member.name}</div>
                                                    <div className="text-xs text-slate-500 truncate">{teamCategory === 'school' && getGradeLabel(member.graduation_year, gradeConfig)}</div>
                                                </div>
                                                {member.family_id ? <CheckCircle2 className="h-4 w-4 text-green-500 flex-shrink-0" /> : <span className="text-[10px] font-mono bg-slate-100 px-1 rounded border flex-shrink-0">{member.claim_code}</span>}
                                                <Button size="icon" variant="ghost" className="absolute right-2 top-2 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity bg-white/80" onClick={(e) => { e.stopPropagation(); openMemberEdit(member); }}><Edit2 size={12} /></Button>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </>
                    ) : (
                        <>
                            {/* ロールモード ツールバー */}
                            <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row justify-between gap-4 items-center bg-white sticky top-0 z-10">
                                <div className="flex items-center gap-2 w-full sm:w-auto flex-1">
                                    <Input placeholder="スタッフ名で検索..." className="bg-slate-50 border-slate-200 rounded-xl focus:ring-primary h-10 w-full" value={roleSearchQuery} onChange={(e) => setRoleSearchQuery(e.target.value)} />
                                </div>
                                {/* ★追加: スタッフ招待ボタン */}
                                <Button onClick={() => setIsStaffInviteDialogOpen(true)} className="h-10 rounded-xl bg-primary hover:bg-primary/90 text-white font-bold shadow-sm whitespace-nowrap gap-2">
                                    <MailPlus className="h-4 w-4" /> スタッフ招待
                                </Button>
                            </div>

                            {/* ユーザーリスト */}
                            <div className="flex-1 overflow-y-auto p-4 bg-[#f8f9fa]">
                                <div className="space-y-2">
                                    {filteredUsers.map((user) => (
                                        <div key={user.id} className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <Avatar className="h-10 w-10 border border-white shadow-sm"><AvatarFallback className="bg-slate-100 text-slate-600 font-bold">{user.name[0]}</AvatarFallback></Avatar>
                                                <div>
                                                    <div className="font-bold text-sm text-slate-800">{user.name}</div>
                                                    <div className="text-xs text-slate-500">{user.email}</div>
                                                    {user.is_parent && <Badge variant="outline" className="mt-1 text-[9px] border-slate-200 text-slate-500">保護者</Badge>}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <Badge className={`
                                                    ${user.role === 'owner' ? 'bg-black' :
                                                        user.role === 'admin' ? 'bg-primary' :
                                                            user.role === 'manager' ? 'bg-blue-500' :
                                                                user.role === 'coach' ? 'bg-green-500' : 'bg-slate-400'}
                                                `}>
                                                    {getRoleLabel(user.role)}
                                                </Badge>
                                                {user.role !== 'owner' && (
                                                    <Button size="sm" variant="outline" className="rounded-xl h-8" onClick={() => openRoleEdit(user)}>変更</Button>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </>
                    )}
                </Card>
            </div>

            {/* Role Edit Dialog */}
            <Dialog open={isRoleDialogOpen} onOpenChange={setIsRoleDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>権限の変更</DialogTitle>
                        <DialogDescription>{editingUser?.name} さんの権限を変更します。</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <Label>新しい権限</Label>
                        <Select defaultValue={editingUser?.role} onValueChange={handleUpdateRole}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="admin">ADMIN (管理者)</SelectItem>
                                <SelectItem value="manager">MANAGER (運営)</SelectItem>
                                <SelectItem value="coach">COACH (現場)</SelectItem>
                                <SelectItem value="general">GENERAL (一般/保護者)</SelectItem>
                            </SelectContent>
                        </Select>
                        <div className="text-xs text-slate-500 bg-slate-50 p-3 rounded-lg space-y-1">
                            <p><strong>Admin:</strong> チーム設定、メンバー管理が可能</p>
                            <p><strong>Manager:</strong> イベント・お知らせの作成が可能</p>
                            <p><strong>Coach:</strong> 出欠の確認チェックのみ可能</p>
                            <p><strong>General:</strong> 閲覧と自分の子供の出欠のみ</p>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            {/* ★追加: スタッフ招待ダイアログ */}
            <Dialog open={isStaffInviteDialogOpen} onOpenChange={setIsStaffInviteDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>スタッフを招待</DialogTitle>
                        <DialogDescription>
                            子供の紐付けを行わずに、チームの運営メンバーとして招待します。
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="space-y-2">
                            <Label>付与する権限</Label>
                            <Select value={inviteStaffRole} onValueChange={setInviteStaffRole}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="admin">ADMIN (管理者)</SelectItem>
                                    <SelectItem value="manager">MANAGER (運営)</SelectItem>
                                    <SelectItem value="coach">COACH (現場)</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="text-xs text-slate-500 bg-slate-50 p-3 rounded-lg">
                            <p>リンクを受け取った人は、自動的に選択した権限でチームに参加します。</p>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button onClick={handleGenerateStaffInvite} className="w-full bg-primary hover:bg-primary/90 font-bold rounded-xl">招待リンクを発行</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Other Dialogs ... */}
            <Dialog open={isGroupDialogOpen} onOpenChange={setIsGroupDialogOpen}>
                <DialogContent>
                    <DialogHeader><DialogTitle>{editGroup ? "グループ編集" : "新規グループ"}</DialogTitle></DialogHeader>
                    <form action={async (fd) => { await upsertGroup(fd); setIsGroupDialogOpen(false); toast.success("保存しました"); }}>
                        <input type="hidden" name="teamId" value={teamId} />
                        <input type="hidden" name="id" value={editGroup?.id || ""} />
                        <div className="space-y-4 py-4">
                            <div className="space-y-2"><Label>グループ名</Label><Input name="name" defaultValue={editGroup?.name} required /></div>
                            <div className="space-y-2"><Label>親グループ</Label><Select name="parentId" defaultValue={editGroup?.parent_group_id || "none"}><SelectTrigger><SelectValue placeholder="なし" /></SelectTrigger><SelectContent><SelectItem value="none">なし</SelectItem>{initialGroups.filter((g: Group) => g.id !== editGroup?.id).map((g: Group) => (<SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>))}</SelectContent></Select></div>
                        </div>
                        <DialogFooter>{editGroup && <Button type="button" variant="ghost" onClick={async () => { if (confirm("削除?")) { await deleteGroup(editGroup.id, teamId); setIsGroupDialogOpen(false); } }}>削除</Button>}<Button type="submit">保存</Button></DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
            <Dialog open={isMemberDialogOpen} onOpenChange={setIsMemberDialogOpen}>
                <DialogContent>
                    <DialogHeader><DialogTitle>{editMember ? "メンバー編集" : "メンバー追加"}</DialogTitle></DialogHeader>
                    {editMember ? (
                        <form action={async (fd) => { await updateMember(fd); setIsMemberDialogOpen(false); toast.success("保存しました"); }}>
                            <input type="hidden" name="teamId" value={teamId} /><input type="hidden" name="id" value={editMember.id} />
                            <div className="flex justify-center mb-4"><input type="hidden" name="avatar_url" value={editAvatarUrl} /><ImageUpload currentUrl={editAvatarUrl} onUploadComplete={setEditAvatarUrl} folder="members" /></div>
                            <div className="grid gap-4 py-4">
                                <div className="space-y-2"><Label>名前</Label><Input name="name" defaultValue={editMember.name} required /></div>
                                {teamCategory === "school" && <div className="space-y-2"><Label>学年</Label><Select name="gradeOffset" defaultValue={getInitialGradeOffset(editMember.graduation_year)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{gradeConfig.map((opt: any) => (<SelectItem key={opt.offset} value={opt.offset.toString()}>{opt.label}</SelectItem>))}</SelectContent></Select></div>}
                                <div className="space-y-2"><Label>誕生月</Label><Select name="birthMonth" defaultValue={editMember.birth_month.toString()}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Array.from({ length: 12 }, (_, i) => i + 1).map(m => (<SelectItem key={m} value={m.toString()}>{m}月</SelectItem>))}</SelectContent></Select></div>
                            </div>
                            <DialogFooter><Button type="button" variant="ghost" onClick={async () => { if (confirm("削除?")) { await deleteMember(editMember.id, teamId); setIsMemberDialogOpen(false); } }}>削除</Button><Button type="submit">保存</Button></DialogFooter>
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