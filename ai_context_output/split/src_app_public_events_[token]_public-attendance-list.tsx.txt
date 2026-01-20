"use client";

import React, { useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TableHead, TableRow, TableCell } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"; // ★追加
import { ATTENDANCE_STATUS } from "@/lib/constants";
import { PublicAttendanceRow, PublicMember } from "./public-attendance-row";
import { GradeConfig } from "@/lib/grade-logic";
import { TableVirtuoso } from "react-virtuoso";
import { List, PieChart } from "lucide-react"; // ★追加
import { AttendanceStats } from "@/app/events/[id]/attendance-stats"; // ★追加
import { Attendance, MemberForList } from "@/types/app";

type AttendanceItem = {
    status: string;
    note: string | null;
    updated_at: string | null;
    isRead: boolean;
    member: PublicMember;
};

type Props = {
    formattedAttendances: AttendanceItem[];
    // Stats用props
    members: MemberForList[];
    rawAttendances: Attendance[];
    teamCategory: string;
    readMemberIds?: Set<string>;
    // 共通
    fMonth: number;
    fDay: number;
    gradeConfig: GradeConfig[];
    responseDeadline?: string | null;
};

export function PublicAttendanceList({
    formattedAttendances,
    members,
    rawAttendances,
    teamCategory,
    readMemberIds,
    fMonth,
    fDay,
    gradeConfig,
    responseDeadline
}: Props) {
    const [activeTab, setActiveTab] = useState("list");
    const [filterStatus, setFilterStatus] = useState("all");
    const [sortOrder, setSortOrder] = useState<"name" | "grade">("grade");

    const filteredAttendances = formattedAttendances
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
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <div className="flex flex-col md:flex-row justify-between items-end md:items-center gap-4 mb-4">
                <TabsList className="bg-slate-100 rounded-xl h-10 p-1">
                    <TabsTrigger value="list" className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm px-4 text-xs font-bold gap-2">
                        <List className="h-4 w-4" /> 名簿リスト
                    </TabsTrigger>
                    <TabsTrigger value="stats" className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm px-4 text-xs font-bold gap-2">
                        <PieChart className="h-4 w-4" /> 集計レポート
                    </TabsTrigger>
                </TabsList>

                {activeTab === "list" && (
                    <div className="flex gap-2 justify-end w-full md:w-auto">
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
                )}
            </div>

            <TabsContent value="list" className="space-y-4">
                <div className="rounded-2xl border bg-white overflow-hidden shadow-sm overflow-x-auto">
                    <TableVirtuoso
                        style={{ height: 500 }}
                        data={filteredAttendances}
                        components={{
                            Table: (props) => <table {...props} className="w-full caption-bottom text-sm" style={{ minWidth: "650px" }} />,
                            TableHead: React.forwardRef((props, ref) => <thead {...props} ref={ref} className="bg-slate-50/50 [&_tr]:border-b sticky top-0 z-10" />),
                            TableRow: (props) => <tr {...props} className="hover:bg-slate-50/50 border-b border-slate-100" />,
                            TableBody: React.forwardRef((props, ref) => <tbody {...props} ref={ref} className="[&_tr:last-child]:border-0" />),
                        }}
                        fixedHeaderContent={() => (
                            <TableRow>
                                <TableHead className="pl-4 font-bold text-slate-600 w-[200px] bg-slate-50/50">名前</TableHead>
                                <TableHead className="text-center font-bold text-slate-600 w-[80px] bg-slate-50/50">回答</TableHead>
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
                                responseDeadline={responseDeadline}
                            />
                        )}
                    />
                    {filteredAttendances.length === 0 && (
                        <div className="text-center py-8 text-slate-400 text-sm">
                            該当するメンバーはいません
                        </div>
                    )}
                </div>
            </TabsContent>

            <TabsContent value="stats">
                <AttendanceStats
                    members={members}
                    attendances={rawAttendances}
                    fMonth={fMonth}
                    fDay={fDay}
                    gradeConfig={gradeConfig}
                    teamCategory={teamCategory}
                    readMemberIds={readMemberIds}
                />
            </TabsContent>
        </Tabs>
    );
}