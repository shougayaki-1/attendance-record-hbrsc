"use client";

import { OptimizedAvatar } from "@/components/optimized-avatar";
import { Badge } from "@/components/ui/badge";
import { TableCell } from "@/components/ui/table";
import { MessageSquare, CheckCircle2, XCircle, AlertTriangle } from "lucide-react";
import { getGradeLabel, GradeConfig } from "@/lib/grade-logic";
import { ATTENDANCE_STATUS, TEAM_CATEGORY } from "@/lib/constants";
import { format } from "date-fns";

export type PublicMember = {
    name: string;
    avatar_url: string | null;
    graduation_year: number | null;
    teams: { category: string } | null;
    role: string | null;
};

type Props = {
    member: PublicMember;
    status: string;
    note: string | null;
    isRead: boolean;
    updatedAt: string | null;
    fMonth: number;
    fDay: number;
    gradeConfig: GradeConfig[];
    responseDeadline?: string | null; // ★追加
};

export function PublicAttendanceRow({
    member,
    status,
    note,
    isRead,
    updatedAt,
    fMonth,
    fDay,
    gradeConfig,
    responseDeadline
}: Props) {
    // 期限後回答の判定
    const isLate = responseDeadline && updatedAt && new Date(updatedAt) > new Date(responseDeadline);

    const renderBadge = () => {
        switch (status) {
            case ATTENDANCE_STATUS.PRESENT:
                return <Badge className="bg-[#1976D2] hover:bg-[#1565C0] px-3 py-1 text-xs">出席</Badge>;
            case ATTENDANCE_STATUS.ABSENT:
                return <Badge className="bg-[#D32F2F] hover:bg-[#C62828] px-3 py-1 text-xs">欠席</Badge>;
            case ATTENDANCE_STATUS.LATE:
                return <Badge className="bg-[#FBC02D] hover:bg-[#F9A825] text-white px-3 py-1 text-xs">遅刻</Badge>;
            case ATTENDANCE_STATUS.EARLY_LEAVE:
                return <Badge className="bg-[#FBC02D] hover:bg-[#F9A825] text-white px-3 py-1 text-xs">早退</Badge>;
            default:
                if (isRead) {
                    return <Badge variant="outline" className="text-green-600 border-green-200 bg-green-50 px-3 py-1 text-xs gap-1"><CheckCircle2 className="w-3 h-3" />既読</Badge>;
                }
                return <Badge variant="outline" className="text-slate-400 border-slate-200 px-3 py-1 text-xs gap-1 bg-white"><XCircle className="w-3 h-3" />未読</Badge>;
        }
    };

    return (
        <>
            <TableCell className="pl-4 w-[200px] align-top py-4">
                <div className="flex items-center gap-3">
                    <OptimizedAvatar
                        src={member.avatar_url}
                        fallback={member.name[0]}
                        className="h-9 w-9 border border-slate-100 shrink-0"
                    />
                    <div className="flex flex-col">
                        <span className="font-bold text-sm text-slate-700">{member.name}</span>
                        <span className="text-[10px] text-slate-400 font-bold">
                            {member.teams?.category === TEAM_CATEGORY.SCHOOL
                                ? (member.role && member.role !== 'general' ? "スタッフ" : getGradeLabel(member.graduation_year, gradeConfig, fMonth, fDay))
                                : "一般"}
                        </span>
                    </div>
                </div>
            </TableCell>
            <TableCell className="text-center w-[80px] align-top py-4">
                {renderBadge()}
            </TableCell>

            {/* ★追加: 更新日時列 */}
            <TableCell className="text-center align-top py-4 w-[120px]">
                {updatedAt && (
                    <div className="flex flex-col items-center">
                        <span className="text-xs text-slate-600 font-mono">
                            {format(new Date(updatedAt), "MM/dd HH:mm")}
                        </span>
                        {isLate && (
                            <Badge variant="outline" className="text-[9px] text-red-500 border-red-200 bg-red-50 mt-1 gap-1 px-1 py-0 h-4">
                                <AlertTriangle className="h-2.5 w-2.5" /> 期限後
                            </Badge>
                        )}
                    </div>
                )}
            </TableCell>

            <TableCell className="text-xs text-slate-500 min-w-[150px] align-top py-4">
                {note && (
                    <div className="bg-yellow-50 p-2 rounded-lg border border-yellow-100 text-[10px] font-medium text-yellow-800 flex items-start gap-1">
                        <MessageSquare size={12} className="flex-shrink-0 mt-0.5" />
                        <span className="whitespace-pre-wrap break-all leading-relaxed">{note}</span>
                    </div>
                )}
            </TableCell>
        </>
    );
}