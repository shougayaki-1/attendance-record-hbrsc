"use client";

import { OptimizedAvatar } from "@/components/optimized-avatar";
import { StatusBadge, LateResponseBadge } from "@/components/ui/status-badge";
import { TableCell } from "@/components/ui/table";
import { MessageSquare } from "lucide-react";
import { getGradeLabel, GradeConfig } from "@/lib/grade-logic";
import { ATTENDANCE_STATUS, TEAM_CATEGORY, DATE_FORMAT } from "@/lib/constants";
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
                <StatusBadge status={status} isRead={isRead} />
            </TableCell>

            <TableCell className="text-center align-top py-4">
                {attendance?.updated_at && (
                    <div className="flex flex-col items-center">
                        <span className="text-xs text-slate-600 font-mono">
                            {format(new Date(attendance.updated_at), DATE_FORMAT.ATTENDANCE_ROW)}
                        </span>
                        {isLate && <LateResponseBadge className="mt-1" />}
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