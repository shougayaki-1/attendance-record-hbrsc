"use client";

import { MemberWithGroups } from "./types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Edit2 } from "lucide-react";
import { GradeConfig, getGradeLabel } from "@/lib/grade-logic";
import { TEAM_CATEGORY } from "@/lib/constants";

type Props = {
    members: MemberWithGroups[];
    teamCategory: string;
    gradeConfig: GradeConfig[];
    fMonth: number;
    fDay: number;
    onEditMember: (member: MemberWithGroups) => void;
};

export function MemberList({
    members,
    teamCategory,
    gradeConfig,
    fMonth,
    fDay,
    onEditMember
}: Props) {
    if (members.length === 0) {
        return <div className="text-center py-10 text-slate-400">メンバーが見つかりません</div>;
    }

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {members.map((m) => (
                <div
                    key={m.id}
                    className="bg-white p-4 rounded-2xl border shadow-sm flex items-center gap-4 hover:border-primary/20 transition-all cursor-pointer group"
                    onClick={() => onEditMember(m)}
                >
                    <Avatar className="h-12 w-12 border shadow-sm">
                        <AvatarImage src={m.avatar_url || ""} />
                        <AvatarFallback className="bg-primary/5 text-primary font-bold">
                            {m.name[0]}
                        </AvatarFallback>
                    </Avatar>

                    <div className="flex-1 min-w-0">
                        <div className="font-bold text-slate-800 truncate">{m.name}</div>
                        <div className="text-[10px] text-slate-400 font-bold flex items-center gap-2">
                            <Badge variant="secondary" className="bg-slate-100">
                                {teamCategory === TEAM_CATEGORY.SCHOOL
                                    ? getGradeLabel(m.graduation_year, gradeConfig, fMonth, fDay)
                                    : "一般"
                                }
                            </Badge>
                            {m.family_id ? (
                                <span className="text-green-500 flex items-center gap-1">
                                    <CheckCircle2 size={10} />連携済
                                </span>
                            ) : (
                                <span className="font-mono bg-primary/5 text-primary px-1 rounded">
                                    {m.claim_code}
                                </span>
                            )}
                        </div>
                    </div>

                    <Edit2 size={14} className="text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
            ))}
        </div>
    );
}