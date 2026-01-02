"use client";

import { useState, useEffect } from "react";
import { GradeConfig, GRADE_PRESETS } from "@/lib/grade-logic";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, GripVertical, RefreshCcw, Calendar } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
    initialConfig: GradeConfig[];
    onChange: (config: GradeConfig[]) => void;
    baseAge: number;
    onChangeBaseAge: (age: number) => void;
    currentFY: number;
};

type ConfigItem = {
    id: string;
    label: string;
    offset: number;
};

const PRESET_BASE_AGES: Record<string, number> = {
    kindergarten: 6,
    elementary: 12,
    juniorHigh: 15,
    highSchool: 18,
    university: 22,
};

const PRESET_OPTIONS = [
    { key: 'university', label: '大学 (4年)' },
    { key: 'highSchool', label: '高校 (3年)' },
    { key: 'juniorHigh', label: '中学校 (3年)' },
    { key: 'elementary', label: '小学校 (6年)' },
    { key: 'kindergarten', label: '幼稚園 (3年)' },
] as const;

export function GradeConfigEditor({ initialConfig, onChange, baseAge, onChangeBaseAge, currentFY }: Props) {
    const [items, setItems] = useState<ConfigItem[]>([]);
    const [draggedItemIndex, setDraggedItemIndex] = useState<number | null>(null);
    const [manualLabel, setManualLabel] = useState("");
    const [manualOffset, setManualOffset] = useState("0");

    useEffect(() => {
        const sorted = [...initialConfig].sort((a, b) => a.offset - b.offset);
        setItems(sorted.map(c => ({
            id: Math.random().toString(36).substring(7),
            label: c.label,
            offset: c.offset
        })));
    }, []);

    const updateParent = (newItems: ConfigItem[]) => {
        const config: GradeConfig[] = newItems.map((item) => ({
            label: item.label,
            offset: item.offset
        }));
        onChange(config);
    };

    const addPreset = (key: keyof typeof GRADE_PRESETS) => {
        const presetData = GRADE_PRESETS[key];
        const newBaseAge = PRESET_BASE_AGES[key];

        // リストが空の場合はシンプルに追加
        if (items.length === 0) {
            onChangeBaseAge(newBaseAge);
            const newItems = presetData.map(p => ({
                id: Math.random().toString(36).substring(7),
                label: p.label,
                offset: p.offset
            }));
            setItems(newItems);
            updateParent(newItems);
            return;
        }

        let currentItems = [...items];
        let offsetShift = 0;

        // ★改良: より年上の学校種を追加する場合、基準年齢を上げて既存のオフセットをずらす
        if (newBaseAge > baseAge) {
            offsetShift = newBaseAge - baseAge; // 例: 小12 -> 中15 なら +3歳
            onChangeBaseAge(newBaseAge);

            // 既存アイテムのオフセットをシフト（年下になるのでoffsetは増える）
            currentItems = currentItems.map(item => ({
                ...item,
                offset: item.offset + offsetShift
            }));
        } else {
            // 年下の学校種を追加する場合、追加する側のオフセットをずらす
            offsetShift = baseAge - newBaseAge; // 例: 中15 -> 小12 なら 3歳差
        }

        // 新しいアイテムを追加 (重複チェック)
        const newItemsToAdd = presetData.map(p => {
            if (currentItems.some(i => i.label === p.label)) return null;

            // 追加するアイテムのオフセット計算
            // 基準年齢が変わった(newBaseAge > baseAge)なら、追加するアイテムはoffset 0基準
            // 基準年齢が変わらない(baseAge >= newBaseAge)なら、追加するアイテムは (baseAge - newBaseAge) だけ後ろに追加
            const itemOffset = (newBaseAge > baseAge) ? p.offset : (p.offset + offsetShift);

            return {
                id: Math.random().toString(36).substring(7),
                label: p.label,
                offset: itemOffset
            };
        }).filter((item): item is ConfigItem => item !== null);

        const mergedItems = [...currentItems, ...newItemsToAdd].sort((a, b) => a.offset - b.offset);
        setItems(mergedItems);
        updateParent(mergedItems);
    };

    const addManualItem = () => {
        if (!manualLabel) return;
        const off = parseInt(manualOffset);
        if (isNaN(off)) return;

        const newItem = { id: Math.random().toString(36).substring(7), label: manualLabel, offset: off };
        const newItems = [...items, newItem].sort((a, b) => a.offset - b.offset);
        setItems(newItems);
        updateParent(newItems);
        setManualLabel("");
    };

    const removeItem = (id: string) => {
        const newItems = items.filter(i => i.id !== id);
        setItems(newItems);
        updateParent(newItems);
    };

    const updateLabel = (id: string, value: string) => {
        const newItems = items.map(i => i.id === id ? { ...i, label: value } : i);
        setItems(newItems);
        updateParent(newItems);
    };

    const updateOffset = (id: string, value: string) => {
        const off = parseInt(value);
        if (isNaN(off)) return;
        const newItems = items.map(i => i.id === id ? { ...i, offset: off } : i);
        newItems.sort((a, b) => a.offset - b.offset);
        setItems(newItems);
        updateParent(newItems);
    };

    const handleDragOver = (e: React.DragEvent, index: number) => {
        e.preventDefault();
        if (draggedItemIndex === null || draggedItemIndex === index) return;
        const newItems = [...items];
        const draggedItem = newItems[draggedItemIndex];
        const targetItem = newItems[index];
        const tempOffset = draggedItem.offset;
        draggedItem.offset = targetItem.offset;
        targetItem.offset = tempOffset;
        newItems.splice(draggedItemIndex, 1);
        newItems.splice(index, 0, draggedItem);
        newItems.sort((a, b) => a.offset - b.offset);
        setItems(newItems);
        setDraggedItemIndex(index);
        updateParent(newItems);
    };

    // 生まれ年度の計算ヘルパー
    // 卒業年度(GradFY) = 生まれ年度(BirthFY) + 基準年齢(BaseAge)
    // GradFY = CurrentFY + offset
    // ∴ BirthFY = CurrentFY + offset - BaseAge
    const getBirthYearLabel = (offset: number) => {
        const birthFY = currentFY + offset - baseAge;
        return `${birthFY}年度生`;
    };

    return (
        <div className="space-y-6">
            <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-100">
                <div className="flex items-center justify-between">
                    <Label className="text-xs font-bold text-slate-500">学校種別を追加</Label>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => { setItems([]); updateParent([]); }}
                        className="h-6 text-[10px] text-slate-400 hover:text-red-500 hover:bg-white"
                    >
                        <RefreshCcw className="h-3 w-3 mr-1" /> すべてクリア
                    </Button>
                </div>
                <div className="flex flex-wrap gap-2">
                    {PRESET_OPTIONS.map((option) => (
                        <button
                            key={option.key}
                            type="button"
                            onClick={() => addPreset(option.key as any)}
                            className={cn(
                                "flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-bold transition-all shadow-sm",
                                "bg-white text-slate-600 border-slate-200",
                                "hover:border-primary hover:text-primary hover:bg-primary/5 active:scale-95"
                            )}
                        >
                            <Plus className="h-3 w-3" />
                            {option.label}
                        </button>
                    ))}
                </div>
                <p className="text-[10px] text-slate-400 leading-tight">
                    ※ 上位の学校（例：高校）を追加すると、基準年齢が自動的に更新されます。
                </p>
            </div>

            {/* 基準年齢設定 */}
            <div className="flex items-center justify-between px-2">
                <div className="flex items-center gap-2 text-xs text-slate-600">
                    <Calendar className="h-4 w-4" />
                    <span>最高学年(リスト一番上)の卒業年齢:</span>
                    <Input
                        type="number"
                        value={baseAge}
                        onChange={(e) => onChangeBaseAge(parseInt(e.target.value) || 12)}
                        className="w-16 h-8 text-center bg-white"
                    />
                    <span>歳</span>
                </div>
                <div className="text-[10px] text-slate-400">
                    現在: {currentFY}年度
                </div>
            </div>

            <div className="space-y-2">
                <div className="rounded-xl border bg-slate-50/50 overflow-hidden">
                    {items.length > 0 ? (
                        <div className="divide-y divide-slate-100 max-h-[400px] overflow-y-auto">
                            {items.map((item, index) => (
                                <div
                                    key={item.id}
                                    draggable
                                    onDragStart={() => setDraggedItemIndex(index)}
                                    onDragOver={(e) => handleDragOver(e, index)}
                                    onDragEnd={() => setDraggedItemIndex(null)}
                                    className={cn(
                                        "flex items-center gap-2 p-2 bg-white transition-colors",
                                        draggedItemIndex === index && "bg-blue-50 opacity-50"
                                    )}
                                >
                                    <div className="cursor-grab active:cursor-grabbing p-2 text-slate-300 hover:text-slate-500 hover:bg-slate-50 rounded-md">
                                        <GripVertical className="h-4 w-4" />
                                    </div>

                                    <Badge variant="secondary" className="w-16 justify-center font-mono text-[10px] bg-slate-100 text-slate-500 border border-slate-200">
                                        {item.offset === 0 ? "TOP" : `${item.offset > 0 ? '+' : ''}${item.offset}`}
                                    </Badge>

                                    <Input
                                        value={item.label}
                                        onChange={(e) => updateLabel(item.id, e.target.value)}
                                        className="h-9 text-sm border-transparent focus:border-input bg-transparent hover:bg-slate-50 focus:bg-white transition-colors font-bold text-slate-700 flex-1"
                                        placeholder="学年名"
                                    />

                                    {/* 生まれ年度表示 */}
                                    <div className="text-[10px] text-slate-400 font-mono w-20 text-right px-1">
                                        {getBirthYearLabel(item.offset)}
                                    </div>

                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => removeItem(item.id)}
                                        className="h-8 w-8 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg shrink-0"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="p-10 text-center text-slate-400 text-xs border-2 border-dashed border-slate-200 m-2 rounded-lg bg-slate-50">
                            設定がありません
                        </div>
                    )}

                    <div className="p-2 border-t bg-slate-50 flex gap-2">
                        <Input
                            placeholder="学年名 (例: OB)"
                            value={manualLabel}
                            onChange={e => setManualLabel(e.target.value)}
                            className="h-9 text-sm bg-white"
                        />
                        <Input
                            type="number"
                            placeholder="値"
                            value={manualOffset}
                            onChange={e => setManualOffset(e.target.value)}
                            className="h-9 w-20 text-sm bg-white"
                        />
                        <Button
                            type="button"
                            variant="outline"
                            onClick={addManualItem}
                            disabled={!manualLabel}
                            className="h-9 border-dashed border-slate-300 text-slate-500 hover:text-primary hover:border-primary hover:bg-white font-bold whitespace-nowrap"
                        >
                            <Plus className="h-4 w-4 mr-2" /> 追加
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}