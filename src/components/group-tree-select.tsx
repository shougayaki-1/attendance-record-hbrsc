"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Database } from "@/types/supabase";
import { cn } from "@/lib/utils";
import { Folder, CornerDownRight } from "lucide-react";

type Group = Database['public']['Tables']['groups']['Row'];

type Props = {
    groups: Group[];
    selectedIds: string[];
    onChange: (ids: string[]) => void;
    name?: string;
};

export function GroupTreeSelect({ groups, selectedIds, onChange, name }: Props) {
    const buildTree = () => {
        const rootGroups = groups.filter(g => !g.parent_group_id);
        const result: { group: Group; level: number }[] = [];
        const visited = new Set<string>(); // ★追加: 循環参照防止用

        const addNode = (group: Group, level: number) => {
            // ★追加: 既に処理済みのIDならスキップ（無限ループ防止）
            if (visited.has(group.id)) return;
            visited.add(group.id);

            // 深さ制限（万が一のための安全策、例: 10階層まで）
            if (level > 10) return;

            result.push({ group, level });
            const children = groups.filter(g => g.parent_group_id === group.id);
            children.forEach(child => addNode(child, level + 1));
        };

        rootGroups.forEach(root => addNode(root, 0));
        return result;
    };

    const treeItems = buildTree();

    const handleCheck = (groupId: string, checked: boolean) => {
        if (checked) {
            onChange([...selectedIds, groupId]);
        } else {
            onChange(selectedIds.filter(id => id !== groupId));
        }
    };

    if (groups.length === 0) {
        return <p className="text-xs text-slate-400">グループがありません</p>;
    }

    return (
        <div className="border p-3 rounded-xl bg-slate-50 max-h-60 overflow-y-auto space-y-1">
            {treeItems.map(({ group, level }) => (
                <div
                    key={group.id}
                    className={cn(
                        "flex items-center gap-2 py-1.5 hover:bg-slate-100 rounded-md px-2 transition-colors",
                        level > 0 && "ml-4"
                    )}
                >
                    <div className="flex items-center text-slate-400 shrink-0">
                        {level > 0 && <CornerDownRight size={14} className="mr-1" />}
                        <Folder size={14} className={cn(level === 0 ? "text-primary/70" : "text-slate-400")} />
                    </div>

                    <Checkbox
                        id={`grp-select-${group.id}`}
                        name={name}
                        value={group.id}
                        checked={selectedIds.includes(group.id)}
                        onCheckedChange={(c) => handleCheck(group.id, !!c)}
                        className="data-[state=checked]:bg-primary data-[state=checked]:border-primary border-slate-300"
                    />

                    <Label
                        htmlFor={`grp-select-${group.id}`}
                        className="text-sm font-medium cursor-pointer flex-1 truncate text-slate-700"
                    >
                        {group.name}
                    </Label>
                </div>
            ))}
        </div>
    );
}