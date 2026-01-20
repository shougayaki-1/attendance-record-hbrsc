"use client";

import React, { useState, useOptimistic, startTransition } from "react";
import { updateAttendance } from "@/actions/family-actions";
import { TableHead, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { ATTENDANCE_STATUS, ROLES, TEAM_CATEGORY } from "@/lib/constants";
import { Role, hasRole } from "@/lib/permissions";
import { toast } from "sonner";
import { AttendanceSummary } from "./attendance-summary";
import { AttendanceRow } from "./attendance-row";
import { AttendanceStats } from "./attendance-stats";
import { Attendance, MemberForList } from "@/types/app";
import { Database } from "@/types/supabase";
import { getGradeLabel, GradeConfig } from "@/lib/grade-logic";
import { List, PieChart, Download, Loader2 } from "lucide-react";
import { TableVirtuoso } from "react-virtuoso";
import { format } from "date-fns";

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
    readMemberIds?: Set<string>;
    responseDeadline?: string | null;
    eventTitle?: string;
    eventDate?: string;
};

const STATUS_LABELS: Record<string, string> = {
    [ATTENDANCE_STATUS.PRESENT]: "出席",
    [ATTENDANCE_STATUS.ABSENT]: "欠席",
    [ATTENDANCE_STATUS.LATE]: "遅刻",
    [ATTENDANCE_STATUS.EARLY_LEAVE]: "早退",
    [ATTENDANCE_STATUS.UNDECIDED]: "未回答",
};

export function AttendanceList({ eventId, members, attendances: initialAttendances, userRole, fMonth, fDay, gradeConfig, teamCategory, readMemberIds, responseDeadline, eventTitle, eventDate }: Props) {
    const [filterStatus, setFilterStatus] = useState("all");
    const [sortOrder, setSortOrder] = useState<"name" | "grade">("grade");
    const [activeTab, setActiveTab] = useState("list");
    const [isDownloading, setIsDownloading] = useState(false);

    const [optimisticAttendances, setOptimisticAttendances] = useOptimistic(
        initialAttendances,
        (state, { memberId, newStatus }: { memberId: string; newStatus: AttendanceStatus }) => {
            const exists = state.find(a => a.member_id === memberId);
            if (exists) {
                return state.map(a => a.member_id === memberId ? { ...a, status: newStatus, updated_at: new Date().toISOString() } : a);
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
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if (!Object.values(ATTENDANCE_STATUS).includes(newStatus as any)) return;
        const status = newStatus as AttendanceStatus;

        startTransition(() => {
            setOptimisticAttendances({ memberId, newStatus: status });
        });

        try {
            await updateAttendance(eventId, memberId, status);
            toast.success("更新しました");
        } catch (_error) { // eslint-disable-line @typescript-eslint/no-unused-vars
            toast.error("更新に失敗しました");
        }
    };

    const handleDownloadCsv = async () => {
        setIsDownloading(true);
        try {
            const Papa = (await import("papaparse")).default;

            const csvData = members.map(m => {
                const att = optimisticAttendances.find(a => a.member_id === m.id);
                const statusLabel = STATUS_LABELS[att?.status || ATTENDANCE_STATUS.UNDECIDED];
                const attribute = teamCategory === TEAM_CATEGORY.SCHOOL
                    ? (m.role && m.role !== 'general' ? "スタッフ" : getGradeLabel(m.graduation_year, gradeConfig, fMonth, fDay))
                    : "一般";
                const groupNames = m.groups ? m.groups.map(g => g.name).join(", ") : "";
                const updated = att?.updated_at ? format(new Date(att.updated_at), "yyyy/MM/dd HH:mm") : "";

                return {
                    "名前": m.name,
                    "属性": attribute,
                    "グループ": groupNames,
                    "出欠": statusLabel,
                    "備考": att?.note || "",
                    "更新日時": updated
                };
            });

            const csv = Papa.unparse(csvData);
            const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csv], { type: "text/csv;charset=utf-8;" });
            const link = document.createElement("a");
            link.href = URL.createObjectURL(blob);
            const datePrefix = eventDate ? format(new Date(eventDate), "yyyyMMdd") : "event";
            const safeTitle = (eventTitle || "出欠一覧").replace(/[\\/:*?"<>|]/g, "_");
            link.setAttribute("download", `${datePrefix}_${safeTitle}_出欠一覧.csv`);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            toast.success("ダウンロードしました");
        } catch (e) {
            console.error(e);
            toast.error("CSV生成に失敗しました");
        } finally {
            setIsDownloading(false);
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
            if (sortOrder === "name") return a.name.localeCompare(b.name, "ja");
            const gradeA = a.graduation_year || 9999;
            const gradeB = b.graduation_year || 9999;
            return gradeA - gradeB;
        });

    // displayNameを追加するために外に出す
    const VirtuosoTable = (props: React.TableHTMLAttributes<HTMLTableElement>) => <table {...props} className="w-full caption-bottom text-sm" style={{ minWidth: "800px" }} />;
    VirtuosoTable.displayName = 'VirtuosoTable';

    const VirtuosoTableHead = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>((props, ref) => <thead {...props} ref={ref} className="bg-slate-50/50 [&_tr]:border-b sticky top-0 z-10" />);
    VirtuosoTableHead.displayName = 'VirtuosoTableHead';

    const VirtuosoTableRow = (props: React.HTMLAttributes<HTMLTableRowElement>) => <tr {...props} className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted" />;
    VirtuosoTableRow.displayName = 'VirtuosoTableRow';

    const VirtuosoTableBody = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>((props, ref) => <tbody {...props} ref={ref} className="[&_tr:last-child]:border-0" />);
    VirtuosoTableBody.displayName = 'VirtuosoTableBody';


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
                    <div className="flex flex-wrap gap-2 w-full md:w-auto justify-end">
                        {canEdit && (
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={handleDownloadCsv}
                                disabled={isDownloading}
                                className="h-9 rounded-xl border-slate-200 text-slate-600 font-bold bg-white hover:bg-slate-50"
                            >
                                {isDownloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}
                                CSV
                            </Button>
                        )}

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
                <AttendanceSummary
                    eventId={eventId}
                    totalMembers={members.length}
                    attendances={optimisticAttendances}
                    userRole={userRole}
                />

                {/* ★修正: overflow-x-auto ラッパーを追加し、TableにminWidthを設定 */}
                <div className="rounded-2xl border bg-white overflow-hidden shadow-sm overflow-x-auto">
                    <TableVirtuoso
                        style={{ height: 500 }}
                        data={processedMembers}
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
                                <TableHead className="hidden md:table-cell font-bold text-slate-600 min-w-[150px] bg-slate-50/50">備考</TableHead>
                                {canVerify && <TableHead className="text-center font-bold text-slate-600 w-[80px] bg-slate-50/50">確認</TableHead>}
                                {canEdit && <TableHead className="w-10 bg-slate-50/50"></TableHead>}
                            </TableRow>
                        )}
                        itemContent={(index, m) => {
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
                                    isRead={readMemberIds?.has(m.id) || false}
                                    responseDeadline={responseDeadline}
                                />
                            );
                        }}
                    />
                    {processedMembers.length === 0 && (
                        <div className="text-center py-8 text-slate-400 text-sm">
                            該当するメンバーはいません
                        </div>
                    )}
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
                    readMemberIds={readMemberIds}
                />
            </TabsContent>
        </Tabs>
    );
}