"use client";

import { useState } from "react";
import { updateAttendance } from "@/actions/family-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CheckCircle2, HelpCircle, MoreVertical, XCircle, MessageSquare } from "lucide-react";
import { getGradeLabel } from "@/lib/grade-logic";
import { CoachCheckButton } from "./coach-check-button";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Role, hasRole } from "@/lib/permissions"; // ★追加

type Member = {
    id: string;
    name: string;
    graduation_year: number | null;
    teams: { category: string };
    avatar_url?: string | null;
};

type Attendance = {
    id: string;
    member_id: string;
    status: string;
    is_verified: boolean;
    note?: string;
};

type Props = {
    eventId: string;
    members: Member[];
    attendances: Attendance[];
    userRole: Role; // ★変更: isManager -> userRole
};

export function AttendanceList({ eventId, members, attendances, userRole }: Props) {
    const [filterStatus, setFilterStatus] = useState("all");
    const [sortOrder, setSortOrder] = useState<"name" | "grade" | "status">("grade");

    // ★権限チェック
    const canVerify = hasRole(userRole, 'coach');   // Coach以上: チェック可能
    const canEdit = hasRole(userRole, 'manager');   // Manager以上: 代理入力可能

    // ステータス取得ヘルパー
    const getStatus = (memberId: string) =>
        attendances.find(a => a.member_id === memberId)?.status || "undecided";

    // フィルタリングとソート処理
    const processedMembers = members
        .filter(member => {
            if (filterStatus === "all") return true;
            const status = getStatus(member.id);
            if (filterStatus === "answered") return status !== "undecided";
            return status === filterStatus;
        })
        .sort((a, b) => {
            if (sortOrder === "name") return a.name.localeCompare(b.name);
            if (sortOrder === "grade") {
                return (b.graduation_year || 0) - (a.graduation_year || 0);
            }
            if (sortOrder === "status") {
                const statusA = getStatus(a.id);
                const statusB = getStatus(b.id);
                return statusA.localeCompare(statusB);
            }
            return 0;
        });

    const getStatusBadge = (status: string) => {
        switch (status) {
            case "present": return <Badge className="bg-green-100 text-green-700 hover:bg-green-100 border-green-200">出席</Badge>;
            case "absent": return <Badge variant="destructive" className="bg-red-100 text-red-700 hover:bg-red-100 border-red-200">欠席</Badge>;
            case "late": return <Badge className="bg-yellow-100 text-yellow-700 hover:bg-yellow-100 border-yellow-200">遅刻</Badge>;
            case "early_leave": return <Badge className="bg-orange-100 text-orange-700 hover:bg-orange-100 border-orange-200">早退</Badge>;
            default: return <Badge variant="outline" className="text-gray-400">未</Badge>;
        }
    };

    const handleProxyUpdate = async (memberId: string, status: string) => {
        if (!confirm("出欠ステータスを変更しますか？")) return;
        await updateAttendance(eventId, memberId, status);
    };

    const presentCount = attendances.filter(a => a.status === 'present').length;

    return (
        <div className="space-y-4">
            {/* ツールバー (ソート・フィルター) */}
            <div className="flex flex-col sm:flex-row justify-between items-end sm:items-center gap-4 bg-slate-50 p-3 rounded-lg">
                <div>
                    <h3 className="text-lg font-bold">出欠リスト</h3>
                    <div className="text-xs text-gray-500 font-mono">
                        出席: <span className="text-lg font-bold text-gray-900">{presentCount}</span> / {members.length}
                    </div>
                </div>

                <div className="flex gap-2 w-full sm:w-auto">
                    {/* フィルター */}
                    <Select value={filterStatus} onValueChange={setFilterStatus}>
                        <SelectTrigger className="h-8 text-xs w-[110px] bg-white">
                            <SelectValue placeholder="絞り込み" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">全員</SelectItem>
                            <SelectItem value="present">出席のみ</SelectItem>
                            <SelectItem value="absent">欠席のみ</SelectItem>
                            <SelectItem value="undecided">未回答のみ</SelectItem>
                        </SelectContent>
                    </Select>

                    {/* ソート */}
                    <Select value={sortOrder} onValueChange={(v: any) => setSortOrder(v)}>
                        <SelectTrigger className="h-8 text-xs w-[110px] bg-white">
                            <SelectValue placeholder="並び替え" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="grade">学年順</SelectItem>
                            <SelectItem value="name">名前順</SelectItem>
                            <SelectItem value="status">回答順</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
            </div>

            <div className="rounded-lg border bg-white overflow-hidden shadow-sm">
                <Table>
                    <TableHeader className="bg-slate-50">
                        <TableRow>
                            <TableHead className="w-[180px] pl-4">名前 / 学年</TableHead>
                            <TableHead className="text-center w-[80px]">回答</TableHead>
                            <TableHead className="w-[150px]">備考</TableHead>
                            {/* ★修正: Coach以上なら確認列を表示 */}
                            {canVerify && <TableHead className="text-center w-[80px] p-0">確認</TableHead>}
                            {canEdit && <TableHead className="w-[50px]"></TableHead>}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {processedMembers.map((member) => {
                            const attendance = attendances.find(a => a.member_id === member.id);

                            return (
                                <TableRow key={member.id} className="h-16">
                                    <TableCell className="pl-4">
                                        <div className="flex items-center gap-3">
                                            <Avatar className="h-9 w-9">
                                                <AvatarImage src={member.avatar_url || ""} />
                                                <AvatarFallback className="bg-slate-100">{member.name[0]}</AvatarFallback>
                                            </Avatar>
                                            <div className="flex flex-col justify-center">
                                                <span className="font-bold text-base text-gray-800">{member.name}</span>
                                                <span className="text-xs text-gray-400">
                                                    {member.teams.category === 'school'
                                                        ? getGradeLabel(member.graduation_year)
                                                        : '一般'}
                                                </span>
                                            </div>
                                        </div>
                                    </TableCell>

                                    <TableCell className="text-center p-0">
                                        {getStatusBadge(attendance?.status || "undecided")}
                                    </TableCell>

                                    <TableCell className="text-xs text-gray-600">
                                        {attendance?.note && (
                                            <div className="flex items-start gap-1 bg-yellow-50 px-2 py-1 rounded text-yellow-800 border border-yellow-100 max-w-[150px]">
                                                <MessageSquare className="h-3 w-3 mt-0.5 flex-shrink-0" />
                                                <span className="truncate">{attendance.note}</span>
                                            </div>
                                        )}
                                    </TableCell>

                                    {/* ★修正: Coach以上なら確認ボタン表示 */}
                                    {canVerify && (
                                        <TableCell className="text-center p-0">
                                            <div className="flex justify-center items-center h-full">
                                                <CoachCheckButton
                                                    attendanceId={attendance?.id || ""}
                                                    initialVerified={attendance?.is_verified || false}
                                                    disabled={!attendance}
                                                />
                                            </div>
                                        </TableCell>
                                    )}

                                    {/* ★修正: Manager以上なら代理入力メニュー表示 */}
                                    {canEdit && (
                                        <TableCell className="pr-2 text-right">
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="icon" className="h-10 w-10 text-gray-400">
                                                        <MoreVertical className="h-5 w-5" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end">
                                                    <DropdownMenuItem onClick={() => handleProxyUpdate(member.id, "present")}>
                                                        <CheckCircle2 className="mr-2 h-4 w-4 text-green-600" /> 出席
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem onClick={() => handleProxyUpdate(member.id, "absent")}>
                                                        <XCircle className="mr-2 h-4 w-4 text-red-600" /> 欠席
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem onClick={() => handleProxyUpdate(member.id, "undecided")}>
                                                        <HelpCircle className="mr-2 h-4 w-4 text-gray-400" /> 未定に戻す
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </TableCell>
                                    )}
                                </TableRow>
                            );
                        })}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}