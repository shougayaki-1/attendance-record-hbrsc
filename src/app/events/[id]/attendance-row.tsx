"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { TableCell, TableRow } from "@/components/ui/table";
import { MoreVertical, MessageSquare } from "lucide-react";
import { CoachCheckButton } from "./coach-check-button";
import { getGradeLabel } from "@/lib/grade-logic";
import { ATTENDANCE_STATUS, ROLES, TEAM_CATEGORY } from "@/lib/constants";
import { Role, hasRole } from "@/lib/permissions";
import { MemberForList } from "./attendance-list";
import { Attendance } from "@/types/app";

type Props = {
    member: MemberForList;
    attendance?: Attendance;
    userRole: Role;
    fMonth: number;
    fDay: number;
    onUpdateStatus: (memberId: string, newStatus: string) => void;
};

export function AttendanceRow({
    member,
    attendance,
    userRole,
    fMonth,
    fDay,
    onUpdateStatus
}: Props) {
    const canVerify = hasRole(userRole, ROLES.COACH);
    const canEdit = hasRole(userRole, ROLES.MANAGER);

    const status = attendance?.status || ATTENDANCE_STATUS.UNDECIDED;

    const renderBadge = () => {
        switch (status) {
            case ATTENDANCE_STATUS.PRESENT:
                return <Badge className="bg-green-100 text-green-700 border-green-200 hover:bg-green-100">出席</Badge>;
            case ATTENDANCE_STATUS.ABSENT:
                return <Badge variant="destructive">欠席</Badge>;
            case ATTENDANCE_STATUS.LATE:
                return <Badge variant="secondary" className="bg-yellow-100 text-yellow-800 border-yellow-200">遅刻</Badge>;
            case ATTENDANCE_STATUS.EARLY_LEAVE:
                return <Badge variant="secondary" className="bg-orange-100 text-orange-800 border-orange-200">早退</Badge>;
            default:
                return <Badge variant="outline" className="text-slate-400 border-slate-200">未回答</Badge>;
        }
    };

    return (
        <TableRow className="hover:bg-slate-50/50">
            <TableCell className="pl-4 align-top py-4">
                <div className="flex items-center gap-3">
                    <Avatar className="h-9 w-9 border border-slate-100 shrink-0">
                        <AvatarImage src={member.avatar_url || ""} />
                        <AvatarFallback className="bg-slate-100 text-slate-500 font-bold text-xs">
                            {member.name[0]}
                        </AvatarFallback>
                    </Avatar>
                    <div className="flex flex-col">
                        <span className="font-bold text-sm text-slate-700">{member.name}</span>
                        <span className="text-[10px] text-slate-400 font-bold">
                            {member.teams?.category === TEAM_CATEGORY.SCHOOL
                                ? (member.role && member.role !== 'general'
                                    ? "スタッフ"
                                    : getGradeLabel(member.graduation_year, undefined, fMonth, fDay)
                                )
                                : "一般"}
                        </span>
                    </div>
                </div>
            </TableCell>
            <TableCell className="text-center align-top py-4">
                {renderBadge()}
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
        </TableRow>
    );
}