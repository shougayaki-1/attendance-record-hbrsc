"use client";

import { useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableHead, TableHeader, TableRow, TableCell } from "@/components/ui/table";
import { ATTENDANCE_STATUS } from "@/lib/constants";
import { PublicAttendanceRow, PublicMember } from "./public-attendance-row";
import { GradeConfig } from "@/lib/grade-logic";

type AttendanceItem = {
    status: string;
    note: string | null;
    member: PublicMember;
};

type Props = {
    attendances: AttendanceItem[];
    fMonth: number;
    fDay: number;
    gradeConfig: GradeConfig[];
};

export function PublicAttendanceList({ attendances, fMonth, fDay, gradeConfig }: Props) {
    const [filterStatus, setFilterStatus] = useState("all");
    const [sortOrder, setSortOrder] = useState<"name" | "grade">("grade");

    // フィルタリングとソート処理
    const filteredAttendances = attendances
        .filter((a) => {
            if (filterStatus === "all") return true;
            return a.status === filterStatus;
        })
        .sort((a, b) => {
            if (sortOrder === "name") {
                return a.member.name.localeCompare(b.member.name, "ja");
            }
            // 学年順 (graduation_yearが小さい＝高学年だが、通常は学年順＝年齢順＝graduation_year昇順で並べることが多い)
            const gradeA = a.member.graduation_year || 9999;
            const gradeB = b.member.graduation_year || 9999;
            return gradeA - gradeB;
        });

    return (
        <div className="space-y-4">
            {/* フィルター・ソートバー */}
            <div className="flex gap-2 justify-end">
                <Select value={filterStatus} onValueChange={setFilterStatus}>
                    <SelectTrigger className="h-9 w-32 bg-white rounded-xl text-xs shadow-sm border-slate-200">
                        <SelectValue placeholder="絞り込み" />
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

                <Select value={sortOrder} onValueChange={(v: "name" | "grade") => setSortOrder(v)}>
                    <SelectTrigger className="h-9 w-32 bg-white rounded-xl text-xs shadow-sm border-slate-200 shrink-0">
                        <SelectValue placeholder="並び替え" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="grade">学年順</SelectItem>
                        <SelectItem value="name">名前順</SelectItem>
                    </SelectContent>
                </Select>
            </div>

            {/* リスト表示 (Tableコンポーネントに変更) */}
            <div className="rounded-2xl border bg-white overflow-hidden shadow-sm overflow-x-auto">
                <Table style={{ minWidth: "600px" }}>
                    <TableHeader className="bg-slate-50/50">
                        <TableRow>
                            <TableHead className="pl-4 font-bold text-slate-600 w-[200px]">名前</TableHead>
                            <TableHead className="text-center font-bold text-slate-600 w-[100px]">回答</TableHead>
                            <TableHead className="font-bold text-slate-600 min-w-[150px]">備考</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {filteredAttendances.length > 0 ? (
                            filteredAttendances.map((a, i) => (
                                <PublicAttendanceRow
                                    key={i}
                                    member={a.member}
                                    status={a.status}
                                    note={a.note}
                                    fMonth={fMonth}
                                    fDay={fDay}
                                    gradeConfig={gradeConfig}
                                />
                            ))
                        ) : (
                            <TableRow>
                                <TableCell colSpan={3} className="text-center py-8 text-slate-400 text-sm">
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