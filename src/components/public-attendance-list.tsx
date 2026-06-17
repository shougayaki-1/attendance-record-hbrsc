"use client";

import React, { useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TableHead, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { ATTENDANCE_STATUS, DATE_FORMAT } from "@/lib/constants";
import { PublicAttendanceRow, PublicMember, PublicAttendance } from "./public-attendance-row";
import { GradeConfig } from "@/lib/grade-logic";
import { buildAttendanceCsvRows, filterMembersByStatus, sortMembersByGradeOrName, sanitizeFileName, triggerCsvDownload } from "@/lib/attendance-utils";
import { TableVirtuoso } from "react-virtuoso";
import { List, PieChart, Download, Loader2 } from "lucide-react";
import { AttendanceStats } from "@/app/events/[id]/attendance-stats"; 
import { toast } from "sonner";
import { format } from "date-fns";
import { MemberForList, Attendance } from "@/types/app";

type Props = {
    members: PublicMember[];
    attendances: PublicAttendance[];
    readMemberIds: Set<string>; // ★追加
    teamCategory: string;
    fMonth: number;
    fDay: number;
    gradeConfig: GradeConfig[];
    responseDeadline?: string | null;
    eventTitle: string;
    eventDate: string;
};

export function PublicAttendanceList({
    members,
    attendances,
    readMemberIds, // ★追加
    teamCategory,
    fMonth,
    fDay,
    gradeConfig,
    responseDeadline,
    eventTitle,
    eventDate
}: Props) {
    const [activeTab, setActiveTab] = useState("list");
    const [filterStatus, setFilterStatus] = useState("all");
    const [sortOrder, setSortOrder] = useState<"name" | "grade">("grade");
    const [isDownloading, setIsDownloading] = useState(false);

    const attendanceMap = new Map(attendances.map(a => [a.member_id, a]));

    const filteredMembers = sortMembersByGradeOrName(
        filterMembersByStatus(
            members,
            (m) => attendanceMap.get(m.id)?.status || ATTENDANCE_STATUS.UNDECIDED,
            filterStatus
        ),
        sortOrder
    );

    const handleDownloadCsv = async () => {
        setIsDownloading(true);
        try {
            const Papa = (await import("papaparse")).default;

            const csvData = buildAttendanceCsvRows(
                members,
                (m) => attendanceMap.get(m.id),
                { teamCategory, gradeConfig, fMonth, fDay }
            );

            const csv = Papa.unparse(csvData);
            const datePrefix = format(new Date(eventDate), DATE_FORMAT.CSV_FILENAME);
            const safeTitle = sanitizeFileName(eventTitle);
            triggerCsvDownload(csv, `${datePrefix}_${safeTitle}_出欠一覧.csv`);
            toast.success("ダウンロードしました");
        } catch (e) {
            console.error(e);
            toast.error("CSV生成に失敗しました");
        } finally {
            setIsDownloading(false);
        }
    };

    const VirtuosoTable = (props: React.TableHTMLAttributes<HTMLTableElement>) => <table {...props} className="w-full caption-bottom text-sm" style={{ minWidth: "600px" }} />;
    VirtuosoTable.displayName = 'VirtuosoTable';
    const VirtuosoTableHead = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>((props, ref) => <thead {...props} ref={ref} className="bg-slate-50/50 [&_tr]:border-b sticky top-0 z-10" />);
    VirtuosoTableHead.displayName = 'VirtuosoTableHead';
    const VirtuosoTableRow = (props: React.HTMLAttributes<HTMLTableRowElement>) => <tr {...props} className="border-b transition-colors hover:bg-slate-50" />;
    VirtuosoTableRow.displayName = 'VirtuosoTableRow';
    const VirtuosoTableBody = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>((props, ref) => <tbody {...props} ref={ref} className="[&_tr:last-child]:border-0" />);
    VirtuosoTableBody.displayName = 'VirtuosoTableBody';

    return (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <div className="flex flex-col md:flex-row justify-between items-end md:items-center gap-4 mb-4">
                <TabsList className="bg-white border rounded-xl h-10 p-1 shadow-sm">
                    <TabsTrigger value="list" className="rounded-lg data-[state=active]:bg-primary data-[state=active]:text-white px-4 text-xs font-bold gap-2">
                        <List className="h-4 w-4" /> 名簿リスト
                    </TabsTrigger>
                    <TabsTrigger value="stats" className="rounded-lg data-[state=active]:bg-primary data-[state=active]:text-white px-4 text-xs font-bold gap-2">
                        <PieChart className="h-4 w-4" /> 集計レポート
                    </TabsTrigger>
                </TabsList>

                {activeTab === "list" && (
                    <div className="flex flex-wrap gap-2 w-full md:w-auto justify-end">
                        <Button variant="outline" size="sm" onClick={handleDownloadCsv} disabled={isDownloading} className="h-9 rounded-xl border-slate-200 text-slate-600 font-bold bg-white">
                            {isDownloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4 mr-2" />} CSV
                        </Button>

                        <Select value={filterStatus} onValueChange={setFilterStatus}>
                            <SelectTrigger className="h-9 w-28 bg-white rounded-xl text-xs shadow-sm">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">全員</SelectItem>
                                <SelectItem value={ATTENDANCE_STATUS.PRESENT}>出席</SelectItem>
                                <SelectItem value={ATTENDANCE_STATUS.ABSENT}>欠席</SelectItem>
                                <SelectItem value={ATTENDANCE_STATUS.LATE}>遅刻/早退</SelectItem>
                                <SelectItem value={ATTENDANCE_STATUS.UNDECIDED}>未回答</SelectItem>
                            </SelectContent>
                        </Select>
                        
                        <Select value={sortOrder} onValueChange={(v) => setSortOrder(v as "name" | "grade")}>
                            <SelectTrigger className="h-9 w-28 bg-white rounded-xl text-xs shadow-sm">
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
                <div className="rounded-2xl border bg-white overflow-hidden shadow-sm overflow-x-auto">
                    <TableVirtuoso
                        style={{ height: 500 }}
                        data={filteredMembers}
                        components={{
                            Table: VirtuosoTable,
                            TableHead: VirtuosoTableHead,
                            TableRow: VirtuosoTableRow,
                            TableBody: VirtuosoTableBody,
                        }}
                        fixedHeaderContent={() => (
                            <TableRow>
                                <TableHead className="pl-4 font-bold text-slate-600 w-[200px] bg-slate-50/50">名前</TableHead>
                                <TableHead className="text-center font-bold text-slate-600 w-[80px] bg-slate-50/50">回答</TableHead>
                                <TableHead className="text-center font-bold text-slate-600 w-[120px] bg-slate-50/50">更新日時</TableHead>
                                <TableHead className="font-bold text-slate-600 min-w-[150px] bg-slate-50/50">備考</TableHead>
                            </TableRow>
                        )}
                        itemContent={(index, m) => {
                            const att = attendanceMap.get(m.id);
                            return (
                                <PublicAttendanceRow
                                    member={m}
                                    attendance={att}
                                    isRead={readMemberIds.has(m.id)} // ★既読情報を判定して渡す
                                    fMonth={fMonth}
                                    fDay={fDay}
                                    gradeConfig={gradeConfig}
                                    teamCategory={teamCategory}
                                    responseDeadline={responseDeadline}
                                />
                            );
                        }}
                    />
                    {filteredMembers.length === 0 && (
                        <div className="text-center py-8 text-slate-400 text-sm">
                            該当するメンバーはいません
                        </div>
                    )}
                </div>
            </TabsContent>

            <TabsContent value="stats">
                <AttendanceStats
                    members={members as unknown as MemberForList[]}
                    attendances={attendances as unknown as Attendance[]}
                    readMemberIds={readMemberIds} // ★グラフやドリルダウン用にも渡す
                    fMonth={fMonth}
                    fDay={fDay}
                    gradeConfig={gradeConfig}
                    teamCategory={teamCategory}
                />
            </TabsContent>
        </Tabs>
    );
}