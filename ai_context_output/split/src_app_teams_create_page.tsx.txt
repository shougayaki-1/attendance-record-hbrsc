"use client";

import { useState } from "react";
import { createTeam } from "@/actions/team-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import Link from "next/link";
import { Users, ArrowLeft, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { FormError } from "@/components/ui/form-error"; // 追加
import { cn } from "@/lib/utils";

export default function CreateTeamPage() {
    const router = useRouter();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errors, setErrors] = useState<Record<string, string[]>>({});

    const handleSubmit = async (formData: FormData) => {
        setIsSubmitting(true);
        setErrors({});

        const res = await createTeam(formData);

        if (res?.error || res?.fieldErrors) {
            if (res.fieldErrors) setErrors(res.fieldErrors);
            if (res.error) toast.error(res.error);
            setIsSubmitting(false);
        } else if (res?.success) {
            toast.success("チームを作成しました");
            router.push(`/teams/${res.teamId}/dashboard`);
            router.refresh();
        }
    };

    return (
        <div className="flex min-h-screen items-center justify-center bg-[#F8F9FA] p-4">
            <Card className="w-full max-w-lg border-0 shadow-soft rounded-2xl overflow-hidden">
                <div className="bg-primary/5 p-6 text-center border-b border-primary/10">
                    <div className="mx-auto bg-white p-3 rounded-full w-fit mb-3 shadow-sm text-primary">
                        <Users className="h-8 w-8" />
                    </div>
                    <CardTitle className="text-2xl font-poppins font-extrabold text-primary">Create Team</CardTitle>
                    <CardDescription className="mt-2 text-slate-600">
                        新しいチームを作成して、活動を始めましょう。
                    </CardDescription>
                </div>

                <form action={handleSubmit}>
                    <CardContent className="space-y-6 p-6">
                        <div className="space-y-2">
                            <Label className="font-bold text-slate-700">チーム名</Label>
                            <Input
                                name="name"
                                placeholder="例: ホワイトベアーズ, ○○小学校PTA"
                                required
                                className={cn("h-12 rounded-xl text-lg", errors.name && "border-red-300")}
                            />
                            <FormError messages={errors.name} />
                        </div>

                        <div className="space-y-2">
                            <Label className="font-bold text-slate-700">チームの種類</Label>
                            <Select name="category" required defaultValue="school">
                                <SelectTrigger className="h-12 rounded-xl">
                                    <SelectValue placeholder="選択してください" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="school">学校・学年あり (例: 部活, スポ少)</SelectItem>
                                    <SelectItem value="general">一般・社会人 (学年管理なし)</SelectItem>
                                </SelectContent>
                            </Select>
                            <p className="text-xs text-slate-400 pl-1">
                                ※「学校」を選ぶと、メンバーごとに「学年（卒業年度）」を管理できます。
                            </p>
                        </div>
                    </CardContent>

                    <CardFooter className="flex flex-col-reverse sm:flex-row justify-between gap-4 p-6 bg-slate-50 border-t border-slate-100">
                        <Button variant="ghost" type="button" asChild className="rounded-xl text-slate-500 hover:text-slate-700">
                            <Link href="/">
                                <ArrowLeft className="mr-2 h-4 w-4" /> キャンセル
                            </Link>
                        </Button>
                        <Button type="submit" disabled={isSubmitting} className="rounded-xl bg-primary hover:bg-primary/90 font-bold shadow-md w-full sm:w-auto h-11 px-8">
                            {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
                            作成する
                        </Button>
                    </CardFooter>
                </form>
            </Card>
        </div>
    );
}