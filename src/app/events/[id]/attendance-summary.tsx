"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Loader2, BellRing } from "lucide-react";
import { sendAttendanceReminder } from "@/actions/event-actions";
import { toast } from "sonner";
import { Role, hasRole } from "@/lib/permissions";
import { ROLES, ATTENDANCE_STATUS } from "@/lib/constants";
import { Attendance } from "@/types/app";

type Props = {
    eventId: string;
    totalMembers: number;
    attendances: Attendance[];
    userRole: Role;
};

export function AttendanceSummary({ eventId, totalMembers, attendances, userRole }: Props) {
    const [isReminding, setIsReminding] = useState(false);

    const presentCount = attendances.filter(a => a.status === ATTENDANCE_STATUS.PRESENT).length;
    // undecidedCount は実際のメンバー数とattendancesレコードの差分等も考慮が必要だが、
    // ここではシンプルに出席数のみを表示

    const handleReminder = async () => {
        if (!confirm("未回答のメンバー全員にプッシュ通知を送りますか？")) return;

        setIsReminding(true);
        try {
            const res = await sendAttendanceReminder(eventId);
            if (res?.error) {
                toast.error(res.error);
            } else {
                toast.success("未回答者にリマインドを送りました");
            }
        } catch {
            toast.error("送信に失敗しました");
        } finally {
            setIsReminding(false);
        }
    };

    const canRemind = hasRole(userRole, ROLES.MANAGER);

    return (
        <div className="flex flex-col sm:flex-row justify-between items-center gap-4 bg-slate-50 p-3 rounded-2xl border mb-4">
            <div className="flex items-center gap-4">
                <div>
                    <h3 className="font-bold text-slate-800">出欠リスト</h3>
                    <div className="text-xs text-slate-500 font-mono">
                        出席: <span className="font-bold text-slate-700">{presentCount}</span> / {totalMembers}
                    </div>
                </div>
                {canRemind && (
                    <Button
                        variant="outline"
                        size="sm"
                        disabled={isReminding}
                        onClick={handleReminder}
                        className="rounded-xl border-orange-200 text-orange-600 h-9 font-bold bg-white hover:bg-orange-50"
                    >
                        {isReminding ? <Loader2 className="animate-spin mr-1 h-4 w-4" /> : <BellRing className="mr-1 h-4 w-4" />}
                        リマインド
                    </Button>
                )}
            </div>
        </div>
    );
}