"use client";

import { OptimizedAvatar } from "@/components/optimized-avatar";
import { Badge } from "@/components/ui/badge";
import { TableCell } from "@/components/ui/table";
import { MessageSquare, AlertTriangle, CheckCircle2, XCircle } from "lucide-react"; // ★アイコン追加
import { getGradeLabel, GradeConfig } from "@/lib/grade-logic";
import { ATTENDANCE_STATUS, TEAM_CATEGORY } from "@/lib/constants";
import { format } from "date-fns";

export type PublicMember = {
    id: string;
    name: string;
    avatar_url: string | null;
    role: string | null;
    graduation_year: number | null;
    groups: { id: string; name: string }[];
};

export type PublicAttendance = {
    member_id: string;
    status: string;
    note: string | null;
    updated_at: string | null;
};

type Props = {
    member: PublicMember;
    attendance?: PublicAttendance;
    isRead: boolean; // ★追加
    fMonth: number;
    fDay: number;
    gradeConfig: GradeConfig[];
    teamCategory: string;
    responseDeadline?: string | null;
};

export function PublicAttendanceRow({
    member,
    attendance,
    isRead, // ★追加
    fMonth,
    fDay,
    gradeConfig,
    teamCategory,
    responseDeadline
}: Props) {
    const status = attendance?.status || ATTENDANCE_STATUS.UNDECIDED;
    const isLate = responseDeadline && attendance?.updated_at && new Date(attendance.updated_at) > new Date(responseDeadline);

    const renderBadge = () => {
        switch (status) {
            case ATTENDANCE_STATUS.PRESENT:
                return <Badge className="bg-[#1976D2] hover:bg-[#1565C0]">出席</Badge>;
            case ATTENDANCE_STATUS.ABSENT:
                return <Badge className="bg-[#D32F2F] hover:bg-[#C62828]">欠席</Badge>;
            case ATTENDANCE_STATUS.LATE:
                return <Badge className="bg-[#FBC02D] hover:bg-[#F9A825] text-white">遅刻</Badge>;
            case ATTENDANCE_STATUS.EARLY_LEAVE:
                return <Badge className="bg-[#FBC02D] hover:bg-[#F9A825] text-white">早退</Badge>;
            default:
                // ★修正: 未回答時は既読ステータスを表示
                if (isRead) {
                    return <Badge variant="outline" className="text-green-600 border-green-200 bg-green-50 gap-1"><CheckCircle2 className="w-3 h-3" />既読</Badge>;
                }
                return <Badge variant="outline" className="text-slate-400 border-slate-200 bg-white gap-1"><XCircle className="w-3 h-3" />未読</Badge>;
        }
    };

    return (
        <>
            <TableCell className="pl-4 align-top py-4">
                <div className="flex items-center gap-3">
                    <OptimizedAvatar
                        src={member.avatar_url}
                        fallback={member.name?.[0] || "?"}
                        className="h-9 w-9 border border-slate-100 shrink-0"
                    />
                    <div className="flex flex-col">
                        <span className="font-bold text-sm text-slate-700">{member.name}</span>
                        <span className="text-[10px] text-slate-400 font-bold">
                            {teamCategory === TEAM_CATEGORY.SCHOOL
                                ? (member.role && member.role !== 'general' ? "スタッフ" : getGradeLabel(member.graduation_year, gradeConfig, fMonth, fDay))
                                : "一般"}
                        </span>
                    </div>
                </div>
            </TableCell>
            <TableCell className="text-center align-top py-4">
                {renderBadge()}
            </TableCell>

            <TableCell className="text-center align-top py-4">
                {attendance?.updated_at && (
                    <div className="flex flex-col items-center">
                        <span className="text-xs text-slate-600 font-mono">
                            {format(new Date(attendance.updated_at), "MM/dd HH:mm")}
                        </span>
                        {isLate && (
                            <Badge variant="outline" className="text-[9px] text-red-500 border-red-200 bg-red-50 mt-1 gap-1 px-1 py-0 h-4">
                                <AlertTriangle className="h-2.5 w-2.5" /> 期限後
                            </Badge>
                        )}
                    </div>
                )}
            </TableCell>

            <TableCell className="text-xs text-slate-500 align-top py-4">
                {attendance?.note && (
                    <div className="bg-yellow-50 p-2 rounded-lg border border-yellow-100 text-[10px] font-medium text-yellow-800 flex items-start gap-1">
                        <MessageSquare size={12} className="flex-shrink-0 mt-0.5" />
                        <span className="whitespace-pre-wrap break-all leading-relaxed">{attendance.note}</span>
                    </div>
                )}
            </TableCell>
        </>
    );
}