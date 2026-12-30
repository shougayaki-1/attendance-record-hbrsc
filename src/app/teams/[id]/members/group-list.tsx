"use client";

import { useState } from "react";
import { Database } from "@/types/supabase";
import { deleteGroup } from "./actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
    Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle
} from "@/components/ui/dialog";
import { FolderOpen, Plus, Trash2, Archive, Settings, CornerDownRight, Search, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { matchesRosterSearch } from "@/lib/roster-search";
import { toast } from "sonner";
import { CsvGroupManager } from "@/components/csv-group-manager";
import { GroupOptimisticAction } from "./types"; // ★ここからインポート

type Group = Database['public']['Tables']['groups']['Row'];

type Props = {
    groups: Group[];
    selectedGroupId: string | null;
    onSelectGroup: (id: string | null) => void;
    teamId: string;
    totalActiveMembers: number;
    showArchived: boolean;
    groupCounts: Record<string, number>;
    onToggleArchived: () => void;
    onOpenCreateDialog: () => void;
    onEditGroup: (group: Group) => void;
    className?: string;
    onOptimisticUpdate?: (action: GroupOptimisticAction) => void;
};

export function GroupList({
    groups,
    selectedGroupId,
    onSelectGroup,
    teamId,
    totalActiveMembers,
    showArchived,
    groupCounts,
    onToggleArchived,
    onOpenCreateDialog,
    onEditGroup,
    className,
    onOptimisticUpdate
}: Props) {
    const [searchQuery, setSearchQuery] = useState("");
    const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const filteredGroups = groups.filter(g =>
        matchesRosterSearch(g.name, searchQuery)
    );

    const handleDelete = async () => {
        if (!deleteTarget) return;

        // Optimistic Delete
        if (onOptimisticUpdate) {
            onOptimisticUpdate({ type: "delete", id: deleteTarget.id });
            if (selectedGroupId === deleteTarget.id) onSelectGroup(null);
            setDeleteTarget(null); // 即座に閉じる
            toast.success("グループを削除しました");
        }

        // Server Action
        setIsDeleting(true);
        const res = await deleteGroup(deleteTarget.id, teamId);
        setIsDeleting(false);

        if (res?.error) {
            toast.error(res.error);
        } else if (!onOptimisticUpdate) {
            // onOptimisticUpdateがない場合（フォールバック）
            toast.success("グループを削除しました");
            if (selectedGroupId === deleteTarget.id) onSelectGroup(null);
            setDeleteTarget(null);
        }
    };

    const renderGroupItem = (g: Group, level: number = 0) => (
        <div
            key={g.id}
            className={cn(
                "group relative p-2 rounded-xl cursor-pointer text-sm font-medium mt-1 flex items-center justify-between transition-colors",
                selectedGroupId === g.id ? "bg-primary text-white" : "text-slate-600 hover:bg-slate-50",
                level > 0 && "ml-4 border-l-2 border-slate-100 pl-3"
            )}
            onClick={() => onSelectGroup(g.id)}
        >
            <div className="flex items-center gap-2 overflow-hidden flex-1 min-w-0">
                {level > 0 && <CornerDownRight size={12} className={cn("flex-shrink-0", selectedGroupId === g.id ? "text-white/70" : "text-slate-300")} />}
                <FolderOpen size={16} className="flex-shrink-0" />
                <span className="truncate">{g.name}</span>
            </div>

            <div className="flex items-center gap-1">
                <div className="group-hover:hidden">
                    <Badge
                        variant={selectedGroupId === g.id ? "secondary" : "outline"}
                        className={cn(
                            "text-[10px] h-5 px-1.5",
                            selectedGroupId !== g.id ? "text-slate-400 border-slate-200" : "bg-white/20 text-white border-transparent"
                        )}
                    >
                        {groupCounts[g.id] || 0}
                    </Badge>
                </div>

                <div className="hidden group-hover:flex items-center gap-1 animate-in fade-in duration-200">
                    <Button
                        variant="ghost"
                        size="icon"
                        className={cn(
                            "h-6 w-6 hover:bg-white/20",
                            selectedGroupId === g.id ? "text-white hover:text-white" : "text-slate-400 hover:text-primary"
                        )}
                        onClick={(e) => {
                            e.stopPropagation();
                            onEditGroup(g);
                        }}
                    >
                        <Settings size={12} />
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon"
                        className={cn(
                            "h-6 w-6 hover:bg-white/20",
                            selectedGroupId === g.id ? "text-white hover:text-white" : "text-slate-400 hover:text-red-500"
                        )}
                        onClick={(e) => {
                            e.stopPropagation();
                            setDeleteTarget({ id: g.id, name: g.name });
                        }}
                    >
                        <Trash2 size={12} />
                    </Button>
                </div>
            </div>
        </div>
    );

    const isSearching = searchQuery.length > 0;
    const rootGroups = filteredGroups.filter(g => !g.parent_group_id);

    return (
        <Card className={cn("flex flex-col border-0 shadow-soft rounded-3xl overflow-hidden bg-white h-full", className)}>
            <div className="p-4 border-b bg-slate-50/50 space-y-3 flex-shrink-0">
                <div className="flex justify-between items-center">
                    <h3 className="font-bold text-slate-700 text-sm">GROUPS</h3>
                    <div className="flex gap-1">
                        <CsvGroupManager teamId={teamId} />
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-primary" onClick={onOpenCreateDialog} title="グループ作成">
                            <Plus size={18} />
                        </Button>
                    </div>
                </div>
                <div className="relative">
                    <Search className="absolute left-2 top-2 h-3 w-3 text-slate-400" />
                    <Input
                        placeholder="グループを検索..."
                        className="h-7 text-xs pl-7 bg-white"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2">
                <div
                    className={cn(
                        "p-3 rounded-xl cursor-pointer text-sm font-bold flex items-center justify-between transition-colors",
                        selectedGroupId === null ? "bg-primary text-white" : "text-slate-600 hover:bg-slate-50"
                    )}
                    onClick={() => onSelectGroup(null)}
                >
                    <div className="flex items-center gap-2">
                        <FolderOpen size={16} />
                        <span>全員</span>
                    </div>
                    <Badge
                        variant={selectedGroupId === null ? "outline" : "secondary"}
                        className={cn(
                            selectedGroupId === null ? "text-white border-white/50" : ""
                        )}
                    >
                        {totalActiveMembers}
                    </Badge>
                </div>

                <div className="mt-2 space-y-1">
                    {isSearching ? (
                        filteredGroups.map(g => renderGroupItem(g, 0))
                    ) : (
                        rootGroups.map(parent => (
                            <div key={parent.id}>
                                {renderGroupItem(parent, 0)}
                                {groups.filter(g => g.parent_group_id === parent.id).map(child => renderGroupItem(child, 1))}
                            </div>
                        ))
                    )}
                    {filteredGroups.length === 0 && (
                        <div className="text-center py-4 text-xs text-slate-400">
                            グループが見つかりません
                        </div>
                    )}
                </div>
            </div>

            <div className="p-4 border-t bg-slate-50/30 flex-shrink-0">
                <Button
                    variant={showArchived ? "secondary" : "ghost"}
                    className={cn(
                        "w-full justify-start",
                        showArchived ? "bg-amber-100 text-amber-800" : "text-slate-500"
                    )}
                    onClick={onToggleArchived}
                >
                    <Archive className="mr-2 h-4 w-4" />
                    {showArchived ? "現役メンバーに戻る" : "アーカイブ (OB/OG)"}
                </Button>
            </div>

            <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>グループの削除</DialogTitle>
                        <DialogDescription>
                            「{deleteTarget?.name}」を削除してもよろしいですか？<br />
                            所属しているメンバーは削除されませんが、グループ設定は解除されます。
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={isDeleting}>キャンセル</Button>
                        <Button variant="destructive" onClick={handleDelete} disabled={isDeleting}>
                            {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            削除する
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </Card>
    );
}