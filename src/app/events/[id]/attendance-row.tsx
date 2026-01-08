"use client";

import { OptimizedAvatar } from "@/components/optimized-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { TableCell } from "@/components/ui/table";
import { MoreVertical, MessageSquare, CheckCircle2, XCircle, AlertTriangle } from "lucide-react";
import { CoachCheckButton } from "./coach-check-button";
import { getGradeLabel } from "@/lib/grade-logic";
import { ATTENDANCE_STATUS, ROLES, TEAM_CATEGORY } from "@/lib/constants";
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
    responseDeadline?: string | null; // ★追加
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

    // 期限後回答の判定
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
                if (isRead) {
                    return (
                        <Badge variant="outline" className="text-green-600 border-green-200 bg-green-50 gap-1">
                            <CheckCircle2 className="h-3 w-3" /> 既読
                        </Badge>
                    );
                }
                return (
                    <Badge variant="outline" className="text-slate-400 border-slate-200 gap-1 bg-white">
                        <XCircle className="h-3 w-3" /> 未読
                    </Badge>
                );
        }
    };

    return (
        <>
            <TableCell className="pl-4 align-top py-4">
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
                                ? (member.role && member.role !== 'general' ? "スタッフ" : getGradeLabel(member.graduation_year, undefined, fMonth, fDay))
                                : "一般"}
                        </span>
                    </div>
                </div>
            </TableCell>
            <TableCell className="text-center align-top py-4">
                {renderBadge()}
            </TableCell>

            {/* ★追加: 更新日時列 */}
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