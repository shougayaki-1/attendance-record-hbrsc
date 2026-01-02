"use client";

import { useState } from "react";
import { updatePassword } from "@/actions/auth-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { FormError } from "@/components/ui/form-error"; // 追加
import { cn } from "@/lib/utils";

export default function ResetPasswordPage() {
    const [isLoading, setIsLoading] = useState(false);
    const [errors, setErrors] = useState<Record<string, string[]>>({});

    const handleSubmit = async (formData: FormData) => {
        setIsLoading(true);
        setErrors({});

        const res = await updatePassword(formData);

        if (res?.error || res?.fieldErrors) {
            if (res.fieldErrors) setErrors(res.fieldErrors);
            if (res.error) toast.error(res.error);
            setIsLoading(false);
        } else {
            toast.success("パスワードを変更しました");
            // 通常はここでダッシュボードへリダイレクトされる（Action内で指定済み）
        }
    };

    return (
        <div className="flex min-h-screen items-center justify-center bg-[#F8F9FA] px-4">
            <Card className="w-full max-w-md border-0 shadow-soft rounded-2xl">
                <CardHeader className="text-center">
                    <CardTitle className="text-xl font-bold text-slate-800">新しいパスワードの設定</CardTitle>
                    <CardDescription>
                        新しいパスワードを入力してください。
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form action={handleSubmit} className="space-y-4">
                        <div className="space-y-2">
                            <Label>新しいパスワード</Label>
                            <Input
                                name="password"
                                type="password"
                                required
                                className={cn("rounded-xl h-11", errors.password && "border-red-300")}
                                placeholder="6文字以上"
                                minLength={6}
                            />
                            <FormError messages={errors.password} />
                        </div>
                        <Button type="submit" disabled={isLoading} className="w-full h-12 rounded-xl bg-primary font-bold">
                            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            変更してログイン
                        </Button>
                    </form>
                </CardContent>
            </Card>
        </div>
    );
}