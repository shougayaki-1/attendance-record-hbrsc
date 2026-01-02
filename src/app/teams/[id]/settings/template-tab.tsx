"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, LucideIcon, MapPin } from "lucide-react";
import { toast } from "sonner";
import { FormError } from "@/components/ui/form-error";
import { cn } from "@/lib/utils";
import { AnyTemplate } from "@/types/app";
import { useMediaQuery } from "@/hooks/use-media-query";

type TemplateItemProps = {
    id: string;
    title: string;
    subtitle?: string | null;
    icon: LucideIcon;
    onDelete: (id: string) => Promise<any>;
};

function TemplateItem({ id, title, subtitle, icon: Icon, onDelete }: TemplateItemProps) {
    const handleDelete = async () => {
        if (!confirm("削除しますか？")) return;
        const res = await onDelete(id);
        if (res?.error) toast.error(res.error);
        else {
            toast.success("削除しました");
        }
    };

    return (
        <div className="bg-white p-4 rounded-xl border shadow-sm flex items-center justify-between gap-3 mb-3 text-left">
            <div className="flex items-center gap-3 overflow-hidden">
                <div className="p-2.5 bg-primary/10 rounded-lg text-primary flex-shrink-0">
                    <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                    <p className="font-bold text-slate-800 text-sm truncate">{title}</p>
                    {subtitle && <p className="text-xs text-slate-500 truncate">{subtitle}</p>}
                </div>
            </div>
            <Button variant="ghost" size="icon" onClick={handleDelete} className="text-slate-400 hover:text-red-500 rounded-full flex-shrink-0">
                <Trash2 className="h-4 w-4" />
            </Button>
        </div>
    );
}

type AssistItem = { label: string; value: string };

type FormField = {
    name: string;
    label: string;
    type?: "text" | "textarea" | "time" | "select";
    required?: boolean;
    placeholder?: string;
    options?: { label: string; value: string }[];
    assistType?: "location" | "description";
    assistData?: AssistItem[];
};

type TemplateTabProps = {
    teamId: string;
    items: AnyTemplate[];
    icon: LucideIcon;
    title: string;
    fields: FormField[];
    onSave: (formData: FormData) => Promise<any>;
    onDelete: (id: string) => Promise<any>;
    itemTitleKey: string;
    itemSubtitleKey?: string;
};

export function TemplateTab({
    teamId, items, icon, title, fields, onSave, onDelete, itemTitleKey, itemSubtitleKey
}: TemplateTabProps) {
    const router = useRouter();
    const [errors, setErrors] = useState<Record<string, string[]>>({});
    const [isOpen, setIsOpen] = useState(false);
    const isDesktop = useMediaQuery("(min-width: 768px)");

    // フォームの状態管理 (入力補完のため)
    const [formValues, setFormValues] = useState<Record<string, string>>({});

    const handleOpenChange = (open: boolean) => {
        setIsOpen(open);
        if (open) {
            setFormValues({}); // リセット
            setErrors({});
        }
    };

    const handleInputChange = (name: string, value: string) => {
        setFormValues(prev => ({ ...prev, [name]: value }));
    };

    const handleAssist = (fieldName: string, value: string, type: "location" | "description") => {
        if (type === "location") {
            // 場所は上書き
            setFormValues(prev => ({ ...prev, [fieldName]: value }));
        } else if (type === "description") {
            // 定型文は追記
            setFormValues(prev => ({
                ...prev,
                [fieldName]: prev[fieldName] ? `${prev[fieldName]}\n${value}` : value
            }));
        }
    };

    const handleSave = async (formData: FormData) => {
        setErrors({});
        // stateの値をFormDataに反映 (手動入力以外の補完分などを確実にするため)
        Object.entries(formValues).forEach(([key, val]) => {
            formData.set(key, val);
        });

        const res = await onSave(formData);

        if (res?.error || res?.fieldErrors) {
            if (res.fieldErrors) setErrors(res.fieldErrors);
            if (res.error) toast.error(res.error);
        } else {
            toast.success("保存しました");
            setIsOpen(false);
            router.refresh();
        }
    };

    // ★修正: コンポーネント内コンポーネント定義をやめ、変数としてJSXを定義する
    // これにより再レンダリング時のフォーカス外れを防ぎます
    const formElement = (
        <form action={handleSave} className="space-y-4 py-4">
            <input type="hidden" name="teamId" value={teamId} />

            {fields.map((field) => (
                <div key={field.name} className="grid gap-2">
                    <div className="flex justify-between items-end">
                        <Label>{field.label}</Label>

                        {/* 場所選択UI */}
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

                    {field.type === "textarea" ? (
                        <>
                            <Textarea
                                name={field.name}
                                required={field.required}
                                placeholder={field.placeholder}
                                className={cn("rounded-xl min-h-[120px]", errors[field.name] && "border-red-300")}
                                value={formValues[field.name] || ""}
                                onChange={(e) => handleInputChange(field.name, e.target.value)}
                            />
                            {/* 定型文挿入UI */}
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
                保存する
            </Button>
        </form>
    );

    return (
        <div className="space-y-4">
            {isDesktop ? (
                <Dialog open={isOpen} onOpenChange={handleOpenChange}>
                    <DialogTrigger asChild>
                        <Button className="w-full h-14 rounded-2xl bg-primary font-bold shadow-soft">
                            <Plus className="mr-2 h-5 w-5" /> {title}を追加
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-[500px]">
                        <DialogHeader>
                            <DialogTitle>{title}の作成</DialogTitle>
                        </DialogHeader>
                        {/* 変数として展開 */}
                        {formElement}
                    </DialogContent>
                </Dialog>
            ) : (
                <Sheet open={isOpen} onOpenChange={handleOpenChange}>
                    <SheetTrigger asChild>
                        <Button className="w-full h-14 rounded-2xl bg-primary font-bold shadow-soft">
                            <Plus className="mr-2 h-5 w-5" /> {title}を追加
                        </Button>
                    </SheetTrigger>
                    <SheetContent side="bottom" className="h-[80vh] rounded-t-3xl p-6 overflow-y-auto text-left">
                        <SheetHeader className="mb-2 text-left">
                            <SheetTitle>{title}の作成</SheetTitle>
                        </SheetHeader>
                        {/* 変数として展開 */}
                        {formElement}
                    </SheetContent>
                </Sheet>
            )}

            <div className="space-y-2">
                {items.length > 0 ? (
                    items.map((item) => {
                        const itemAny = item as Record<string, any>;
                        const titleVal = String(itemAny[itemTitleKey] || "No Title");
                        const subtitleVal = itemSubtitleKey ? String(itemAny[itemSubtitleKey] || "") : null;

                        return (
                            <TemplateItem
                                key={item.id}
                                id={item.id}
                                title={titleVal}
                                subtitle={subtitleVal}
                                icon={icon}
                                onDelete={async (id) => {
                                    await onDelete(id);
                                    router.refresh();
                                }}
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