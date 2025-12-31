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
    Link as LinkIcon, Copy, Shield, Users, UserCog, MailPlus
} from "lucide-react";
import { getGradeLabel, getCurrentFiscalYear } from "@/lib/grade-logic";
import { ImageUpload } from "@/components/image-upload";
import { Sheet, SheetContent, SheetTrigger, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { useMediaQuery } from "@/hooks/use-media-query";
import { toast } from "sonner";
import { Role, getRoleLabel } from "@/lib/permissions";

type Group = { id: string; name: string; parent_group_id: string | null };
type Member = { id: string; name: string; group_ids: string[]; graduation_year: number | null; birth_month: number; avatar_url: string | null; family_id: string | null; claim_code: string };
type TeamUser = { id: string; name: string; email: string; role: Role; is_parent: boolean };
const ROLES: Role[] = ['owner', 'admin', 'manager', 'coach', 'general'];

export function MembersGroupsClient({ teamId, initialGroups, initialMembers, initialTeamUsers, gradeConfig, teamCategory }: any) {
    const [viewMode, setViewMode] = useState<"members" | "roles">("members");
    const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
    const [selectedRole, setSelectedRole] = useState<Role | null>(null);
    const [roleSearchQuery, setRoleSearchQuery] = useState("");

    const isDesktop = useMediaQuery("(min-width: 1024px)");
    const [isSheetOpen, setIsSheetOpen] = useState(false);

    const [isGroupDialogOpen, setIsGroupDialogOpen] = useState(false);
    const [editGroup, setEditGroup] = useState<Group | null>(null);
    const [isMemberDialogOpen, setIsMemberDialogOpen] = useState(false);
    const [editMember, setEditMember] = useState<Member | null>(null);
    const [editAvatarUrl, setEditAvatarUrl] = useState("");
    const [inviteUrl, setInviteUrl] = useState("");
    const [isInviteDialogOpen, setIsInviteDialogOpen] = useState(false);
    const [isRoleDialogOpen, setIsRoleDialogOpen] = useState(false);
    const [editingUser, setEditingUser] = useState<TeamUser | null>(null);
    const [isStaffInviteDialogOpen, setIsStaffInviteDialogOpen] = useState(false);
    const [inviteStaffRole, setInviteStaffRole] = useState<string>("coach");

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

    const handleAction = async (promise: Promise<{ success?: boolean; error?: string }>) => {
        const res = await promise;
        if (res.error) {
            toast.error(res.error);
            return false;
        }
        toast.success("完了しました");
        return true;
    };

    const handleGroupSelect = (id: string | null) => { setSelectedGroupId(id); setSelectedMemberIds([]); setIsSheetOpen(false); };
    const toggleMemberSelect = (id: string) => { setSelectedMemberIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]); };

    const handleAssignToGroup = async (targetGroupId: string) => {
        if (selectedMemberIds.length === 0) return;
        await handleAction(assignMembersToGroup(teamId, targetGroupId, selectedMemberIds));
        setSelectedMemberIds([]);
    };

    const handleRemoveFromGroup = async () => {
        if (!selectedGroupId || selectedMemberIds.length === 0) return;
        if (!confirm("グループから解除しますか？")) return;
        await handleAction(removeMembersFromGroup(teamId, selectedGroupId, selectedMemberIds));
        setSelectedMemberIds([]);
    };

    const handleGenerateInvite = async () => {
        if (selectedMemberIds.length === 0) return;
        try {
            const token = await createMemberInvite(teamId, selectedMemberIds);
            setInviteUrl(`${window.location.origin}/invite/member/${token}`);
            setIsInviteDialogOpen(true);
        } catch { toast.error("招待リンクの作成に失敗しました"); }
    };

    const handleGenerateStaffInvite = async () => {
        try {
            const token = await createMemberInvite(teamId, [], inviteStaffRole);
            setInviteUrl(`${window.location.origin}/invite/member/${token}`);
            setIsStaffInviteDialogOpen(false);
            setIsInviteDialogOpen(true);
        } catch { toast.error("発行エラー"); }
    };

    const openMemberEdit = (member: Member) => { setEditMember(member); setEditAvatarUrl(member.avatar_url || ""); setIsMemberDialogOpen(true); };
    const getInitialGradeOffset = (gradYear: number | null) => { if (!gradYear) return "none"; return (gradYear - getCurrentFiscalYear()).toString(); };

    // ★追加: 権限変更ダイアログを開く関数
    const openRoleEdit = (user: TeamUser) => {
        setEditingUser(user);
        setIsRoleDialogOpen(true);
    };

    const handleUpdateRole = async (newRole: string) => {
        if (!editingUser) return;
        if (await handleAction(updateUserRole(teamId, editingUser.id, newRole as Role))) {
            setIsRoleDialogOpen(false);
        }
    };

    const SideTreeContent = (
        <div className="flex flex-col h-full bg-white">
            <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center text-left">
                <h3 className="font-bold text-slate-700 text-sm">{viewMode === "members" ? "GROUPS" : "ROLES"}</h3>
                {viewMode === "members" && (
                    <Button size="icon" variant="ghost" onClick={() => { setEditGroup(null); setIsGroupDialogOpen(true); }} className="h-8 w-8 text-primary"><FolderPlus className="h-4 w-4" /></Button>
                )}
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1 text-left">
                {viewMode === "members" ? (
                    <>
                        <div className={`p-3 rounded-xl cursor-pointer text-sm font-medium flex items-center justify-between ${selectedGroupId === null ? "bg-primary-light text-primary border" : "text-slate-600"}`} onClick={() => handleGroupSelect(null)}>
                            <div className="flex items-center gap-2"><FolderOpen className="h-4 w-4" /><span>全員</span></div>
                            <Badge variant="secondary" className="bg-white">{initialMembers.length}</Badge>
                        </div>
                        {initialGroups.map((group: Group) => (
                            <div key={group.id} className={`group p-3 rounded-xl cursor-pointer text-sm font-medium flex items-center justify-between ${selectedGroupId === group.id ? "bg-primary-light text-primary border" : "text-slate-600 hover:bg-slate-50"}`} onClick={() => handleGroupSelect(group.id)}>
                                <div className="flex items-center gap-2 truncate"><FolderOpen className="h-4 w-4" /><span className="truncate">{group.name}</span></div>
                                <Button size="icon" variant="ghost" className="h-6 w-6 opacity-0 group-hover:opacity-100" onClick={(e) => { e.stopPropagation(); setEditGroup(group); setIsGroupDialogOpen(true); }}><Edit2 size={12} /></Button>
                            </div>
                        ))}
                    </>
                ) : (
                    <>
                        <div className={`p-3 rounded-xl cursor-pointer text-sm font-medium flex items-center justify-between ${selectedRole === null ? "bg-primary-light text-primary border" : "text-slate-600"}`} onClick={() => { setSelectedRole(null); setIsSheetOpen(false); }}>
                            <div className="flex items-center gap-2"><Users className="h-4 w-4" /><span>全員</span></div>
                            <Badge variant="secondary" className="bg-white">{initialTeamUsers.length}</Badge>
                        </div>
                        {ROLES.map((role) => (
                            <div key={role} className={`p-3 rounded-xl cursor-pointer text-sm font-medium flex items-center justify-between ${selectedRole === role ? "bg-primary-light text-primary border" : "text-slate-600 hover:bg-slate-50"}`} onClick={() => { setSelectedRole(role); setIsSheetOpen(false); }}>
                                <div className="flex items-center gap-2"><Shield className="h-4 w-4" /><span>{getRoleLabel(role)}</span></div>
                            </div>
                        ))}
                    </>
                )}
            </div>
        </div>
    );

    return (
        <div className="h-[calc(100vh-200px)] min-h-[600px] flex flex-col text-left">
            <div className="mb-4">
                <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as any)} className="w-full">
                    <TabsList className="bg-white p-1 rounded-xl border w-full sm:w-auto grid grid-cols-2">
                        <TabsTrigger value="members" className="rounded-lg data-[state=active]:bg-primary-light data-[state=active]:text-primary font-bold"><Users className="mr-2 h-4 w-4" /> 選手</TabsTrigger>
                        <TabsTrigger value="roles" className="rounded-lg data-[state=active]:bg-primary-light data-[state=active]:text-primary font-bold"><UserCog className="mr-2 h-4 w-4" /> スタッフ</TabsTrigger>
                    </TabsList>
                </Tabs>
            </div>

            <div className="flex flex-col lg:flex-row gap-6 flex-1 overflow-hidden">
                {!isDesktop && (
                    <div className="lg:hidden mb-4">
                        <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
                            <SheetTrigger asChild>
                                <Button variant="outline" className="w-full justify-between rounded-xl h-12 bg-white">
                                    <span className="flex items-center gap-2">
                                        {viewMode === "members" ? <FolderOpen className="h-4 w-4" /> : <Shield className="h-4 w-4" />}
                                        {viewMode === "members" ? (selectedGroupId ? initialGroups.find((g: any) => g.id === selectedGroupId)?.name : "全員") : (selectedRole ? getRoleLabel(selectedRole) : "全員")}
                                    </span>
                                    <span className="text-xs text-primary font-bold">絞り込み</span>
                                </Button>
                            </SheetTrigger>
                            <SheetContent side="left" className="p-0 w-80">{SideTreeContent}</SheetContent>
                        </Sheet>
                    </div>
                )}

                {isDesktop && <Card className="w-72 flex-shrink-0 flex flex-col border-0 shadow-soft rounded-2xl overflow-hidden h-full">{SideTreeContent}</Card>}

                <Card className="flex-1 flex flex-col border-0 shadow-soft rounded-2xl overflow-hidden h-full bg-white">
                    <div className="p-4 border-b flex flex-col sm:flex-row justify-between gap-4 items-center sticky top-0 z-10 bg-white">
                        <div className="flex items-center gap-2 w-full sm:w-auto flex-1">
                            <Input placeholder="名前で検索..." className="rounded-xl h-10" value={viewMode === "members" ? searchQuery : roleSearchQuery} onChange={(e) => viewMode === "members" ? setSearchQuery(e.target.value) : setRoleSearchQuery(e.target.value)} />
                        </div>
                        <div className="flex gap-2 w-full sm:w-auto justify-end">
                            {viewMode === "members" ? (
                                selectedMemberIds.length > 0 ? (
                                    <>
                                        <Button onClick={handleGenerateInvite} className="h-10 rounded-xl font-bold"><LinkIcon className="h-4 w-4 mr-2" /> 招待</Button>
                                        <Select onValueChange={handleAssignToGroup}>
                                            <SelectTrigger className="h-10 rounded-xl w-[120px]"><SelectValue placeholder="追加" /></SelectTrigger>
                                            <SelectContent>{initialGroups.map((g: any) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}</SelectContent>
                                        </Select>
                                        {selectedGroupId && <Button variant="ghost" onClick={handleRemoveFromGroup} className="h-10 text-red-500"><UserMinus className="h-4 w-4" /></Button>}
                                        <Button variant="ghost" onClick={() => setSelectedMemberIds([])} className="h-10"><X className="h-4 w-4" /></Button>
                                    </>
                                ) : (
                                    <Button onClick={() => { setEditMember(null); setIsMemberDialogOpen(true); }} className="rounded-xl font-bold h-10"><UserPlus className="mr-2 h-4 w-4" /> 追加</Button>
                                )
                            ) : (
                                <Button onClick={() => setIsStaffInviteDialogOpen(true)} className="rounded-xl font-bold h-10"><MailPlus className="mr-2 h-4 w-4" /> スタッフ招待</Button>
                            )}
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 bg-slate-50/50">
                        {viewMode === "members" ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                                {filteredMembers.map((member: Member) => (
                                    <div key={member.id} className={`relative bg-white p-3 rounded-xl border shadow-sm flex items-center gap-3 transition-all cursor-pointer group ${selectedMemberIds.includes(member.id) ? "border-primary ring-1 ring-primary" : "hover:border-blue-200"}`} onClick={() => toggleMemberSelect(member.id)}>
                                        <Checkbox checked={selectedMemberIds.includes(member.id)} className="rounded-md" />
                                        <Avatar className="h-10 w-10 border shadow-sm"><AvatarImage src={member.avatar_url || ""} /><AvatarFallback className="bg-primary-light text-primary text-xs font-bold">{member.name[0]}</AvatarFallback></Avatar>
                                        <div className="flex-1 min-w-0">
                                            <div className="font-bold text-sm text-slate-800 truncate">{member.name}</div>
                                            <div className="text-[10px] text-slate-400">{teamCategory === 'school' && getGradeLabel(member.graduation_year, gradeConfig)}</div>
                                        </div>
                                        <Button size="icon" variant="ghost" className="h-8 w-8 opacity-0 group-hover:opacity-100" onClick={(e) => { e.stopPropagation(); openMemberEdit(member); }}><Edit2 size={14} /></Button>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {filteredUsers.map((user) => (
                                    <div key={user.id} className="bg-white p-4 rounded-xl border shadow-sm flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <Avatar className="h-10 w-10 border shadow-sm"><AvatarFallback className="bg-slate-100 text-slate-600 font-bold">{user.name[0]}</AvatarFallback></Avatar>
                                            <div className="text-left">
                                                <div className="font-bold text-sm text-slate-800">{user.name}</div>
                                                <div className="text-xs text-slate-400">{user.email}</div>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Badge variant="outline" className="font-bold text-primary border-primary bg-primary/5">{getRoleLabel(user.role)}</Badge>
                                            {user.role !== 'owner' && <Button size="sm" variant="ghost" className="rounded-xl" onClick={() => openRoleEdit(user)}>変更</Button>}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </Card>
            </div>

            {/* Dialogs */}
            <Dialog open={isRoleDialogOpen} onOpenChange={setIsRoleDialogOpen}>
                <DialogContent>
                    <DialogHeader className="text-left"><DialogTitle>権限の変更</DialogTitle></DialogHeader>
                    <div className="space-y-4 py-4 text-left">
                        <Label>新しい権限</Label>
                        <Select defaultValue={editingUser?.role} onValueChange={handleUpdateRole}>
                            <SelectTrigger className="h-11 rounded-xl"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="admin">ADMIN (管理者)</SelectItem>
                                <SelectItem value="manager">MANAGER (運営)</SelectItem>
                                <SelectItem value="coach">COACH (現場)</SelectItem>
                                <SelectItem value="general">GENERAL (一般)</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </DialogContent>
            </Dialog>

            <Dialog open={isGroupDialogOpen} onOpenChange={setIsGroupDialogOpen}>
                <DialogContent>
                    <DialogHeader className="text-left"><DialogTitle>{editGroup ? "グループ編集" : "新規グループ"}</DialogTitle></DialogHeader>
                    <form action={async (fd) => { if (await handleAction(upsertGroup(fd))) setIsGroupDialogOpen(false); }} className="space-y-4 py-4 text-left">
                        <input type="hidden" name="teamId" value={teamId} /><input type="hidden" name="id" value={editGroup?.id || ""} />
                        <div className="space-y-2"><Label>グループ名</Label><Input name="name" defaultValue={editGroup?.name} required className="rounded-xl h-11" /></div>
                        <div className="space-y-2"><Label>親グループ</Label><Select name="parentId" defaultValue={editGroup?.parent_group_id || "none"}><SelectTrigger className="rounded-xl h-11"><SelectValue placeholder="なし" /></SelectTrigger><SelectContent><SelectItem value="none">なし</SelectItem>{initialGroups.filter((g: any) => g.id !== editGroup?.id).map((g: any) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}</SelectContent></Select></div>
                        <DialogFooter className="pt-4">
                            {editGroup && <Button type="button" variant="ghost" className="text-red-500" onClick={async () => { if (confirm("削除しますか？")) { await handleAction(deleteGroup(editGroup.id, teamId)); setIsGroupDialogOpen(false); } }}>削除</Button>}
                            <Button type="submit" className="rounded-xl px-8">保存</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={isMemberDialogOpen} onOpenChange={setIsMemberDialogOpen}>
                <DialogContent>
                    <DialogHeader className="text-left"><DialogTitle>{editMember ? "メンバー編集" : "メンバー追加"}</DialogTitle></DialogHeader>
                    <form action={async (fd) => {
                        const res = editMember ? await updateMember(fd) : await addMemberSimple(fd);
                        if (await handleAction(Promise.resolve(res))) setIsMemberDialogOpen(false);
                    }} className="space-y-4 py-4 text-left">
                        <input type="hidden" name="teamId" value={teamId} /><input type="hidden" name="id" value={editMember?.id || ""} />
                        {editMember && <div className="flex justify-center mb-4"><input type="hidden" name="avatar_url" value={editAvatarUrl} /><ImageUpload currentUrl={editAvatarUrl} onUploadComplete={setEditAvatarUrl} folder="members" /></div>}
                        <div className="space-y-2"><Label>名前</Label><Input name="name" defaultValue={editMember?.name} required className="rounded-xl h-11" /></div>
                        {editMember && teamCategory === "school" && (
                            <div className="space-y-2"><Label>学年</Label><Select name="gradeOffset" defaultValue={getInitialGradeOffset(editMember.graduation_year)}><SelectTrigger className="rounded-xl h-11"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">指定なし</SelectItem>{gradeConfig.map((opt: any) => <SelectItem key={opt.offset} value={opt.offset.toString()}>{opt.label}</SelectItem>)}</SelectContent></Select></div>
                        )}
                        {editMember && (
                            <div className="space-y-2"><Label>誕生月</Label><Select name="birthMonth" defaultValue={editMember.birth_month.toString()}><SelectTrigger className="rounded-xl h-11"><SelectValue /></SelectTrigger><SelectContent>{Array.from({ length: 12 }, (_, i) => i + 1).map(m => <SelectItem key={m} value={m.toString()}>{m}月</SelectItem>)}</SelectContent></Select></div>
                        )}
                        <DialogFooter className="pt-4">
                            {editMember && <Button type="button" variant="ghost" className="text-red-500" onClick={async () => { if (confirm("削除しますか？")) { await handleAction(deleteMember(editMember.id, teamId)); setIsMemberDialogOpen(false); } }}>削除</Button>}
                            <Button type="submit" className="rounded-xl px-8">保存</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={isStaffInviteDialogOpen} onOpenChange={setIsStaffInviteDialogOpen}>
                <DialogContent>
                    <DialogHeader className="text-left"><DialogTitle>スタッフを招待</DialogTitle></DialogHeader>
                    <div className="space-y-4 py-4 text-left">
                        <div className="space-y-2"><Label>付与する権限</Label>
                            <Select value={inviteStaffRole} onValueChange={setInviteStaffRole}>
                                <SelectTrigger className="h-11 rounded-xl"><SelectValue /></SelectTrigger>
                                <SelectContent><SelectItem value="admin">ADMIN (管理者)</SelectItem><SelectItem value="manager">MANAGER (運営)</SelectItem><SelectItem value="coach">COACH (現場)</SelectItem></SelectContent>
                            </Select>
                        </div>
                        <Button onClick={handleGenerateStaffInvite} className="w-full h-12 rounded-xl font-bold mt-4">招待リンクを発行</Button>
                    </div>
                </DialogContent>
            </Dialog>

            <Dialog open={isInviteDialogOpen} onOpenChange={setIsInviteDialogOpen}>
                <DialogContent>
                    <DialogHeader className="text-left"><DialogTitle>招待リンク発行</DialogTitle><DialogDescription>URLをコピーして共有してください。</DialogDescription></DialogHeader>
                    <div className="flex gap-2 py-4"><Input value={inviteUrl} readOnly className="rounded-xl h-11" /><Button onClick={() => { navigator.clipboard.writeText(inviteUrl); toast.success("コピーしました"); }} className="rounded-xl"><Copy className="h-4 w-4" /></Button></div>
                    <DialogFooter><Button onClick={() => setIsInviteDialogOpen(false)} className="rounded-xl">閉じる</Button></DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}