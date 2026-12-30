"use client";

import { useState, useEffect, useOptimistic, startTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, LucideIcon, MapPin, Edit2 } from "lucide-react";
import { toast } from "sonner";
import { useConfirm } from "@/components/confirm-dialog";
import { TOAST } from "@/lib/messages";
import { FormError } from "@/components/ui/form-error";
import { cn } from "@/lib/utils";
import { AnyTemplate } from "@/types/app";
import { useMediaQuery } from "@/hooks/use-media-query";
import { LocationPickerDialog, type LocationValue } from "@/components/lazy-location-picker";

type TemplateItemProps = {
    item: AnyTemplate;
    title: string;
    subtitle?: string | null;
    icon: LucideIcon;
    onEdit: (item: AnyTemplate) => void;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    onDelete: (id: string) => Promise<any>;
    // ★追加: 楽観的更新ハンドラ
    onOptimisticDelete: (id: string) => void;
};

function TemplateItem({ item, title, subtitle, icon: Icon, onEdit, onDelete, onOptimisticDelete }: TemplateItemProps) {
    const confirm = useConfirm();
    const handleDelete = async () => {
        if (!(await confirm({
            title: "テンプレートの削除",
            description: "削除しますか？",
            confirmText: "削除する",
            variant: "destructive",
        }))) return;

        // 1. Optimistic UI update
        onOptimisticDelete(item.id);
        toast.success(TOAST.DELETE_SUCCESS);

        // 2. Server Action
        const res = await onDelete(item.id);

        // 3. Error Handling
        if (res?.error) toast.error(res.error);
    };

    return (
        <div className="bg-white p-3 md:p-4 rounded-xl border shadow-sm flex items-center justify-between gap-3 mb-3 text-left transition-colors hover:border-primary/30 animate-in fade-in slide-in-from-bottom-2">
            <div className="flex items-center gap-3 overflow-hidden flex-1 cursor-pointer" onClick={() => onEdit(item)}>
                <div className="p-2.5 bg-primary/10 rounded-lg text-primary flex-shrink-0">
                    <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                    <p className="font-bold text-slate-800 text-sm truncate">{title}</p>
                    {subtitle && <p className="text-xs text-slate-500 truncate">{subtitle}</p>}
                </div>
            </div>
            <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" onClick={() => onEdit(item)} className="text-slate-400 hover:text-primary rounded-full flex-shrink-0 h-8 w-8">
                    <Edit2 className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" onClick={handleDelete} className="text-slate-400 hover:text-red-500 rounded-full flex-shrink-0 h-8 w-8">
                    <Trash2 className="h-4 w-4" />
                </Button>
            </div>
        </div>
    );
}

type AssistItem = { label: string; value: string };

type FormField = {
    name: string;
    label: string;
    type?: "text" | "textarea" | "time" | "select" | "location-map";
    required?: boolean;
    placeholder?: string;
    options?: { label: string; value: string }[];
    assistType?: "location" | "description";
    assistData?: AssistItem[];
    // location-map 用: 各座標値を保存する formData キー名。
    mapKeys?: { name: string; address?: string; latitude?: string; longitude?: string; url?: string };
};

type TemplateTabProps = {
    teamId: string;
    items: AnyTemplate[];
    icon: LucideIcon;
    title: string;
    fields: FormField[];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    onSave: (formData: FormData) => Promise<any>;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    onDelete: (id: string) => Promise<any>;
    itemTitleKey: string;
    itemSubtitleKey?: string;
};

// Optimistic Action
type TemplateOptimisticAction =
    | { type: "create"; item: AnyTemplate }
    | { type: "update"; item: AnyTemplate }
    | { type: "delete"; id: string };

export function TemplateTab({
    teamId, items, icon, title, fields, onSave, onDelete, itemTitleKey, itemSubtitleKey
}: TemplateTabProps) {
    const router = useRouter();
    const [errors, setErrors] = useState<Record<string, string[]>>({});
    const [isOpen, setIsOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<AnyTemplate | null>(null);
    const isDesktop = useMediaQuery("(min-width: 768px)");

    // --- Optimistic UI ---
    const [optimisticItems, setOptimisticItems] = useOptimistic(
        items,
        (state, action: TemplateOptimisticAction) => {
            switch (action.type) {
                case "create":
                    return [action.item, ...state]; // 先頭に追加
                case "update":
                    return state.map(item => item.id === action.item.id ? action.item : item);
                case "delete":
                    return state.filter(item => item.id !== action.id);
                default:
                    return state;
            }
        }
    );

    const handleOptimisticUpdate = (action: TemplateOptimisticAction) => {
        startTransition(() => {
            setOptimisticItems(action);
        });
    };
    // --------------------

    const [formValues, setFormValues] = useState<Record<string, string>>({});
    const [mapOpenField, setMapOpenField] = useState<string | null>(null);

    const buildLocationValue = (keys: NonNullable<FormField["mapKeys"]>): LocationValue => ({
        name: formValues[keys.name] || "",
        address: keys.address ? (formValues[keys.address] || "") : "",
        latitude: keys.latitude && formValues[keys.latitude] ? Number(formValues[keys.latitude]) : null,
        longitude: keys.longitude && formValues[keys.longitude] ? Number(formValues[keys.longitude]) : null,
        url: keys.url ? (formValues[keys.url] || "") : "",
    });

    const applyLocationValue = (keys: NonNullable<FormField["mapKeys"]>, loc: LocationValue) => {
        setFormValues(prev => {
            const next = { ...prev, [keys.name]: loc.name };
            if (keys.address) next[keys.address] = loc.address;
            if (keys.latitude) next[keys.latitude] = loc.latitude !== null ? String(loc.latitude) : "";
            if (keys.longitude) next[keys.longitude] = loc.longitude !== null ? String(loc.longitude) : "";
            if (keys.url) next[keys.url] = loc.url;
            return next;
        });
    };

    useEffect(() => {
        if (isOpen) {
            if (editingItem) {
                const initialValues: Record<string, string> = {};
                fields.forEach(field => {
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    const val = (editingItem as any)[field.name];
                    if (val !== undefined && val !== null) {
                        initialValues[field.name] = String(val);
                    }
                    // location-map の座標列も復元する。
                    if (field.mapKeys) {
                        Object.values(field.mapKeys).forEach((col) => {
                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                            const cv = (editingItem as any)[col];
                            if (cv !== undefined && cv !== null) initialValues[col] = String(cv);
                        });
                    }
                });
                setFormValues(initialValues);
            } else {
                setFormValues({});
            }
            setErrors({});
        }
    }, [isOpen, editingItem, fields]);

    const handleOpenCreate = () => {
        setEditingItem(null);
        setIsOpen(true);
    };

    const handleOpenEdit = (item: AnyTemplate) => {
        setEditingItem(item);
        setIsOpen(true);
    };

    const handleInputChange = (name: string, value: string) => {
        setFormValues(prev => ({ ...prev, [name]: value }));
    };

    const handleAssist = (fieldName: string, value: string, type: "location" | "description") => {
        if (type === "location") {
            setFormValues(prev => ({ ...prev, [fieldName]: value }));
        } else if (type === "description") {
            setFormValues(prev => ({
                ...prev,
                [fieldName]: prev[fieldName] ? `${prev[fieldName]}\n${value}` : value
            }));
        }
    };

    const handleSave = async (formData: FormData) => {
        setErrors({});
        Object.entries(formValues).forEach(([key, val]) => {
            formData.set(key, val);
        });

        if (editingItem) {
            formData.set("id", editingItem.id);
        }

        // 1. Optimistic Update
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const optimisticItem: any = {
            id: editingItem?.id || `temp-${Date.now()}`,
            team_id: teamId,
            created_at: new Date().toISOString(),
            ...formValues
        };
        // 数値変換が必要なフィールド（例: target_weekday）の処理
        if (optimisticItem.target_weekday) optimisticItem.target_weekday = parseInt(optimisticItem.target_weekday);

        handleOptimisticUpdate(editingItem
            ? { type: "update", item: optimisticItem }
            : { type: "create", item: optimisticItem }
        );

        setIsOpen(false);
        toast.success(editingItem ? TOAST.UPDATE_SUCCESS : TOAST.CREATE_SUCCESS);

        // 2. Server Action
        const res = await onSave(formData);

        // 3. Error / Success Handling
        if (res?.error || res?.fieldErrors) {
            if (res.fieldErrors) setErrors(res.fieldErrors); // ダイアログ閉じてるので見えないが...
            if (res.error) toast.error(res.error);
            router.refresh(); // エラー時は整合性のためリフレッシュ
        } else {
            router.refresh(); // ID確定のためリフレッシュ
        }
    };

    const formElement = (
        <form action={handleSave} className="space-y-4 py-4">
            <input type="hidden" name="teamId" value={teamId} />
            {editingItem && <input type="hidden" name="id" value={editingItem.id} />}

            {fields.map((field) => (
                <div key={field.name} className="grid gap-2">
                    <div className="flex justify-between items-end">
                        <Label>{field.label}</Label>
                        {field.assistType === "location" && field.assistData && field.assistData.length > 0 && (
                            <Select onValueChange={(val) => handleAssist(field.name, val, "location")}>
                                <SelectTrigger className="h-6 w-[140px] text-[10px]">
                                    <SelectValue placeholder="登録場所から選択" />
                                </SelectTrigger>
                                <SelectContent>
                                    {field.assistData.map((d, i) => (
                                        <SelectItem key={i} value={d.value}>{d.label}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        )}
                    </div>

                    {field.type === "location-map" && field.mapKeys ? (
                        <div className="space-y-2">
                            <div className="relative">
                                <MapPin className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                                <Input
                                    name={field.mapKeys.name}
                                    required={field.required}
                                    placeholder={field.placeholder || "場所名"}
                                    className={cn("rounded-xl h-11 pl-9", errors[field.mapKeys.name] && "border-red-300")}
                                    value={formValues[field.mapKeys.name] || ""}
                                    onChange={(e) => handleInputChange(field.mapKeys!.name, e.target.value)}
                                />
                            </div>
                            <div className="flex items-center gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setMapOpenField(field.name)}
                                    className="h-8 gap-1.5 rounded-lg text-xs border-dashed text-slate-600"
                                >
                                    <MapPin className="h-3.5 w-3.5" /> 地図で選択
                                </Button>
                                {field.mapKeys.latitude && formValues[field.mapKeys.latitude] && (
                                    <span className="text-[11px] text-emerald-600">座標設定済み</span>
                                )}
                            </div>
                            <LocationPickerDialog
                                value={buildLocationValue(field.mapKeys)}
                                onChange={(loc) => applyLocationValue(field.mapKeys!, loc)}
                                open={mapOpenField === field.name}
                                onOpenChange={(o) => setMapOpenField(o ? field.name : null)}
                            />
                        </div>
                    ) : field.type === "textarea" ? (
                        <>
                            <Textarea
                                name={field.name}
                                required={field.required}
                                placeholder={field.placeholder}
                                className={cn("rounded-xl min-h-[120px]", errors[field.name] && "border-red-300")}
                                value={formValues[field.name] || ""}
                                onChange={(e) => handleInputChange(field.name, e.target.value)}
                            />
                            {field.assistType === "description" && field.assistData && field.assistData.length > 0 && (
                                <div className="flex flex-wrap gap-2 mt-1">
                                    {field.assistData.map((d, i) => (
                                        <Button
                                            key={i}
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            className="h-6 text-[10px] px-2 bg-slate-50"
                                            onClick={() => handleAssist(field.name, d.value, "description")}
                                        >
                                            <Plus className="h-3 w-3 mr-1" /> {d.label}
                                        </Button>
                                    ))}
                                </div>
                            )}
                        </>
                    ) : field.type === "select" ? (
                        <Select
                            name={field.name}
                            required={field.required}
                            value={formValues[field.name] || ""}
                            onValueChange={(val) => handleInputChange(field.name, val)}
                        >
                            <SelectTrigger className={cn("rounded-xl h-11", errors[field.name] && "border-red-300")}>
                                <SelectValue placeholder={field.placeholder || "選択してください"} />
                            </SelectTrigger>
                            <SelectContent>
                                {field.options?.map(opt => (
                                    <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    ) : (
                        <div className="relative">
                            {field.assistType === "location" && (
                                <MapPin className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                            )}
                            <Input
                                type={field.type || "text"}
                                name={field.name}
                                required={field.required}
                                placeholder={field.placeholder}
                                className={cn(
                                    "rounded-xl h-11",
                                    field.assistType === "location" && "pl-9",
                                    errors[field.name] && "border-red-300"
                                )}
                                value={formValues[field.name] || ""}
                                onChange={(e) => handleInputChange(field.name, e.target.value)}
                            />
                        </div>
                    )}
                    <FormError messages={errors.name ? errors.name : errors[field.name]} />
                </div>
            ))}

            <Button type="submit" className="w-full h-12 rounded-xl font-bold mt-4 shadow-md">
                {editingItem ? "更新する" : "保存する"}
            </Button>
        </form>
    );

    return (
        <div className="space-y-4">
            {isDesktop ? (
                <Dialog open={isOpen} onOpenChange={setIsOpen}>
                    <DialogTrigger asChild>
                        <Button onClick={handleOpenCreate} className="w-full h-14 rounded-2xl bg-primary font-bold shadow-soft">
                            <Plus className="mr-2 h-5 w-5" /> {title}を追加
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-[500px]">
                        <DialogHeader>
                            <DialogTitle>{title}の{editingItem ? "編集" : "作成"}</DialogTitle>
                        </DialogHeader>
                        {formElement}
                    </DialogContent>
                </Dialog>
            ) : (
                <Sheet open={isOpen} onOpenChange={setIsOpen}>
                    <SheetTrigger asChild>
                        <Button onClick={handleOpenCreate} className="w-full h-14 rounded-2xl bg-primary font-bold shadow-soft">
                            <Plus className="mr-2 h-5 w-5" /> {title}を追加
                        </Button>
                    </SheetTrigger>
                    <SheetContent side="bottom" className="h-[85vh] rounded-t-3xl p-6 overflow-y-auto text-left">
                        <SheetHeader className="mb-2 text-left">
                            <SheetTitle>{title}の{editingItem ? "編集" : "作成"}</SheetTitle>
                        </SheetHeader>
                        {formElement}
                    </SheetContent>
                </Sheet>
            )}

            <div className="space-y-2">
                {optimisticItems.length > 0 ? (
                    optimisticItems.map((item) => {
                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                        const itemAny = item as Record<string, any>;
                        const titleVal = String(itemAny[itemTitleKey] || "No Title");
                        const subtitleVal = itemSubtitleKey ? String(itemAny[itemSubtitleKey] || "") : null;

                        return (
                            <TemplateItem
                                key={item.id}
                                item={item}
                                title={titleVal}
                                subtitle={subtitleVal}
                                icon={icon}
                                onEdit={handleOpenEdit}
                                onDelete={onDelete}
                                onOptimisticDelete={(id) => handleOptimisticUpdate({ type: "delete", id })}
                            />
                        );
                    })
                ) : (
                    <p className="text-center text-slate-400 py-8 text-sm">テンプレートはありません</p>
                )}
            </div>
        </div>
    );
}