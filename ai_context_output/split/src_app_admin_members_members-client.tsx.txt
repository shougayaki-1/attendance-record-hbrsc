"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
    Table, TableBody, TableCell, TableHead, TableHeader, TableRow
} from "@/components/ui/table";
import {
    Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { MoreHorizontal, Search, Trash2, UserX, Copy, ShieldAlert, Edit2, Link as LinkIcon } from "lucide-react";
import { deleteMember, unlinkMember, updateMember } from "./actions";
import { createMemberInvite } from "./invite-actions";
import { getGradeLabel, DEFAULT_GRADE_CONFIG, GradeConfig, getCurrentFiscalYear } from "@/lib/grade-logic";
import { ImageUpload } from "@/components/image-upload";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { CsvManager } from "./csv-manager"; // ★CSV機能のインポート

type TeamData = {
    name: string;
    category: "school" | "general";
    grade_config?: GradeConfig[];
};

type MemberType = {
    id: string;
    name: string;
    birth_month: number;
    graduation_year: number | null;
    claim_code: string;
    family_id: string | null;
    team_id: string;
    teams: TeamData;
    avatar_url?: string | null;
};

type Props = {
    members: MemberType[];
    teams: { id: string; name: string }[];
};

export function MembersClient({ members, teams }: Props) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const currentTeamId = searchParams.get("teamId") || "";

    const [searchQuery, setSearchQuery] = useState("");
    const [editingMember, setEditingMember] = useState<MemberType | null>(null);
    const [editAvatarUrl, setEditAvatarUrl] = useState("");
    const [isEditOpen, setIsEditOpen] = useState(false);

    const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
    const [inviteUrl, setInviteUrl] = useState("");
    const [isInviteDialogOpen, setIsInviteDialogOpen] = useState(false);

    const filteredMembers = members.filter((member) => {
        if (searchQuery && !member.name.toLowerCase().includes(searchQuery.toLowerCase())) {
            return false;
        }
        return true;
    });

    const handleTeamChange = (value: string) => {
        setSearchQuery("");
        setSelectedMemberIds([]);
        router.push(`/admin/members?teamId=${value}`);
    };

    const toggleSelect = (id: string) => {
        setSelectedMemberIds(prev =>
            prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
        );
    };

    const handleGenerateInvite = async () => {
        if (selectedMemberIds.length === 0) return;
        try {
            const token = await createMemberInvite(currentTeamId, selectedMemberIds);
            const url = `${window.location.origin}/invite/member/${token}`;
            setInviteUrl(url);
            setIsInviteDialogOpen(true);
        } catch (e) {
            alert("招待リンクの生成に失敗しました");
        }
    };

    const handleDelete = async (id: string, name: string) => {
        if (confirm(`【危険】本当に「${name}」を削除しますか？\n\n・この操作は取り消せません。\n・関連する出欠データも全て削除されます。`)) {
            await deleteMember(id);
        }
    };

    const handleUnlink = async (id: string, name: string) => {
        if (confirm(`「${name}」の家族連携を解除しますか？`)) {
            await unlinkMember(id);
        }
    };

    const copyCode = (code: string) => {
        navigator.clipboard.writeText(code);
        alert(`コード ${code} をコピーしました`);
    };

    const openEdit = (member: MemberType) => {
        setEditingMember(member);
        setEditAvatarUrl(member.avatar_url || "");
        setIsEditOpen(true);
    };

    const handleUpdate = async (formData: FormData) => {
        await updateMember(formData);
        setIsEditOpen(false);
        setEditingMember(null);
    };

    const getInitialGradeOffset = (gradYear: number | null) => {
        if (!gradYear) return "0";
        const currentFY = getCurrentFiscalYear();
        return (gradYear - currentFY).toString();
    };

    const copyInviteUrl = () => {
        navigator.clipboard.writeText(inviteUrl);
        alert("招待URLをコピーしました");
    };

    return (
        <div className="space-y-6">
            {/* ツールバーエリア */}
            <div className="bg-white p-6 rounded-lg border shadow-sm space-y-4">
                <div>
                    <label className="text-sm font-medium text-gray-700 mb-1 block">操作するチームを選択</label>
                    <Select value={currentTeamId} onValueChange={handleTeamChange}>
                        <SelectTrigger className="w-full sm:w-[300px]"><SelectValue placeholder="チームを選択してください" /></SelectTrigger>
                        <SelectContent>
                            {teams.map((team) => (
                                <SelectItem key={team.id} value={team.id}>{team.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>

                {currentTeamId && (
                    <div className="flex flex-col sm:flex-row gap-4 justify-between items-end pt-2 border-t">
                        {/* 検索ボックス */}
                        <div className="flex items-center gap-2 w-full sm:w-auto">
                            <Search className="h-4 w-4 text-gray-400" />
                            <Input
                                placeholder="名前で検索..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full sm:w-[250px] border-none shadow-none focus-visible:ring-0 px-0"
                            />
                        </div>

                        {/* アクションボタン群 */}
                        <div className="flex gap-2 w-full sm:w-auto justify-end">
                            {/* CSV機能 */}
                            <CsvManager teamId={currentTeamId} members={filteredMembers} />

                            {/* 一括招待ボタン */}
                            {selectedMemberIds.length > 0 && (
                                <Button onClick={handleGenerateInvite} className="gap-2 bg-blue-600 hover:bg-blue-700 text-white animate-in fade-in slide-in-from-bottom-2">
                                    <LinkIcon className="h-4 w-4" />
                                    {selectedMemberIds.length}名を招待
                                </Button>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* メインエリア */}
            {!currentTeamId ? (
                <div className="flex flex-col items-center justify-center py-16 bg-slate-50 border border-dashed rounded-lg text-center">
                    <ShieldAlert className="h-12 w-12 text-slate-300 mb-4" />
                    <h3 className="text-lg font-medium text-slate-600">チームが選択されていません</h3>
                    <p className="text-sm text-slate-400 max-w-sm mt-2">メンバー管理を行うには、上のボックスから操作対象のチームを選択してください。</p>
                </div>
            ) : (
                <div className="rounded-md border bg-white overflow-hidden shadow-sm">
                    <Table>
                        <TableHeader className="bg-slate-50">
                            <TableRow>
                                <TableHead className="w-[40px] text-center"></TableHead>
                                <TableHead>名前</TableHead>
                                <TableHead>学年 / 誕生月</TableHead>
                                <TableHead>ステータス</TableHead>
                                <TableHead className="text-right">操作</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredMembers.length > 0 ? (
                                filteredMembers.map((member) => (
                                    <TableRow key={member.id} className={selectedMemberIds.includes(member.id) ? "bg-blue-50" : ""}>
                                        <TableCell className="text-center">
                                            <Checkbox
                                                checked={selectedMemberIds.includes(member.id)}
                                                onCheckedChange={() => toggleSelect(member.id)}
                                                aria-label="Select member"
                                            />
                                        </TableCell>
                                        <TableCell className="font-medium">
                                            <div className="flex items-center gap-3">
                                                <Avatar className="h-8 w-8">
                                                    <AvatarImage src={member.avatar_url || ""} className="object-cover" />
                                                    <AvatarFallback className="bg-slate-200 text-xs">{member.name.slice(0, 1)}</AvatarFallback>
                                                </Avatar>
                                                {member.name}
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-sm text-gray-500">
                                            {member.teams.category === 'school'
                                                ? getGradeLabel(member.graduation_year, member.teams.grade_config || DEFAULT_GRADE_CONFIG)
                                                : '一般'}
                                            {' '}({member.birth_month}月)
                                        </TableCell>
                                        <TableCell>
                                            {member.family_id ? (
                                                <Badge variant="secondary" className="bg-green-100 text-green-700 hover:bg-green-100">連携済み</Badge>
                                            ) : (
                                                <div className="flex items-center gap-2">
                                                    <code className="bg-slate-100 px-2 py-0.5 rounded text-xs font-mono font-bold text-blue-600 border">{member.claim_code}</code>
                                                </div>
                                            )}
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" className="h-8 w-8 p-0"><MoreHorizontal className="h-4 w-4" /></Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end">
                                                    <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                                    <DropdownMenuItem onClick={() => openEdit(member)}>
                                                        <Edit2 className="mr-2 h-4 w-4" /> 編集する
                                                    </DropdownMenuItem>
                                                    {member.family_id && (
                                                        <DropdownMenuItem onClick={() => handleUnlink(member.id, member.name)} className="text-orange-600">
                                                            <UserX className="mr-2 h-4 w-4" /> 連携解除
                                                        </DropdownMenuItem>
                                                    )}
                                                    <DropdownMenuSeparator />
                                                    <DropdownMenuItem onClick={() => handleDelete(member.id, member.name)} className="text-red-600 focus:text-red-600">
                                                        <Trash2 className="mr-2 h-4 w-4" /> 削除する
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </TableCell>
                                    </TableRow>
                                ))
                            ) : (
                                <TableRow>
                                    <TableCell colSpan={5} className="h-32 text-center text-gray-400">メンバーが見つかりません</TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </div>
            )}

            {/* 編集ダイアログ */}
            <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
                <DialogContent>
                    <DialogHeader><DialogTitle>メンバー情報の編集</DialogTitle></DialogHeader>
                    {editingMember && (
                        <form action={handleUpdate} className="space-y-4 py-2">
                            <input type="hidden" name="id" value={editingMember.id} />

                            <div className="flex justify-center mb-4">
                                <input type="hidden" name="avatar_url" value={editAvatarUrl} />
                                <ImageUpload
                                    currentUrl={editAvatarUrl}
                                    onUploadComplete={setEditAvatarUrl}
                                    folder="members"
                                />
                            </div>

                            <div className="space-y-2">
                                <Label>名前</Label>
                                <Input name="name" defaultValue={editingMember.name} required />
                            </div>
                            {editingMember.teams.category === "school" && (
                                <div className="space-y-2">
                                    <Label>学年</Label>
                                    <Select name="gradeOffset" defaultValue={getInitialGradeOffset(editingMember.graduation_year)}>
                                        <SelectTrigger><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            {(editingMember.teams.grade_config || DEFAULT_GRADE_CONFIG).map((opt) => (
                                                <SelectItem key={opt.offset} value={opt.offset.toString()}>
                                                    {opt.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}
                            <div className="space-y-2">
                                <Label>誕生月</Label>
                                <Select name="birthMonth" defaultValue={editingMember.birth_month.toString()}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                                            <SelectItem key={m} value={m.toString()}>{m}月</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <DialogFooter><Button type="submit">更新する</Button></DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>

            <Dialog open={isInviteDialogOpen} onOpenChange={setIsInviteDialogOpen}>
                <DialogContent>
                    <DialogHeader><DialogTitle>招待リンクを発行しました</DialogTitle></DialogHeader>
                    <div className="space-y-4 py-4">
                        <p className="text-sm text-gray-600">以下のURLをコピーして、保護者（LINEなど）に送信してください。<br /><span className="text-xs text-orange-600">※ このリンクは7日間有効です。</span></p>
                        <div className="flex gap-2">
                            <Input value={inviteUrl} readOnly className="bg-slate-50 font-mono text-xs" />
                            <Button size="icon" onClick={copyInviteUrl}><Copy className="h-4 w-4" /></Button>
                        </div>
                        <div className="bg-blue-50 p-3 rounded text-xs text-blue-800">
                            <strong>対象メンバー:</strong><br />
                            {members.filter(m => selectedMemberIds.includes(m.id)).map(m => m.name).join(", ")}
                        </div>
                    </div>
                    <DialogFooter><Button onClick={() => setIsInviteDialogOpen(false)}>閉じる</Button></DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}