"use client";

import { useState } from "react";
import { updateAttendance } from "@/actions/family-actions";
import { sendAttendanceReminder } from "@/actions/event-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CheckCircle2, HelpCircle, MoreVertical, XCircle, MessageSquare, BellRing, Loader2 } from "lucide-react";
import { getGradeLabel } from "@/lib/grade-logic";
import { CoachCheckButton } from "./coach-check-button";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Role, hasRole } from "@/lib/permissions";
import { toast } from "sonner";

type Member = { id: string; name: string; graduation_year: number | null; teams: { category: string }; avatar_url?: string | null; };
type Attendance = { id: string; member_id: string; status: string; is_verified: boolean; note?: string; };

// ★修正: Propsに fMonth, fDay を追加
type Props = {
    eventId: string;
    members: Member[];
    attendances: Attendance[];
    userRole: Role;
    fMonth: number;
    fDay: number;
};

export function AttendanceList({ eventId, members, attendances, userRole, fMonth, fDay }: Props) {
    const [filterStatus, setFilterStatus] = useState("all");
    const [sortOrder, setSortOrder] = useState<"name" | "grade">("grade");
    const [isReminding, setIsReminding] = useState(false);

    const canVerify = hasRole(userRole, 'coach');
    const canEdit = hasRole(userRole, 'manager');

    const handleReminder = async () => {
        setIsReminding(true);
        const res = await sendAttendanceReminder(eventId);
        setIsReminding(false);
        if (res.error) toast.error(res.error);
        else toast.success("未回答者にリマインドを送りました");
    };

    const processedMembers = members
        .filter(m => filterStatus === "all" || (attendances.find(a => a.member_id === m.id)?.status || "undecided") === filterStatus)
        .sort((a, b) => sortOrder === "name" ? a.name.localeCompare(b.name) : (a.graduation_year || 9999) - (b.graduation_year || 9999));

    return (
        <div className="space-y-4 text-left">
            <div className="flex flex-col sm:flex-row justify-between items-center gap-4 bg-slate-50 p-3 rounded-2xl border">
                <div className="flex items-center gap-4">
                    <div>
                        <h3 className="font-bold text-slate-800">出欠リスト</h3>
                        <div className="text-xs text-slate-500 font-mono">出席: {attendances.filter(a => a.status === 'present').length} / {members.length}</div>
                    </div>
                    {hasRole(userRole, 'manager') && (
                        <Button variant="outline" size="sm" disabled={isReminding} onClick={handleReminder} className="rounded-xl border-orange-200 text-orange-600 h-9 font-bold">
                            {isReminding ? <Loader2 className="animate-spin" size={14} /> : <BellRing size={14} />} リマインド
                        </Button>
                    )}
                </div>
                <div className="flex gap-2">
                    <Select value={filterStatus} onValueChange={setFilterStatus}>
                        <SelectTrigger className="h-9 w-28 bg-white rounded-xl text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent><SelectItem value="all">全員</SelectItem><SelectItem value="present">出席</SelectItem><SelectItem value="absent">欠席</SelectItem><SelectItem value="undecided">未回答</SelectItem></SelectContent>
                    </Select>
                    <Select value={sortOrder} onValueChange={(v: any) => setSortOrder(v)}>
                        <SelectTrigger className="h-9 w-28 bg-white rounded-xl text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent><SelectItem value="grade">学年順</SelectItem><SelectItem value="name">名前順</SelectItem></SelectContent>
                    </Select>
                </div>
            </div>

            <div className="rounded-2xl border bg-white overflow-hidden shadow-sm">
                <Table>
                    <TableHeader className="bg-slate-50/50">
                        <TableRow><TableHead className="pl-4">名前</TableHead><TableHead className="text-center">回答</TableHead><TableHead className="hidden md:table-cell">備考</TableHead>{canVerify && <TableHead className="text-center">確認</TableHead>}{canEdit && <TableHead className="w-10"></TableHead>}</TableRow>
                    </TableHeader>
                    <TableBody>
                        {processedMembers.map((m) => {
                            const att = attendances.find(a => a.member_id === m.id);
                            return (
                                <TableRow key={m.id} className="h-16">
                                    <TableCell className="pl-4">
                                        <div className="flex items-center gap-3">
                                            <Avatar className="h-9 w-9 border"><AvatarImage src={m.avatar_url || ""} /><AvatarFallback>{m.name[0]}</AvatarFallback></Avatar>
                                            <div className="flex flex-col">
                                                <span className="font-bold text-sm text-slate-700">{m.name}</span>
                                                <span className="text-[10px] text-slate-400 font-bold">
                                                    {/* ★修正: チームの年度設定を渡して正しい学年を計算 */}
                                                    {m.teams.category === 'school' ? getGradeLabel(m.graduation_year, undefined, fMonth, fDay) : "一般"}
                                                </span>
                                            </div>
                                        </div>
                                    </TableCell>
                                    <TableCell className="text-center">
                                        {att?.status === 'present' ? <Badge className="bg-green-100 text-green-700 border-green-200">出席</Badge> : att?.status === 'absent' ? <Badge variant="destructive">欠席</Badge> : <Badge variant="outline" className="text-slate-400">未回答</Badge>}
                                    </TableCell>
                                    <TableCell className="text-xs text-slate-500 hidden md:table-cell">{att?.note && <div className="bg-yellow-50 p-2 rounded-lg border border-yellow-100 truncate max-w-[150px]"><MessageSquare size={12} className="inline mr-1" />{att.note}</div>}</TableCell>
                                    {canVerify && <TableCell className="text-center"><CoachCheckButton attendanceId={att?.id || ""} initialVerified={att?.is_verified || false} disabled={!att} /></TableCell>}
                                    {canEdit && <TableCell className="pr-2"><DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon"><MoreVertical size={16} /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onClick={() => updateAttendance(eventId, m.id, "present")}>出席に更新</DropdownMenuItem><DropdownMenuItem onClick={() => updateAttendance(eventId, m.id, "absent")}>欠席に更新</DropdownMenuItem></DropdownMenuContent></DropdownMenu></TableCell>}
                                </TableRow>
                            );
                        })}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}