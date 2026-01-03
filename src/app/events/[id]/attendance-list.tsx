"use client";

import { useState, useOptimistic, startTransition } from "react";
import { updateAttendance } from "@/actions/family-actions";
import { Table, TableBody, TableHead, TableHeader, TableRow, TableCell } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ATTENDANCE_STATUS, ROLES } from "@/lib/constants";
import { Role, hasRole } from "@/lib/permissions";
import { toast } from "sonner";
import { AttendanceSummary } from "./attendance-summary";
import { AttendanceRow } from "./attendance-row";
import { AttendanceStats } from "./attendance-stats";
import { Member, Attendance } from "@/types/app";
import { Database } from "@/types/supabase";
import { GradeConfig } from "@/lib/grade-logic";
import { List, PieChart } from "lucide-react";

// 表示用に必要なプロパティを持つメンバー型
export type MemberForList = Member & {
    teams: { category: string } | null;
    groups: { id: string; name: string }[];
};

// ステータス型
type AttendanceStatus = Database['public']['Enums']['attendance_status'];

type Props = {
    eventId: string;
    members: MemberForList[];
    attendances: Attendance[];
    userRole: Role;
    fMonth: number;
    fDay: number;
    gradeConfig: GradeConfig[];
    teamCategory: string;
};

export function AttendanceList({ eventId, members, attendances: initialAttendances, userRole, fMonth, fDay, gradeConfig, teamCategory }: Props) {
    const [filterStatus, setFilterStatus] = useState("all");
    const [sortOrder, setSortOrder] = useState<"name" | "grade">("grade");
    const [activeTab, setActiveTab] = useState("list");

    const [optimisticAttendances, setOptimisticAttendances] = useOptimistic(
        initialAttendances,
        (state, { memberId, newStatus }: { memberId: string; newStatus: AttendanceStatus }) => {
            const exists = state.find(a => a.member_id === memberId);
            if (exists) {
                return state.map(a => a.member_id === memberId ? { ...a, status: newStatus } : a);
            } else {
                return [...state, {
                    id: `temp-${memberId}`,
                    member_id: memberId,
                    status: newStatus,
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
        if (!Object.values(ATTENDANCE_STATUS).includes(newStatus as any)) return;
        const status = newStatus as AttendanceStatus;

        startTransition(() => {
            setOptimisticAttendances({ memberId, newStatus: status });
        });

        try {
            await updateAttendance(eventId, memberId, status);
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
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <div className="flex flex-col sm:flex-row justify-between items-end sm:items-center gap-4 mb-4">
                <TabsList className="bg-slate-100 rounded-xl h-10 p-1">
                    <TabsTrigger value="list" className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm px-4 text-xs font-bold gap-2">
                        <List className="h-4 w-4" /> 名簿リスト
                    </TabsTrigger>
                    <TabsTrigger value="stats" className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm px-4 text-xs font-bold gap-2">
                        <PieChart className="h-4 w-4" /> 集計レポート
                    </TabsTrigger>
                </TabsList>

                {activeTab === "list" && (
                    <div className="flex gap-2 w-full sm:w-auto">
                        <Select value={filterStatus} onValueChange={setFilterStatus}>
                            <SelectTrigger className="h-9 w-full sm:w-28 bg-white rounded-xl text-xs shadow-sm">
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
                        <Select value={sortOrder} onValueChange={(v) => setSortOrder(v as "name" | "grade")}>
                            <SelectTrigger className="h-9 w-full sm:w-28 bg-white rounded-xl text-xs shadow-sm">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="grade">学年順</SelectItem>
                                <SelectItem value="name">名前順</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                )}
            </div>

            <TabsContent value="list" className="space-y-4">
                <AttendanceSummary
                    eventId={eventId}
                    totalMembers={members.length}
                    attendances={optimisticAttendances}
                    userRole={userRole}
                />

                <div className="rounded-2xl border bg-white overflow-hidden shadow-sm overflow-x-auto">
                    {/* テーブル幅を固定せず、コンテンツに合わせて広がるようにし、親divでスクロールさせる */}
                    <Table style={{ minWidth: "600px" }}>
                        <TableHeader className="bg-slate-50/50">
                            <TableRow>
                                <TableHead className="pl-4 font-bold text-slate-600 w-[200px]">名前</TableHead>
                                <TableHead className="text-center font-bold text-slate-600 w-[100px]">回答</TableHead>
                                <TableHead className="hidden md:table-cell font-bold text-slate-600 min-w-[150px]">備考</TableHead>
                                {canVerify && <TableHead className="text-center font-bold text-slate-600 w-[80px]">確認</TableHead>}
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
            </TabsContent>

            <TabsContent value="stats">
                <AttendanceStats
                    members={members}
                    attendances={optimisticAttendances}
                    fMonth={fMonth}
                    fDay={fDay}
                    gradeConfig={gradeConfig}
                    teamCategory={teamCategory}
                />
            </TabsContent>
        </Tabs>
    );
}