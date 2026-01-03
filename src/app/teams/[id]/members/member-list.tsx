"use client";

import { UnifiedMember } from "@/types/app";
// import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"; // 削除
import { OptimizedAvatar } from "@/components/optimized-avatar"; // 追加
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CheckCircle2, Edit2, Copy, Shield, Crown } from "lucide-react";
import { GradeConfig, getGradeLabel } from "@/lib/grade-logic";
import { TEAM_CATEGORY } from "@/lib/constants";
import { MemberDetailModal } from "@/components/member-detail-modal";
import { Database } from "@/types/supabase";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { MemberClaimSheetButton } from "@/components/member-claim-sheet-button";

type Group = Database['public']['Tables']['groups']['Row'];

type Props = {
    members: UnifiedMember[];
    groups: Group[];
    teamName: string;
    teamCategory: string;
    gradeConfig: GradeConfig[];
    fMonth: number;
    fDay: number;
    onEditMember: (member: UnifiedMember) => void;
};

export function MemberList({
    members,
    groups,
    teamName,
    teamCategory,
    gradeConfig,
    fMonth,
    fDay,
    onEditMember
}: Props) {
    if (members.length === 0) {
        return <div className="text-center py-10 text-slate-400">メンバーが見つかりません</div>;
    }

    const groupMap = new Map(groups.map(g => [g.id, g.name]));

    const copyCode = (code: string) => {
        navigator.clipboard.writeText(code);
        toast.success("連携コードをコピーしました");
    };

    return (
        <div className="bg-white min-w-[800px]">
            <Table>
                <TableHeader className="bg-slate-50 sticky top-0 z-10 shadow-sm">
                    <TableRow>
                        <TableHead className="pl-6 w-[200px]">名前</TableHead>
                        <TableHead className="w-[100px]">権限</TableHead>
                        <TableHead className="w-[120px]">生年月日</TableHead>
                        <TableHead className="w-[80px]">学年</TableHead>
                        <TableHead className="w-[200px]">グループ</TableHead>
                        <TableHead className="w-[120px]">連携状態</TableHead>
                        <TableHead className="w-[100px]"></TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {members.map((m) => (
                        <TableRow key={m.id} className="group hover:bg-slate-50/50">
                            <TableCell className="pl-6 py-3">
                                <div className="flex items-center gap-3">
                                    <MemberDetailModal teamId={m.team_id} targetId={m.id} type="member">
                                        <div className="cursor-pointer hover:opacity-80 transition-opacity">
                                            {/* ★OptimizedAvatar に置換 */}
                                            <OptimizedAvatar
                                                src={m.avatar_url}
                                                fallback={m.name[0]}
                                                className="h-9 w-9 border border-slate-100"
                                            />
                                        </div>
                                    </MemberDetailModal>
                                    <MemberDetailModal teamId={m.team_id} targetId={m.id} type="member">
                                        <span className="font-bold text-sm text-slate-700 cursor-pointer hover:underline decoration-slate-300 underline-offset-2">
                                            {m.name}
                                        </span>
                                    </MemberDetailModal>
                                </div>
                            </TableCell>

                            <TableCell>
                                {m.role && m.role !== 'general' ? (
                                    <Badge variant="outline" className={cn(
                                        "font-normal border text-xs gap-1 pl-1 pr-2",
                                        m.role === 'owner' ? "bg-amber-50 text-amber-700 border-amber-200" : "bg-blue-50 text-blue-700 border-blue-200"
                                    )}>
                                        {m.role === 'owner' ? <Crown size={12} /> : <Shield size={12} />}
                                        {m.role.toUpperCase()}
                                    </Badge>
                                ) : (
                                    <span className="text-xs text-slate-400">General</span>
                                )}
                            </TableCell>

                            <TableCell className="text-xs text-slate-600 font-mono">
                                {m.birthday || "-"}
                            </TableCell>

                            <TableCell>
                                {teamCategory === TEAM_CATEGORY.SCHOOL ? (
                                    <span className="text-xs font-bold text-slate-600">
                                        {m.role && m.role !== 'general'
                                            ? "スタッフ"
                                            : getGradeLabel(m.graduation_year, gradeConfig, fMonth, fDay)
                                        }
                                    </span>
                                ) : <span className="text-xs text-slate-300">-</span>}
                            </TableCell>

                            <TableCell>
                                <div className="flex flex-wrap gap-1">
                                    {m.group_ids && m.group_ids.length > 0 ? (
                                        m.group_ids.map(gid => (
                                            <span key={gid} className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
                                                {groupMap.get(gid)}
                                            </span>
                                        ))
                                    ) : (
                                        <span className="text-[10px] text-slate-300">-</span>
                                    )}
                                </div>
                            </TableCell>

                            <TableCell>
                                {m.family_id || m.is_owner ? (
                                    <div className="flex items-center gap-1 text-green-600 text-xs font-bold">
                                        <CheckCircle2 size={14} />
                                        <span>連携済</span>
                                    </div>
                                ) : (
                                    <div className="flex items-center gap-2">
                                        <span className="font-mono text-xs bg-slate-100 text-slate-600 px-2 py-1 rounded border border-slate-200">
                                            {m.claim_code}
                                        </span>
                                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => copyCode(m.claim_code!)}>
                                            <Copy size={12} className="text-slate-400" />
                                        </Button>
                                    </div>
                                )}
                            </TableCell>

                            <TableCell>
                                <div className="flex items-center gap-1">
                                    {!m.family_id && !m.is_owner && m.claim_code && (
                                        <MemberClaimSheetButton
                                            teamName={teamName}
                                            memberName={m.name}
                                            claimCode={m.claim_code}
                                            birthMonth={m.birth_month}
                                        />
                                    )}

                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-8 w-8 text-slate-300 hover:text-primary hover:bg-slate-100"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onEditMember(m);
                                        }}
                                    >
                                        <Edit2 size={14} />
                                    </Button>
                                </div>
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
    );
}