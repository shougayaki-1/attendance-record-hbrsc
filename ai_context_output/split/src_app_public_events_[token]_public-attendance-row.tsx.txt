"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { TableCell, TableRow } from "@/components/ui/table";
import { MessageSquare } from "lucide-react";
import { getGradeLabel, GradeConfig } from "@/lib/grade-logic";
import { ATTENDANCE_STATUS, TEAM_CATEGORY } from "@/lib/constants";

// パブリック用のメンバー型定義
export type PublicMember = {
    name: string;
    avatar_url: string | null;
    graduation_year: number | null;
    teams: { category: string } | null;
    role: string | null; // roleを追加
};

type Props = {
    member: PublicMember;
    status: string;
    note: string | null;
    fMonth: number;
    fDay: number;
    gradeConfig: GradeConfig[];
};

export function PublicAttendanceRow({
    member,
    status,
    note,
    fMonth,
    fDay,
    gradeConfig
}: Props) {
    const renderBadge = () => {
        switch (status) {
            case ATTENDANCE_STATUS.PRESENT:
                return <Badge className="bg-green-100 text-green-700 border-green-200 hover:bg-green-100 px-3 py-1 text-xs">出席</Badge>;
            case ATTENDANCE_STATUS.ABSENT:
                return <Badge variant="destructive" className="px-3 py-1 text-xs">欠席</Badge>;
            case ATTENDANCE_STATUS.LATE:
                return <Badge variant="secondary" className="bg-yellow-100 text-yellow-800 border-yellow-200 px-3 py-1 text-xs">遅刻</Badge>;
            case ATTENDANCE_STATUS.EARLY_LEAVE:
                return <Badge variant="secondary" className="bg-orange-100 text-orange-800 border-orange-200 px-3 py-1 text-xs">早退</Badge>;
            default:
                return <Badge variant="outline" className="text-slate-400 border-slate-200 px-3 py-1 text-xs">未回答</Badge>;
        }
    };

    return (
        <TableRow className="hover:bg-slate-50/50 border-b border-slate-100">
            <TableCell className="pl-4 w-[200px] align-top py-4">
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
                                ? (member.role && member.role !== 'general' ? "スタッフ" : getGradeLabel(member.graduation_year, gradeConfig, fMonth, fDay))
                                : "一般"}
                        </span>
                    </div>
                </div>
            </TableCell>
            <TableCell className="text-center w-[100px] align-top py-4">
                {renderBadge()}
            </TableCell>
            <TableCell className="text-xs text-slate-500 min-w-[150px] align-top py-4">
                {note && (
                    <div className="bg-yellow-50 p-2 rounded-lg border border-yellow-100 text-[10px] font-medium text-yellow-800 flex items-start gap-1">
                        <MessageSquare size={12} className="flex-shrink-0 mt-0.5" />
                        <span className="whitespace-pre-wrap break-all leading-relaxed">{note}</span>
                    </div>
                )}
            </TableCell>
        </TableRow>
    );
}