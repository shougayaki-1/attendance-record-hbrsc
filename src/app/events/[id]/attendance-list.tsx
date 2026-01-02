"use client";

import { useState, useOptimistic, startTransition } from "react";
import { updateAttendance } from "@/actions/family-actions";
import { Table, TableBody, TableHead, TableHeader, TableRow, TableCell } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ATTENDANCE_STATUS, ROLES } from "@/lib/constants";
import { Role, hasRole } from "@/lib/permissions";
import { toast } from "sonner";
import { AttendanceSummary } from "./attendance-summary";
import { AttendanceRow } from "./attendance-row";
import { Member, Attendance } from "@/types/app";

// 表示用に必要なプロパティを持つメンバー型
export type MemberForList = Member & {
    teams: { category: string } | null;
};

type Props = {
    eventId: string;
    members: MemberForList[];
    attendances: Attendance[];
    userRole: Role;
    fMonth: number;
    fDay: number;
};

export function AttendanceList({ eventId, members, attendances: initialAttendances, userRole, fMonth, fDay }: Props) {
    const [filterStatus, setFilterStatus] = useState("all");
    const [sortOrder, setSortOrder] = useState<"name" | "grade">("grade");

    const [optimisticAttendances, setOptimisticAttendances] = useOptimistic(
        initialAttendances,
        (state, { memberId, newStatus }: { memberId: string; newStatus: string }) => {
            const exists = state.find(a => a.member_id === memberId);
            if (exists) {
                // status は enum 型だが、ここでは文字列として扱うためキャスト
                return state.map(a => a.member_id === memberId ? { ...a, status: newStatus as any } : a);
            } else {
                return [...state, {
                    id: `temp-${memberId}`,
                    member_id: memberId,
                    status: newStatus as any,
                    is_verified: false,
                    event_id: eventId,
                    created_at: new Date().toISOString(),
                    updated_at: new Date().toISOString(),
                    note: null
                }];
            }
        }
    );

    const canVerify = hasRole(userRole, ROLES.COACH);
    const canEdit = hasRole(userRole, ROLES.MANAGER);

    const handleUpdateStatus = async (memberId: string, newStatus: string) => {
        startTransition(() => {
            setOptimisticAttendances({ memberId, newStatus });
        });

        try {
            await updateAttendance(eventId, memberId, newStatus);
            toast.success("更新しました");
        } catch (error) {
            toast.error("更新に失敗しました");
        }
    };

    const processedMembers = members
        .filter(m => {
            const att = optimisticAttendances.find(a => a.member_id === m.id);
            const status = att?.status || ATTENDANCE_STATUS.UNDECIDED;
            if (filterStatus === "all") return true;
            return status === filterStatus;
        })
        .sort((a, b) => {
            if (sortOrder === "name") return a.name.localeCompare(b.name);
            const gradeA = a.graduation_year || 9999;
            const gradeB = b.graduation_year || 9999;
            return gradeA - gradeB;
        });

    return (
        <div className="space-y-4 text-left">
            <div className="flex justify-end gap-2 mb-2">
                <Select value={filterStatus} onValueChange={setFilterStatus}>
                    <SelectTrigger className="h-9 w-28 bg-white rounded-xl text-xs shadow-sm">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">全員</SelectItem>
                        <SelectItem value={ATTENDANCE_STATUS.PRESENT}>出席</SelectItem>
                        <SelectItem value={ATTENDANCE_STATUS.ABSENT}>欠席</SelectItem>
                        <SelectItem value={ATTENDANCE_STATUS.LATE}>遅刻</SelectItem>
                        <SelectItem value={ATTENDANCE_STATUS.EARLY_LEAVE}>早退</SelectItem>
                        <SelectItem value={ATTENDANCE_STATUS.UNDECIDED}>未回答</SelectItem>
                    </SelectContent>
                </Select>
                <Select value={sortOrder} onValueChange={(v: any) => setSortOrder(v)}>
                    <SelectTrigger className="h-9 w-28 bg-white rounded-xl text-xs shadow-sm">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="grade">学年順</SelectItem>
                        <SelectItem value="name">名前順</SelectItem>
                    </SelectContent>
                </Select>
            </div>

            <AttendanceSummary
                eventId={eventId}
                totalMembers={members.length}
                attendances={optimisticAttendances}
                userRole={userRole}
            />

            <div className="rounded-2xl border bg-white overflow-hidden shadow-sm">
                <Table>
                    <TableHeader className="bg-slate-50/50">
                        <TableRow>
                            <TableHead className="pl-4 font-bold text-slate-600">名前</TableHead>
                            <TableHead className="text-center font-bold text-slate-600">回答</TableHead>
                            <TableHead className="hidden md:table-cell font-bold text-slate-600">備考</TableHead>
                            {canVerify && <TableHead className="text-center font-bold text-slate-600">確認</TableHead>}
                            {canEdit && <TableHead className="w-10"></TableHead>}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {processedMembers.length > 0 ? (
                            processedMembers.map((m) => {
                                const att = optimisticAttendances.find(a => a.member_id === m.id);
                                return (
                                    <AttendanceRow
                                        key={m.id}
                                        member={m}
                                        attendance={att}
                                        userRole={userRole}
                                        fMonth={fMonth}
                                        fDay={fDay}
                                        onUpdateStatus={handleUpdateStatus}
                                    />
                                );
                            })
                        ) : (
                            <TableRow>
                                <TableCell colSpan={5} className="text-center py-8 text-slate-400">
                                    該当するメンバーはいません
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}