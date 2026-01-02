"use client";

import { useState } from "react";
import { createTeam } from "@/actions/team-actions";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, School, Users } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils"; // クラス結合ユーティリティを使用

type TeamFormData = {
    name: string;
    category: "school" | "general";
    sportType: string;
};

export function CreateTeamWizard() {
    const router = useRouter();
    const [step, setStep] = useState(1);
    const [formData, setFormData] = useState<TeamFormData>({
        name: "",
        category: "school",
        sportType: "other"
    });
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSubmit = async () => {
        setIsSubmitting(true);
        const fd = new FormData();
        fd.set("name", formData.name);
        fd.set("category", formData.category);
        fd.set("sportType", formData.sportType);

        const res = await createTeam(fd);

        if (res.error) {
            toast.error(res.error);
            setIsSubmitting(false);
        } else if (res.success && res.teamId) {
            toast.success("チームを作成しました！");
            router.push(`/teams/${res.teamId}/dashboard`);
        }
    };

    return (
        <Card className="border-0 shadow-xl rounded-3xl overflow-hidden">
            <div className="bg-primary/5 p-2 flex gap-1 justify-center">
                <div className={cn("h-1.5 flex-1 rounded-full transition-colors", step >= 1 ? "bg-primary" : "bg-primary/10")} />
                <div className={cn("h-1.5 flex-1 rounded-full transition-colors", step >= 2 ? "bg-primary" : "bg-primary/10")} />
                <div className={cn("h-1.5 flex-1 rounded-full transition-colors", step >= 3 ? "bg-primary" : "bg-primary/10")} />
            </div>

            <CardHeader className="text-center pt-8 pb-4">
                <CardTitle className="text-xl font-extrabold text-slate-800">
                    {step === 1 && "どのようなチームですか？"}
                    {step === 2 && "チームについて教えてください"}
                    {step === 3 && "以下の内容で作成します"}
                </CardTitle>
            </CardHeader>

            <CardContent className="p-6 pt-2">
                {step === 1 && (
                    <div className="grid gap-4">
                        {/* 学校・学年管理 */}
                        <div
                            onClick={() => setFormData({ ...formData, category: "school" })}
                            className={cn(
                                "border-2 rounded-2xl p-4 flex items-center gap-4 cursor-pointer transition-all",
                                formData.category === "school"
                                    ? "border-primary bg-primary/5 shadow-sm ring-2 ring-primary/20"
                                    : "border-slate-100 hover:bg-slate-50 hover:border-slate-300"
                            )}
                        >
                            <div className={cn(
                                "p-3 rounded-full transition-colors",
                                formData.category === "school" ? "bg-blue-100 text-blue-600" : "bg-slate-100 text-slate-400"
                            )}>
                                <School />
                            </div>
                            <div className="flex-1">
                                <div className="font-bold text-base text-slate-800">学校・学年で管理</div>
                                <div className="text-xs text-slate-500 mt-1">部活動、スポーツ少年団、PTAなど。<br />年度ごとの学年更新が可能です。</div>
                            </div>
                            <div className={cn(
                                "w-5 h-5 rounded-full border-2 flex items-center justify-center",
                                formData.category === "school" ? "border-primary bg-primary" : "border-slate-300"
                            )}>
                                {formData.category === "school" && <div className="w-2 h-2 rounded-full bg-white" />}
                            </div>
                        </div>

                        {/* 一般チーム */}
                        <div
                            onClick={() => setFormData({ ...formData, category: "general" })}
                            className={cn(
                                "border-2 rounded-2xl p-4 flex items-center gap-4 cursor-pointer transition-all",
                                formData.category === "general"
                                    ? "border-primary bg-primary/5 shadow-sm ring-2 ring-primary/20"
                                    : "border-slate-100 hover:bg-slate-50 hover:border-slate-300"
                            )}
                        >
                            <div className={cn(
                                "p-3 rounded-full transition-colors",
                                formData.category === "general" ? "bg-orange-100 text-orange-600" : "bg-slate-100 text-slate-400"
                            )}>
                                <Users />
                            </div>
                            <div className="flex-1">
                                <div className="font-bold text-base text-slate-800">一般チーム</div>
                                <div className="text-xs text-slate-500 mt-1">社会人チーム、サークル、習い事など。<br />学年の概念がなくシンプルです。</div>
                            </div>
                            <div className={cn(
                                "w-5 h-5 rounded-full border-2 flex items-center justify-center",
                                formData.category === "general" ? "border-primary bg-primary" : "border-slate-300"
                            )}>
                                {formData.category === "general" && <div className="w-2 h-2 rounded-full bg-white" />}
                            </div>
                        </div>
                    </div>
                )}

                {step === 2 && (
                    <div className="space-y-6">
                        <div className="space-y-2">
                            <Label className="font-bold">チーム名</Label>
                            <Input
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                placeholder="例: ホワイトベアーズ"
                                className="h-12 text-lg rounded-xl"
                                autoFocus
                            />
                        </div>
                        <div className="space-y-2">
                            <Label className="font-bold">競技・種目（グループの自動作成用）</Label>
                            <Select
                                value={formData.sportType}
                                onValueChange={(v) => setFormData({ ...formData, sportType: v })}
                            >
                                <SelectTrigger className="h-12 rounded-xl"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="baseball">野球 (投手/捕手...)</SelectItem>
                                    <SelectItem value="soccer">サッカー (FW/MF...)</SelectItem>
                                    <SelectItem value="basketball">バスケットボール (PG/SG...)</SelectItem>
                                    <SelectItem value="music">吹奏楽 (木管/金管...)</SelectItem>
                                    <SelectItem value="other">その他 (自動作成なし)</SelectItem>
                                </SelectContent>
                            </Select>
                            <p className="text-xs text-slate-400">※選んだ競技に合わせて、よく使うグループを自動作成します。</p>
                        </div>
                    </div>
                )}

                {step === 3 && (
                    <div className="space-y-4 bg-slate-50 p-6 rounded-2xl border border-slate-100">
                        <div className="flex justify-between border-b pb-2">
                            <span className="text-slate-500 text-sm font-bold">チーム名</span>
                            <span className="font-bold text-lg text-slate-800">{formData.name}</span>
                        </div>
                        <div className="flex justify-between border-b pb-2">
                            <span className="text-slate-500 text-sm font-bold">タイプ</span>
                            <span className="font-bold text-slate-800">{formData.category === 'school' ? '学校・学年管理' : '一般'}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-500 text-sm font-bold">初期グループ</span>
                            <span className="font-bold text-slate-800">{formData.sportType === 'other' ? '基本のみ' : '競技に合わせて作成'}</span>
                        </div>
                    </div>
                )}
            </CardContent>

            <CardFooter className="flex justify-between p-6 pt-0">
                {step > 1 ? (
                    <Button variant="ghost" onClick={() => setStep(step - 1)} className="rounded-xl">戻る</Button>
                ) : (
                    <div />
                )}

                {step < 3 ? (
                    <Button onClick={() => setStep(step + 1)} disabled={step === 2 && !formData.name} className="rounded-xl font-bold px-8 shadow-md">次へ</Button>
                ) : (
                    <Button onClick={handleSubmit} disabled={isSubmitting} className="rounded-xl font-bold bg-primary hover:bg-primary/90 px-8 h-12 shadow-lg">
                        {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        チームを作成する
                    </Button>
                )}
            </CardFooter>
        </Card>
    );
}