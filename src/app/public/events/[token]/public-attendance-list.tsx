"use client";

import { useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ATTENDANCE_STATUS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { ListFilter } from "lucide-react";

type AttendanceItem = {
    status: string;
    note: string | null;
    member: {
        name: string;
        avatar_url: string | null;
    };
};

export function PublicAttendanceList({ attendances }: { attendances: AttendanceItem[] }) {
    const [filterStatus, setFilterStatus] = useState("all");
    const [sortOrder, setSortOrder] = useState<"name" | "status">("name");

    const getBadge = (status: string) => {
        switch (status) {
            case ATTENDANCE_STATUS.PRESENT:
                return <Badge className="bg-green-100 text-green-700 border-green-200 hover:bg-green-100">出席</Badge>;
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
            // ステータス順 (出席 -> 遅刻 -> 早退 -> 欠席 -> 未回答)
            const statusOrder = {
                [ATTENDANCE_STATUS.PRESENT]: 1,
                [ATTENDANCE_STATUS.LATE]: 2,
                [ATTENDANCE_STATUS.EARLY_LEAVE]: 3,
                [ATTENDANCE_STATUS.ABSENT]: 4,
                [ATTENDANCE_STATUS.UNDECIDED]: 5,
            };
            // @ts-ignore
            return (statusOrder[a.status] || 99) - (statusOrder[b.status] || 99);
        });

    return (
        <div className="space-y-4">
            {/* フィルター・ソートバー */}
            <div className="flex gap-2">
                <Select value={filterStatus} onValueChange={setFilterStatus}>
                    <SelectTrigger className="h-9 w-full bg-white rounded-xl text-xs shadow-sm border-slate-200">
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

                <Select value={sortOrder} onValueChange={(v: "name" | "status") => setSortOrder(v)}>
                    <SelectTrigger className="h-9 w-32 bg-white rounded-xl text-xs shadow-sm border-slate-200 shrink-0">
                        <SelectValue placeholder="並び替え" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="name">名前順</SelectItem>
                        <SelectItem value="status">回答順</SelectItem>
                    </SelectContent>
                </Select>
            </div>

            {/* リスト表示 */}
            <div className="bg-white rounded-xl border shadow-sm overflow-hidden">
                <div className="divide-y divide-slate-100">
                    {filteredAttendances.length > 0 ? (
                        filteredAttendances.map((a, i) => (
                            <div key={i} className="p-3 flex items-center justify-between hover:bg-slate-50 transition-colors">
                                <div className="flex items-center gap-3 min-w-0">
                                    <Avatar className="h-8 w-8 border border-slate-100">
                                        <AvatarImage src={a.member.avatar_url || ""} />
                                        <AvatarFallback className="bg-slate-100 text-slate-500 text-xs font-bold">
                                            {a.member.name[0]}
                                        </AvatarFallback>
                                    </Avatar>
                                    <span className="text-sm font-bold text-slate-700 truncate">
                                        {a.member.name}
                                    </span>
                                </div>
                                <div className="flex flex-col items-end gap-1 shrink-0 ml-2">
                                    {getBadge(a.status)}
                                    {a.note && (
                                        <span className="text-[10px] text-slate-500 max-w-[120px] truncate bg-slate-50 px-1.5 py-0.5 rounded">
                                            {a.note}
                                        </span>
                                    )}
                                </div>
                            </div>
                        ))
                    ) : (
                        <div className="p-8 text-center text-sm text-slate-400">
                            該当するメンバーはいません
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}