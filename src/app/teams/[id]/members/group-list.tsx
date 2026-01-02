"use client";

import { Database } from "@/types/supabase";
import { deleteGroup } from "./actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { FolderOpen, Plus, Trash2, Archive } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type Group = Database['public']['Tables']['groups']['Row'];

type Props = {
    groups: Group[];
    selectedGroupId: string | null;
    onSelectGroup: (id: string | null) => void;
    teamId: string;
    totalActiveMembers: number;
    showArchived: boolean;
    onToggleArchived: () => void;
    onOpenCreateDialog: () => void;
};

export function GroupList({
    groups,
    selectedGroupId,
    onSelectGroup,
    teamId,
    totalActiveMembers,
    showArchived,
    onToggleArchived,
    onOpenCreateDialog
}: Props) {
    const handleDelete = async (groupId: string, groupName: string) => {
        if (!confirm(`グループ「${groupName}」を削除しますか？`)) return;

        const res = await deleteGroup(groupId, teamId);
        if (res?.error) {
            toast.error(res.error);
        } else {
            toast.success("グループを削除しました");
            if (selectedGroupId === groupId) onSelectGroup(null);
        }
    };

    return (
        <Card className="hidden lg:flex w-72 flex-col border-0 shadow-soft rounded-3xl overflow-hidden bg-white">
            <div className="p-5 border-b bg-slate-50/50 flex justify-between items-center">
                <h3 className="font-bold text-slate-700 text-sm">GROUPS</h3>
                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onOpenCreateDialog}>
                    <Plus size={16} className="text-primary" />
                </Button>
            </div>

            <div className="flex-1 overflow-y-auto p-2">
                {/* 全員表示 */}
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
                    <Badge variant={selectedGroupId === null ? "outline" : "secondary"}>
                        {totalActiveMembers}
                    </Badge>
                </div>

                {/* 各グループ表示 */}
                {groups.map((g) => (
                    <div
                        key={g.id}
                        className={cn(
                            "group relative p-3 rounded-xl cursor-pointer text-sm font-medium mt-1 flex items-center justify-between transition-colors",
                            selectedGroupId === g.id ? "bg-primary text-white" : "text-slate-600 hover:bg-slate-50"
                        )}
                        onClick={() => onSelectGroup(g.id)}
                    >
                        <div className="flex items-center gap-2 overflow-hidden">
                            <FolderOpen size={16} className="flex-shrink-0" />
                            <span className="truncate">{g.name}</span>
                        </div>
                        <Button
                            variant="ghost"
                            size="icon"
                            className={cn(
                                "h-6 w-6 transition-opacity text-slate-400 hover:text-red-500 hover:bg-white/20",
                                "opacity-0 group-hover:opacity-100"
                            )}
                            onClick={(e) => {
                                e.stopPropagation();
                                handleDelete(g.id, g.name);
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
        </Card>
    );
}