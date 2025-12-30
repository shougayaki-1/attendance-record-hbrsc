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
import { MoreHorizontal, Search, Trash2, UserX, Copy, ShieldAlert, Edit2 } from "lucide-react";
import { deleteMember, unlinkMember, updateMember } from "./actions"; // updateMember追加
import { getGradeLabel, GRADE_OPTIONS, getCurrentFiscalYear } from "@/lib/grade-logic";

type MemberType = {
    id: string;
    name: string;
    birth_month: number;
    graduation_year: number | null;
    claim_code: string;
    family_id: string | null;
    team_id: string;
    teams: { name: string; category: "school" | "general" };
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

    // 編集用ステート
    const [editingMember, setEditingMember] = useState<MemberType | null>(null);
    const [isEditOpen, setIsEditOpen] = useState(false);

    // フィルタリング
    const filteredMembers = members.filter((member) => {
        if (searchQuery && !member.name.toLowerCase().includes(searchQuery.toLowerCase())) {
            return false;
        }
        return true;
    });

    // アクション
    const handleTeamChange = (value: string) => {
        setSearchQuery("");
        router.push(`/admin/members?teamId=${value}`);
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

    // 編集開始
    const openEdit = (member: MemberType) => {
        setEditingMember(member);
        setIsEditOpen(true);
    };

    // 編集実行
    const handleUpdate = async (formData: FormData) => {
        await updateMember(formData);
        setIsEditOpen(false);
        setEditingMember(null);
    };

    // 現在の学年オフセットを計算するヘルパー
    const getInitialGradeOffset = (gradYear: number | null) => {
        if (!gradYear) return "0"; // デフォルト
        const currentFY = getCurrentFiscalYear();
        return (gradYear - currentFY).toString();
    };

    return (
        <div className="space-y-6">
            {/* ツールバー */}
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
                    <div className="flex items-center gap-2 pt-2 border-t">
                        <Search className="h-4 w-4 text-gray-400" />
                        <Input
                            placeholder="表示中のメンバーから検索..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="max-w-sm border-none shadow-none focus-visible:ring-0 px-0"
                        />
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
                                <TableHead>名前</TableHead>
                                <TableHead>学年 / 誕生月</TableHead>
                                <TableHead>ステータス</TableHead>
                                <TableHead className="text-right">操作</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredMembers.length > 0 ? (
                                filteredMembers.map((member) => (
                                    <TableRow key={member.id}>
                                        <TableCell className="font-medium">{member.name}</TableCell>
                                        <TableCell className="text-sm text-gray-500">
                                            {member.teams.category === 'school' ? getGradeLabel(member.graduation_year) : '一般'}
                                            {' '}({member.birth_month}月)
                                        </TableCell>
                                        <TableCell>
                                            {member.family_id ? (
                                                <Badge variant="secondary" className="bg-green-100 text-green-700 hover:bg-green-100">連携済み</Badge>
                                            ) : (
                                                <div className="flex items-center gap-2">
                                                    <code className="bg-slate-100 px-2 py-0.5 rounded text-xs font-mono font-bold text-blue-600 border">{member.claim_code}</code>
                                                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => copyCode(member.claim_code)} title="コードをコピー">
                                                        <Copy className="h-3 w-3 text-gray-400" />
                                                    </Button>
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
                                                    {/* 編集ボタン追加 */}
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
                                    <TableCell colSpan={4} className="h-32 text-center text-gray-400">メンバーが見つかりません</TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </div>
            )}

            {/* 編集ダイアログ */}
            <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>メンバー情報の編集</DialogTitle>
                    </DialogHeader>
                    {editingMember && (
                        <form action={handleUpdate} className="space-y-4 py-2">
                            <input type="hidden" name="id" value={editingMember.id} />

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
                                            {GRADE_OPTIONS.map((opt) => (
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

                            <DialogFooter>
                                <Button type="submit">更新する</Button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}