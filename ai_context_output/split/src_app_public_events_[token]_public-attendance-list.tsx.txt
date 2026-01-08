"use client";

import React, { useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TableHead, TableRow, TableCell } from "@/components/ui/table";
import { ATTENDANCE_STATUS } from "@/lib/constants";
import { PublicAttendanceRow, PublicMember } from "./public-attendance-row";
import { GradeConfig } from "@/lib/grade-logic";
import { TableVirtuoso } from "react-virtuoso";

type AttendanceItem = {
    status: string;
    note: string | null;
    updated_at: string | null;
    isRead: boolean;
    member: PublicMember;
};

type Props = {
    attendances: AttendanceItem[];
    fMonth: number;
    fDay: number;
    gradeConfig: GradeConfig[];
    responseDeadline?: string | null; // ★追加
};

export function PublicAttendanceList({ attendances, fMonth, fDay, gradeConfig, responseDeadline }: Props) {
    const [filterStatus, setFilterStatus] = useState("all");
    const [sortOrder, setSortOrder] = useState<"name" | "grade">("grade");

    const filteredAttendances = attendances
        .filter((a) => {
            if (filterStatus === "all") return true;
            return a.status === filterStatus;
        })
        .sort((a, b) => {
            if (sortOrder === "name") {
                return a.member.name.localeCompare(b.member.name, "ja");
            }
            const gradeA = a.member.graduation_year || 9999;
            const gradeB = b.member.graduation_year || 9999;
            return gradeA - gradeB;
        });

    return (
        <div className="space-y-4">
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

            <div className="rounded-2xl border bg-white overflow-hidden shadow-sm">
                <TableVirtuoso
                    style={{ height: 500 }}
                    data={filteredAttendances}
                    components={{
                        Table: (props) => <table {...props} className="w-full caption-bottom text-sm" />,
                        TableHead: React.forwardRef((props, ref) => <thead {...props} ref={ref} className="bg-slate-50/50 [&_tr]:border-b" />),
                        TableRow: (props) => <tr {...props} className="hover:bg-slate-50/50 border-b border-slate-100" />,
                        TableBody: React.forwardRef((props, ref) => <tbody {...props} ref={ref} className="[&_tr:last-child]:border-0" />),
                    }}
                    fixedHeaderContent={() => (
                        <TableRow>
                            <TableHead className="pl-4 font-bold text-slate-600 w-[200px] bg-slate-50/50">名前</TableHead>
                            <TableHead className="text-center font-bold text-slate-600 w-[80px] bg-slate-50/50">回答</TableHead>
                            {/* ★追加: 更新日時列 */}
                            <TableHead className="text-center font-bold text-slate-600 w-[120px] bg-slate-50/50">更新日時</TableHead>
                            <TableHead className="font-bold text-slate-600 min-w-[150px] bg-slate-50/50">備考</TableHead>
                        </TableRow>
                    )}
                    itemContent={(index, a) => (
                        <PublicAttendanceRow
                            key={index}
                            member={a.member}
                            status={a.status}
                            note={a.note}
                            isRead={a.isRead}
                            updatedAt={a.updated_at}
                            fMonth={fMonth}
                            fDay={fDay}
                            gradeConfig={gradeConfig}
                            responseDeadline={responseDeadline} // ★追加
                        />
                    )}
                />
                {filteredAttendances.length === 0 && (
                    <div className="text-center py-8 text-slate-400 text-sm">
                        該当するメンバーはいません
                    </div>
                )}
            </div>
        </div>
    );
}