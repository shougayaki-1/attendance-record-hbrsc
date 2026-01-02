"use client";

import { useState } from "react"; // 追加
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Plus, Trash2, LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { FormError } from "@/components/ui/form-error"; // 追加
import { cn } from "@/lib/utils";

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

type FormField = {
    name: string;
    label: string;
    type?: "text" | "textarea" | "time";
    required?: boolean;
    placeholder?: string;
};

type TemplateTabProps = {
    teamId: string;
    items: any[];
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
    const [isOpen, setIsOpen] = useState(false); // シート開閉管理

    const handleSave = async (formData: FormData) => {
        setErrors({});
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

    return (
        <div className="space-y-4">
            <Sheet open={isOpen} onOpenChange={setIsOpen}>
                <SheetTrigger asChild>
                    <Button className="w-full h-14 rounded-2xl bg-primary font-bold shadow-soft">
                        <Plus className="mr-2 h-5 w-5" /> {title}を追加
                    </Button>
                </SheetTrigger>
                <SheetContent side="bottom" className="h-[80vh] rounded-t-3xl p-6 overflow-y-auto text-left">
                    <SheetHeader className="mb-6 text-left">
                        <SheetTitle>{title}の作成</SheetTitle>
                    </SheetHeader>
                    <form action={handleSave} className="space-y-4">
                        <input type="hidden" name="teamId" value={teamId} />

                        {fields.map((field) => (
                            <div key={field.name} className="grid gap-2">
                                <Label>{field.label}</Label>
                                {field.type === "textarea" ? (
                                    <Textarea
                                        name={field.name}
                                        required={field.required}
                                        placeholder={field.placeholder}
                                        className={cn("rounded-xl min-h-[120px]", errors[field.name] && "border-red-300")}
                                    />
                                ) : (
                                    <Input
                                        type={field.type || "text"}
                                        name={field.name}
                                        required={field.required}
                                        placeholder={field.placeholder}
                                        className={cn("rounded-xl h-11", errors[field.name] && "border-red-300")}
                                    />
                                )}
                                <FormError messages={errors[field.name]} />
                            </div>
                        ))}

                        <Button type="submit" className="w-full h-12 rounded-xl font-bold mt-4 shadow-md">
                            保存する
                        </Button>
                    </form>
                </SheetContent>
            </Sheet>

            <div className="space-y-2">
                {items.length > 0 ? (
                    items.map((item) => (
                        <TemplateItem
                            key={item.id}
                            id={item.id}
                            title={item[itemTitleKey]}
                            subtitle={itemSubtitleKey ? item[itemSubtitleKey] : undefined}
                            icon={icon}
                            onDelete={async (id) => {
                                await onDelete(id);
                                router.refresh();
                            }}
                        />
                    ))
                ) : (
                    <p className="text-center text-slate-400 py-8 text-sm">テンプレートはありません</p>
                )}
            </div>
        </div>
    );
}