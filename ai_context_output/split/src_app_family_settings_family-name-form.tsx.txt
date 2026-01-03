"use client";

import { useState, useRef } from "react";
import { updateFamilyNameAction } from "@/actions/family-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CardContent, CardFooter } from "@/components/ui/card";
import { FormError } from "@/components/ui/form-error";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";

type Props = {
    familyId: string;
    initialName: string;
};

export function FamilyNameForm({ familyId, initialName }: Props) {
    const [errors, setErrors] = useState<Record<string, string[]>>({});
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Optimistic UIは使いませんが、UX向上のためローディング制御とトーストを調整します
    // ※フォーム送信時に即座に「保存しました」と出すのは、入力バリデーションがあるため少し危険です。
    // 代わりに、保存ボタンを押した後のフィードバックを高速化します。

    const handleSubmit = async (formData: FormData) => {
        setIsSubmitting(true);
        setErrors({});

        try {
            const res = await updateFamilyNameAction(formData);

            if (res.error || res.fieldErrors) {
                if (res.fieldErrors) setErrors(res.fieldErrors);
                if (res.error) toast.error(res.error);
            } else {
                toast.success("家族名を更新しました");
                // 入力欄の値はそのまま維持
            }
        } catch {
            toast.error("更新に失敗しました");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <form action={handleSubmit}>
            <CardContent>
                <input type="hidden" name="familyId" value={familyId} />
                <div className="space-y-2">
                    <Label>家族名</Label>
                    <Input
                        name="name"
                        defaultValue={initialName}
                        placeholder="例: 佐藤家"
                        className={cn("rounded-xl h-11", errors.name && "border-red-300")}
                        disabled={isSubmitting}
                    />
                    <FormError messages={errors.name} />
                </div>
            </CardContent>
            <CardFooter className="bg-slate-50/50 rounded-b-2xl p-4 flex justify-end">
                <Button type="submit" disabled={isSubmitting} className="bg-primary hover:bg-primary/90 font-bold rounded-xl px-6">
                    {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    保存する
                </Button>
            </CardFooter>
        </form>
    );
}