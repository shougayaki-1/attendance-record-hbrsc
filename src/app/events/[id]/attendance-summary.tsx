"use client";

import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Loader2, BellRing, Send, Smartphone, Mail, Check } from "lucide-react";
import { sendAttendanceReminder } from "@/actions/event-actions";
import { toast } from "sonner";
import { Role, hasRole } from "@/lib/permissions";
import { ROLES, ATTENDANCE_STATUS } from "@/lib/constants";
import { Attendance } from "@/types/app";
import { summarizeSuppliedResults } from "@/features/attendance-navigation/ordinary-result-display";
import {
    Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";

type Props = {
    eventId: string;
    totalMembers: number;
    attendances: Attendance[];
    confirmedAttendances: Attendance[];
    members: { id: string }[];
    userRole: Role;
};

export function AttendanceSummary({ eventId, totalMembers, attendances, confirmedAttendances, members, userRole }: Props) {
    const [isReminding, setIsReminding] = useState(false);
    const [isOpen, setIsOpen] = useState(false);
    const [cooldown, setCooldown] = useState(0); // クールダウン秒数

    // クールダウンタイマー
    useEffect(() => {
        if (cooldown > 0) {
            const timer = setTimeout(() => setCooldown(c => c - 1), 1000);
            return () => clearTimeout(timer);
        }
    }, [cooldown]);

    // 回答済み数を計算 (UNDECIDED以外)
    const answeredCount = attendances.filter(a => a.status !== ATTENDANCE_STATUS.UNDECIDED).length;
    // Display a single confirmed count for the exact list currently supplied by the product.
    const result = useMemo(() => summarizeSuppliedResults(members, confirmedAttendances), [members, confirmedAttendances]);
    
    // 未回答数 (概算: 全メンバー - 回答済み)
    const unAnsweredCount = Math.max(0, totalMembers - answeredCount);

    const handleReminder = async () => {
        setIsReminding(true);
        try {
            const res = await sendAttendanceReminder(eventId);
            if (res?.error) {
                toast.error(res.error);
            } else {
                toast.success("リマインドを送信しました", {
                    description: "未回答のメンバーに通知が届きます"
                });
                setIsOpen(false);
                setCooldown(60); // 60秒のクールダウン
            }
        } catch {
            toast.error("送信に失敗しました");
        } finally {
            setIsReminding(false);
        }
    };

    const canRemind = hasRole(userRole, ROLES.MANAGER);

    return (
        <div className="flex flex-col sm:flex-row justify-between items-center gap-4 bg-slate-50 p-4 rounded-2xl border mb-4 shadow-sm">
            <div className="flex items-center gap-6 w-full sm:w-auto justify-between sm:justify-start">
                <div>
                    <h3 className="font-bold text-slate-800 text-sm">出欠状況</h3>
                    <div className="flex items-center gap-3 mt-1">
                        <span className="text-xs text-slate-500 font-medium">
                            参加予定: <span className="font-bold text-blue-600 text-lg">{result.plannedPresent}</span>
                            <span className="text-[10px] ml-0.5">/{result.target}</span>
                        </span>
                        <div className="h-3 w-[1px] bg-slate-300"></div>
                        <span className="text-xs text-slate-500 font-medium">
                            未回答: <span className="font-bold text-orange-500 text-lg">{result.unanswered}</span>
                        </span>
                    </div>
                    <p className="mt-2 text-xs text-slate-600">取得済みの回答で集計（遅刻・早退を含む参加予定）</p>
                </div>
            </div>

            {canRemind && (
                <Dialog open={isOpen} onOpenChange={setIsOpen}>
                    <DialogTrigger asChild>
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={unAnsweredCount === 0 || cooldown > 0}
                            className="w-full sm:w-auto rounded-xl border-orange-200 text-orange-700 h-10 font-bold bg-orange-50 hover:bg-orange-100 hover:text-orange-800 shadow-sm transition-all disabled:opacity-50"
                        >
                            {cooldown > 0 ? (
                                <>
                                    <Check className="mr-2 h-4 w-4" />
                                    送信済み ({cooldown})
                                </>
                            ) : (
                                <>
                                    <BellRing className="mr-2 h-4 w-4" />
                                    未回答者にリマインド
                                </>
                            )}
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-md">
                        <DialogHeader>
                            <DialogTitle className="flex items-center gap-2">
                                <Send className="h-5 w-5 text-orange-500" />
                                リマインド送信
                            </DialogTitle>
                            <DialogDescription>
                                未回答のメンバーに対して、回答を促す通知を送ります。<br />
                                ※重複送信を防ぐため、送信後はしばらく操作できません。
                                <br />送信対象の人数は従来の概算で、上の取得済み回答による集計とは異なる場合があります。
                            </DialogDescription>
                        </DialogHeader>

                        <div className="bg-slate-50 p-4 rounded-xl space-y-4 my-2">
                            <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                                <span className="text-sm font-bold text-slate-600">送信対象</span>
                                <Badge variant="secondary" className="bg-white text-slate-700 border border-slate-200">
                                    約 {unAnsweredCount} 名
                                </Badge>
                            </div>
                            
                            <div className="space-y-2">
                                <span className="text-xs font-bold text-slate-400">送信方法</span>
                                <div className="grid gap-2">
                                    <div className="flex items-center gap-3 p-2 bg-white rounded-lg border border-slate-100">
                                        <div className="bg-blue-100 p-1.5 rounded-full text-blue-600">
                                            <Smartphone className="h-4 w-4" />
                                        </div>
                                        <div className="text-xs">
                                            <span className="font-bold block text-slate-700">アプリ通知 (Push)</span>
                                            <span className="text-slate-400">通知設定をONにしている端末へ</span>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3 p-2 bg-white rounded-lg border border-slate-100">
                                        <div className="bg-green-100 p-1.5 rounded-full text-green-600">
                                            <Mail className="h-4 w-4" />
                                        </div>
                                        <div className="text-xs">
                                            <span className="font-bold block text-slate-700">メール通知</span>
                                            <span className="text-slate-400">登録済みアドレスへ回答リンクを送付</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <DialogFooter className="gap-2 sm:gap-0">
                            <Button variant="ghost" onClick={() => setIsOpen(false)} className="rounded-xl">
                                キャンセル
                            </Button>
                            <Button 
                                onClick={handleReminder} 
                                disabled={isReminding}
                                className="rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold"
                            >
                                {isReminding && <Loader2 className="animate-spin mr-2 h-4 w-4" />}
                                送信する
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            )}
        </div>
    );
}