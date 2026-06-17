"use client";

import { OptimizedAvatar } from "@/components/optimized-avatar";
import { Button } from "@/components/ui/button";
import { StatusBadge, LateResponseBadge } from "@/components/ui/status-badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { TableCell } from "@/components/ui/table";
import { MoreVertical, MessageSquare } from "lucide-react";
import { CoachCheckButton } from "./coach-check-button";
import { getGradeLabel } from "@/lib/grade-logic";
import { ATTENDANCE_STATUS, ROLES, TEAM_CATEGORY, DATE_FORMAT } from "@/lib/constants";
import { Role, hasRole } from "@/lib/permissions";
import { Attendance, MemberForList } from "@/types/app";
import { format } from "date-fns";

type Props = {
    member: MemberForList;
    attendance?: Attendance;
    userRole: Role;
    fMonth: number;
    fDay: number;
    onUpdateStatus: (memberId: string, newStatus: string) => void;
    isRead: boolean;
    responseDeadline?: string | null;
};

export function AttendanceRow({
    member,
    attendance,
    userRole,
    fMonth,
    fDay,
    onUpdateStatus,
    isRead,
    responseDeadline
}: Props) {
    const canVerify = hasRole(userRole, ROLES.COACH);
    const canEdit = hasRole(userRole, ROLES.MANAGER);

    const status = attendance?.status || ATTENDANCE_STATUS.UNDECIDED;

    const isLate = responseDeadline && attendance?.updated_at && new Date(attendance.updated_at) > new Date(responseDeadline);

    return (
        <>
            <TableCell className="pl-4 align-top py-4">
                <div className="flex items-center gap-3">
                    <OptimizedAvatar
                        src={member.avatar_url}
                        /* 修正: 安全なアクセス */
                        fallback={member.name?.[0] ?? "?"}
                        className="h-9 w-9 border border-slate-100 shrink-0"
                    />
                    <div className="flex flex-col">
                        <span className="font-bold text-sm text-slate-700">{member.name}</span>
                        <span className="text-[10px] text-slate-400 font-bold">
                            {member.teams?.category === TEAM_CATEGORY.SCHOOL
                                ? (member.role && member.role !== 'general' ? "スタッフ" : getGradeLabel(member.graduation_year, undefined, fMonth, fDay))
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

            <TableCell className="text-xs text-slate-500 hidden md:table-cell align-top py-4">
                {attendance?.note && (
                    <div className="bg-yellow-50 p-2 rounded-lg border border-yellow-100 text-[10px] font-medium text-yellow-800 flex items-start gap-1">
                        <MessageSquare size={12} className="flex-shrink-0 mt-0.5" />
                        <span className="whitespace-pre-wrap break-all leading-relaxed">{attendance.note}</span>
                    </div>
                )}
            </TableCell>
            {canVerify && (
                <TableCell className="text-center align-top py-4">
                    <CoachCheckButton
                        attendanceId={attendance?.id || ""}
                        initialVerified={attendance?.is_verified || false}
                        disabled={!attendance || status === ATTENDANCE_STATUS.UNDECIDED}
                    />
                </TableCell>
            )}
            {canEdit && (
                <TableCell className="pr-2 text-right align-top py-4">
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full text-slate-400 hover:text-slate-600">
                                <MoreVertical size={16} />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => onUpdateStatus(member.id, ATTENDANCE_STATUS.PRESENT)}>
                                出席にする
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => onUpdateStatus(member.id, ATTENDANCE_STATUS.ABSENT)}>
                                欠席にする
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => onUpdateStatus(member.id, ATTENDANCE_STATUS.LATE)}>
                                遅刻にする
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => onUpdateStatus(member.id, ATTENDANCE_STATUS.EARLY_LEAVE)}>
                                早退にする
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => onUpdateStatus(member.id, ATTENDANCE_STATUS.UNDECIDED)}>
                                未回答に戻す
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </TableCell>
            )}
        </>
    );
}