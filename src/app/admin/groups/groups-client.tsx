"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { upsertGroup, deleteGroup, toggleGroupMember } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Folder, FolderOpen, Plus, Trash2, Edit2, Users, ChevronRight, ChevronDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";

type GroupType = {
    id: string;
    name: string;
    parent_group_id: string | null;
    children?: GroupType[]; // UI用
};

type MemberType = {
    id: string;
    name: string;
    group_ids: string[]; // 所属しているグループID一覧
};

type Props = {
    teams: { id: string; name: string }[];
    groups: GroupType[]; // フラットな配列で来る
    members: MemberType[];
};

export function GroupsClient({ teams, groups, members }: Props) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const currentTeamId = searchParams.get("teamId") || "";

    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editGroup, setEditGroup] = useState<GroupType | null>(null);

    // メンバー管理用
    const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);

    const handleTeamChange = (val: string) => router.push(`/admin/groups?teamId=${val}`);

    // グループを階層構造に変換する関数
    const buildHierarchy = (list: GroupType[]) => {
        const map = new Map<string, GroupType>();
        const roots: GroupType[] = [];

        // まず全てMapに入れる
        list.forEach(g => map.set(g.id, { ...g, children: [] }));

        // 親子関係を構築
        list.forEach(g => {
            if (g.parent_group_id && map.has(g.parent_group_id)) {
                map.get(g.parent_group_id)!.children!.push(map.get(g.id)!);
            } else {
                roots.push(map.get(g.id)!);
            }
        });
        return roots;
    };

    const hierarchy = buildHierarchy(groups);

    // 再帰的にグループを表示するコンポーネント
    const GroupItem = ({ group, level }: { group: GroupType, level: number }) => {
        const isSelected = selectedGroupId === group.id;
        const [isOpen, setIsOpen] = useState(true);

        return (
            <div className="select-none">
                <div
                    className={`flex items-center justify-between p-2 rounded-md mb-1 cursor-pointer transition-colors ${isSelected ? "bg-blue-100 border-blue-200 border" : "hover:bg-slate-100"}`}
                    style={{ marginLeft: level * 20 }}
                    onClick={() => setSelectedGroupId(group.id)}
                >
                    <div className="flex items-center gap-2">
                        {group.children && group.children.length > 0 ? (
                            <button onClick={(e) => { e.stopPropagation(); setIsOpen(!isOpen); }}>
                                {isOpen ? <ChevronDown className="h-4 w-4 text-gray-400" /> : <ChevronRight className="h-4 w-4 text-gray-400" />}
                            </button>
                        ) : <div className="w-4" />}

                        {isOpen ? <FolderOpen className={`h-4 w-4 ${isSelected ? "text-blue-600" : "text-gray-500"}`} /> : <Folder className="h-4 w-4 text-gray-500" />}
                        <span className={`text-sm ${isSelected ? "font-bold text-blue-800" : "text-gray-700"}`}>{group.name}</span>
                    </div>

                    <div className="flex gap-1">
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); setEditGroup(group); setIsDialogOpen(true); }}>
                            <Edit2 className="h-3 w-3" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-6 w-6 text-red-400 hover:text-red-600" onClick={async (e) => {
                            e.stopPropagation();
                            if (confirm("グループを削除しますか？\n(中のメンバーは削除されません)")) await deleteGroup(group.id);
                        }}>
                            <Trash2 className="h-3 w-3" />
                        </Button>
                    </div>
                </div>

                {isOpen && group.children && group.children.map(child => (
                    <GroupItem key={child.id} group={child} level={level + 1} />
                ))}
            </div>
        );
    };

    // メンバー追加/解除
    const handleMemberToggle = async (memberId: string, checked: boolean) => {
        if (!selectedGroupId) return;
        await toggleGroupMember(selectedGroupId, memberId, checked);
    };

    if (!currentTeamId) {
        return (
            <div className="bg-white p-6 rounded-lg border shadow-sm">
                <Label>管理するチームを選択</Label>
                <Select onValueChange={handleTeamChange}>
                    <SelectTrigger><SelectValue placeholder="チームを選択" /></SelectTrigger>
                    <SelectContent>{teams.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
                </Select>
            </div>
        );
    }

    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 h-[calc(100vh-200px)]">

            {/* 左カラム: グループツリー */}
            <Card className="md:col-span-1 flex flex-col">
                <CardHeader className="pb-2 border-b">
                    <div className="flex justify-between items-center">
                        <CardTitle className="text-lg">グループ構成</CardTitle>
                        <Button size="sm" variant="outline" onClick={() => { setEditGroup(null); setIsDialogOpen(true); }}>
                            <Plus className="h-4 w-4" />
                        </Button>
                    </div>
                </CardHeader>
                <CardContent className="flex-1 overflow-y-auto pt-4">
                    {hierarchy.length > 0 ? (
                        hierarchy.map(g => <GroupItem key={g.id} group={g} level={0} />)
                    ) : (
                        <div className="text-center text-gray-400 text-sm mt-10">グループがありません</div>
                    )}
                </CardContent>
            </Card>

            {/* 右カラム: メンバー割り当て */}
            <Card className="md:col-span-2 flex flex-col">
                <CardHeader className="pb-2 border-b">
                    <CardTitle className="text-lg flex items-center gap-2">
                        <Users className="h-5 w-5" />
                        {selectedGroupId
                            ? `「${groups.find(g => g.id === selectedGroupId)?.name}」のメンバー`
                            : "グループを選択してください"}
                    </CardTitle>
                </CardHeader>
                <CardContent className="flex-1 overflow-y-auto pt-4 bg-slate-50/50">
                    {!selectedGroupId ? (
                        <div className="flex items-center justify-center h-full text-gray-400">
                            左側でグループを選択すると<br />メンバーを追加・削除できます
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            {members.map(member => {
                                const isJoined = member.group_ids.includes(selectedGroupId);
                                return (
                                    <div key={member.id} className={`flex items-center space-x-2 p-3 rounded border transition-colors ${isJoined ? "bg-white border-blue-300 shadow-sm" : "bg-white/50 border-gray-200 opacity-70"}`}>
                                        <Checkbox
                                            id={member.id}
                                            checked={isJoined}
                                            onCheckedChange={(c) => handleMemberToggle(member.id, !!c)}
                                        />
                                        <label htmlFor={member.id} className="text-sm font-medium leading-none cursor-pointer flex-1">
                                            {member.name}
                                        </label>
                                        {isJoined && <Badge variant="secondary" className="text-[10px] bg-blue-50 text-blue-700">所属</Badge>}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* グループ作成・編集ダイアログ */}
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent>
                    <DialogHeader><DialogTitle>{editGroup ? "グループ編集" : "新規グループ"}</DialogTitle></DialogHeader>
                    <form action={async (fd) => { await upsertGroup(fd); setIsDialogOpen(false); }}>
                        <input type="hidden" name="teamId" value={currentTeamId} />
                        <input type="hidden" name="id" value={editGroup?.id || ""} />

                        <div className="space-y-4 py-4">
                            <div className="space-y-2">
                                <Label>グループ名</Label>
                                <Input name="name" defaultValue={editGroup?.name} placeholder="例: 低学年, 投手陣" required />
                            </div>

                            <div className="space-y-2">
                                <Label>親グループ (入れ子にする場合)</Label>
                                <Select name="parentId" defaultValue={editGroup?.parent_group_id || ""}>
                                    <SelectTrigger><SelectValue placeholder="なし (ルート)" /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">なし (ルート)</SelectItem>
                                        {groups
                                            .filter(g => g.id !== editGroup?.id) // 自分自身は親にできない
                                            .map(g => (
                                                <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                                            ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="flex justify-end">
                            <Button type="submit">保存</Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>

        </div>
    );
}