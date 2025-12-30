"use client";

import { updateAttendance } from "@/app/family/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { CheckCircle2, HelpCircle, MoreVertical, XCircle, MessageSquare } from "lucide-react";
import { getGradeLabel } from "@/lib/grade-logic";
import { CoachCheckButton } from "./coach-check-button";

type Member = {
    id: string;
    name: string;
    graduation_year: number | null;
    teams: { category: string };
};

type Attendance = {
    id: string;
    member_id: string;
    status: string;
    is_verified: boolean;
    note?: string; // 備考
};

type Props = {
    eventId: string;
    members: Member[];
    attendances: Attendance[];
    isManager: boolean;
};

export function AttendanceList({ eventId, members, attendances, isManager }: Props) {

    // ステータス表示用バッジ
    const getStatusBadge = (status: string) => {
        switch (status) {
            case "present":
                return <Badge className="bg-green-100 text-green-700 hover:bg-green-100 border-green-200">出席</Badge>;
            case "absent":
                return <Badge variant="destructive" className="bg-red-100 text-red-700 hover:bg-red-100 border-red-200">欠席</Badge>;
            case "late":
                // 過去データ互換用
                return <Badge className="bg-yellow-100 text-yellow-700 hover:bg-yellow-100 border-yellow-200">遅刻</Badge>;
            case "early_leave":
                // 過去データ互換用
                return <Badge className="bg-orange-100 text-orange-700 hover:bg-orange-100 border-orange-200">早退</Badge>;
            default:
                return <Badge variant="outline" className="text-gray-400">未</Badge>;
        }
    };

    // 管理者による代理更新
    const handleProxyUpdate = async (memberId: string, status: string) => {
        if (!confirm("出欠ステータスを変更しますか？")) return;
        // 備考は維持したままステータスだけ変えるのは難しい（ServerActionが上書き仕様のため）
        // なので、代理入力時は備考は空、または別途入力させるなどの対応が必要だが、
        // ここではシンプルにステータス更新のみ行う（備考は消える可能性がある運用）
        await updateAttendance(eventId, memberId, status);
    };

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between px-1">
                <h3 className="text-lg font-bold">出欠リスト</h3>
                <div className="text-xs text-gray-500 font-mono">
                    出席: <span className="text-lg font-bold text-gray-900">{attendances.filter(a => a.status === 'present').length}</span> / {members.length}
                </div>
            </div>

            <div className="rounded-lg border bg-white overflow-hidden shadow-sm">
                <Table>
                    <TableHeader className="bg-slate-50">
                        <TableRow>
                            <TableHead className="w-[140px] pl-4">名前</TableHead>
                            <TableHead className="text-center w-[80px]">回答</TableHead>
                            <TableHead className="w-[150px]">備考</TableHead>
                            {isManager && <TableHead className="text-center w-[80px] p-0">確認</TableHead>}
                            {isManager && <TableHead className="w-[50px]"></TableHead>}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {members.map((member) => {
                            const attendance = attendances.find(a => a.member_id === member.id);
                            const isDisabled = !attendance;

                            return (
                                <TableRow key={member.id} className="h-16">
                                    <TableCell className="pl-4">
                                        <div className="flex flex-col justify-center">
                                            <span className="font-bold text-base text-gray-800">{member.name}</span>
                                            <span className="text-xs text-gray-400">
                                                {member.teams.category === 'school'
                                                    ? getGradeLabel(member.graduation_year)
                                                    : '一般'}
                                            </span>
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

                                    {/* 管理者用: 爆速確認ボタン */}
                                    {isManager && (
                                        <TableCell className="text-center p-0">
                                            <div className="flex justify-center items-center h-full">
                                                <CoachCheckButton
                                                    attendanceId={attendance?.id || ""}
                                                    initialVerified={attendance?.is_verified || false}
                                                    disabled={isDisabled}
                                                />
                                            </div>
                                        </TableCell>
                                    )}

                                    {/* 管理者用: 代理入力メニュー */}
                                    {isManager && (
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