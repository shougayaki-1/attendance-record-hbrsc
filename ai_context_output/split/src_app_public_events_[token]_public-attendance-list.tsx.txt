import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ATTENDANCE_STATUS } from "@/lib/constants";
import { cn } from "@/lib/utils";

type Attendance = {
    status: string;
    note: string | null;
    member: {
        name: string;
        avatar_url: string | null;
    };
};

export function PublicAttendanceList({ attendances }: { attendances: Attendance[] }) {
    const getBadge = (status: string) => {
        switch (status) {
            case ATTENDANCE_STATUS.PRESENT:
                return <Badge className="bg-green-100 text-green-700 border-green-200">出席</Badge>;
            case ATTENDANCE_STATUS.LATE:
                return <Badge variant="secondary" className="bg-yellow-100 text-yellow-800 border-yellow-200">遅刻</Badge>;
            case ATTENDANCE_STATUS.EARLY_LEAVE:
                return <Badge variant="secondary" className="bg-orange-100 text-orange-800 border-orange-200">早退</Badge>;
            case ATTENDANCE_STATUS.ABSENT:
                return <Badge variant="destructive">欠席</Badge>;
            default:
                return <Badge variant="outline" className="text-slate-400">未回答</Badge>;
        }
    };

    return (
        <div className="bg-white rounded-xl border shadow-sm overflow-hidden">
            <div className="divide-y">
                {attendances.map((a, i) => (
                    <div key={i} className="p-3 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <Avatar className="h-8 w-8">
                                <AvatarImage src={a.member.avatar_url || ""} />
                                <AvatarFallback className="bg-slate-100 text-xs">{a.member.name[0]}</AvatarFallback>
                            </Avatar>
                            <span className="text-sm font-bold text-slate-700">{a.member.name}</span>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                            {getBadge(a.status)}
                            {a.note && <span className="text-[10px] text-slate-500 max-w-[150px] truncate">{a.note}</span>}
                        </div>
                    </div>
                ))}
                {attendances.length === 0 && (
                    <div className="p-4 text-center text-sm text-slate-400">回答はまだありません</div>
                )}
            </div>
        </div>
    );
}