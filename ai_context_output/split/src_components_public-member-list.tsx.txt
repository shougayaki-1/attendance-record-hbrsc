"use client";
import { OptimizedAvatar } from "@/components/optimized-avatar";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, XCircle, Clock, LogOut, MessageSquare } from "lucide-react";
import { ATTENDANCE_STATUS } from "@/lib/constants";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

type Member = { id: string; name: string; avatar_url: string | null; role: string | null; };
type Attendance = { member_id: string; status: string; note: string | null; updated_at: string | null; };
type Props = { members: Member[]; attendances: Attendance[]; currentMemberId: string; };

export function PublicMemberList({ members, attendances, currentMemberId }: Props) {
    const attendanceMap = new Map(attendances.map(a => [a.member_id, a]));
    const counts = {
        present: attendances.filter(a => a.status === ATTENDANCE_STATUS.PRESENT).length,
        late: attendances.filter(a => a.status === ATTENDANCE_STATUS.LATE || a.status === ATTENDANCE_STATUS.EARLY_LEAVE).length,
        absent: attendances.filter(a => a.status === ATTENDANCE_STATUS.ABSENT).length,
        undecided: members.length - attendances.filter(a => a.status !== ATTENDANCE_STATUS.UNDECIDED).length
    };
    const renderStatus = (status: string) => {
        switch (status) {
            case ATTENDANCE_STATUS.PRESENT: return <Badge className="bg-[#1976D2] hover:bg-[#1565C0] text-[10px] px-2">出席</Badge>;
            case ATTENDANCE_STATUS.LATE: return <Badge className="bg-[#FBC02D] hover:bg-[#F9A825] text-white text-[10px] px-2">遅刻</Badge>;
            case ATTENDANCE_STATUS.EARLY_LEAVE: return <Badge className="bg-[#FBC02D] hover:bg-[#F9A825] text-white text-[10px] px-2">早退</Badge>;
            case ATTENDANCE_STATUS.ABSENT: return <Badge className="bg-[#D32F2F] hover:bg-[#C62828] text-[10px] px-2">欠席</Badge>;
            default: return <Badge variant="outline" className="text-slate-400 border-slate-200 text-[10px] px-2">未回答</Badge>;
        }
    };
    return (
        <div className="space-y-4">
            <div className="flex justify-between items-center bg-slate-50 p-3 rounded-xl border border-slate-100 text-xs">
                <div className="font-bold text-slate-600">参加予定: {counts.present + counts.late}名</div>
                <div className="flex gap-2 text-[10px]">
                    <span className="text-blue-600">出 {counts.present}</span>
                    <span className="text-amber-600">遅 {counts.late}</span>
                    <span className="text-red-600">欠 {counts.absent}</span>
                    <span className="text-slate-400">未 {counts.undecided}</span>
                </div>
            </div>
            <div className="bg-white border rounded-2xl overflow-hidden shadow-sm">
                <div className="max-h-[500px] overflow-y-auto">
                    {members.map((member) => {
                        const att = attendanceMap.get(member.id);
                        const status = att?.status || "undecided";
                        const isMe = member.id === currentMemberId;
                        return (
                            <div key={member.id} className={cn("flex items-start gap-3 p-3 border-b last:border-0", isMe ? "bg-blue-50/50" : "")}>
                                <OptimizedAvatar src={member.avatar_url} fallback={member.name?.[0] || "?"}
 className="h-8 w-8 mt-1 border border-slate-100" />
                                <div className="flex-1 min-w-0">
                                    <div className="flex justify-between items-start mb-1">
                                        <div className="flex flex-col">
                                            <span className={cn("text-sm font-bold truncate", isMe ? "text-blue-700" : "text-slate-700")}>
                                                {member.name} {isMe && <span className="text-[10px] font-normal text-blue-500">(あなた)</span>}
                                            </span>
                                            {att?.updated_at && (<span className="text-[9px] text-slate-400">{format(new Date(att.updated_at), "MM/dd HH:mm")}</span>)}
                                        </div>
                                        <div>{renderStatus(status)}</div>
                                    </div>
                                    {att?.note && (
                                        <div className="bg-yellow-50 p-2 rounded-lg border border-yellow-100 text-[10px] text-yellow-800 flex items-start gap-1.5 mt-1">
                                            <MessageSquare className="h-3 w-3 shrink-0 mt-0.5" /><span className="break-all">{att.note}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}