"use client";

import React from "react";
import { UnifiedMember } from "@/types/app";
import { OptimizedAvatar } from "@/components/optimized-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TableHead, TableRow, TableCell } from "@/components/ui/table";
import { CheckCircle2, Edit2, Copy, Shield, Crown, Link as LinkIcon, Undo2 } from "lucide-react";
import { GradeConfig, getCurrentFiscalYear } from "@/lib/grade-logic";
import { projectCurrentRosterDisplay } from "@/lib/attendance-next/current-roster-display";
import { TEAM_CATEGORY, MEMBER_STATUS } from "@/lib/constants";
import { MemberDetailModal } from "@/components/member-detail-modal";
import { Database } from "@/types/supabase";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { MemberClaimSheetButton } from "@/components/member-claim-sheet-button";
import { TableVirtuoso } from "react-virtuoso";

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
    onQuickRestore?: (member: UnifiedMember) => void;
};

export function MemberList({
    members,
    groups,
    teamName,
    teamCategory,
    gradeConfig,
    fMonth,
    fDay,
    onEditMember,
    onQuickRestore
}: Props) {
    const showGrade = teamCategory === TEAM_CATEGORY.SCHOOL;
    const fiscalYear = getCurrentFiscalYear(fMonth, fDay);
    const today = new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Tokyo",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
    const currentDay = ["year","month","day"].map(type=>today.find(part=>part.type===type)?.value).join("-");
    const projected = React.useMemo(() => projectCurrentRosterDisplay(members, groups.map(g => ({id:g.id,name:g.name})),
        {teamId:members[0]?.team_id??"",onDate:currentDay,gradeEnabled:showGrade,fiscalYear,gradeConfig}),
        [members,groups,showGrade,fiscalYear,gradeConfig,currentDay]);

    const copyCode = (code: string) => {
        navigator.clipboard.writeText(code);
        toast.success("連携コードをコピーしました");
    };

    const copyInviteLink = (token: string) => {
        const url = `${window.location.origin}/invite/member/${token}`;
        navigator.clipboard.writeText(url);
        toast.success("招待リンクをコピーしました");
    };

    // Virtuoso用のコンポーネント定義（displayNameエラー回避のため外に出す）
    const VirtuosoTable = (props: React.TableHTMLAttributes<HTMLTableElement>) => (
        <table {...props} className="w-full caption-bottom text-sm" style={{ minWidth: "1000px", borderCollapse: "collapse" }} />
    );
    VirtuosoTable.displayName = 'VirtuosoTable';

    const VirtuosoTableRow = (props: React.HTMLAttributes<HTMLTableRowElement>) => (
        <tr {...props} className="group hover:bg-slate-50/50 border-b transition-colors" />
    );
    VirtuosoTableRow.displayName = 'VirtuosoTableRow';

    const VirtuosoTableHead = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>((props, ref) => (
        <thead {...props} ref={ref} className="bg-slate-50 [&_tr]:border-b sticky top-0 z-10" />
    ));
    VirtuosoTableHead.displayName = 'VirtuosoTableHead';

    const VirtuosoTableBody = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>((props, ref) => (
        <tbody {...props} ref={ref} className="[&_tr:last-child]:border-0" />
    ));
    VirtuosoTableBody.displayName = 'VirtuosoTableBody';

    return (
        <div className="bg-white h-full w-full">
            <TableVirtuoso
                style={{ height: '100%' }}
                data={members}
                components={{
                    Table: VirtuosoTable,
                    TableHead: VirtuosoTableHead,
                    TableRow: VirtuosoTableRow,
                    TableBody: VirtuosoTableBody,
                }}
                fixedHeaderContent={() => (
                    <TableRow>
                        <TableHead className="pl-6 w-[250px] bg-slate-50">名前</TableHead>
                        <TableHead className="w-[100px] bg-slate-50">権限</TableHead>
                        <TableHead className="w-[120px] bg-slate-50">生年月日</TableHead>
                        <TableHead className="w-[80px] bg-slate-50">学年</TableHead>
                        <TableHead className="w-[200px] bg-slate-50">グループ</TableHead>
                        <TableHead className="w-[150px] bg-slate-50">連携状態</TableHead>
                        <TableHead className="w-[120px] bg-slate-50 text-right pr-6">操作</TableHead>
                    </TableRow>
                )}
                itemContent={(index, m) => (
                    <>
                        <TableCell className="pl-6 py-3">
                            <div className="flex items-center gap-3">
                                <MemberDetailModal teamId={m.team_id} targetId={m.id} type="member">
                                    <div className="cursor-pointer hover:opacity-80 transition-opacity flex-shrink-0">
                                        {/* ★修正: m.name?.[0] の安全なアクセス */}
                                        <OptimizedAvatar
                                            src={m.avatar_url}
                                            fallback={m.name?.[0] ?? "?"}
                                            className="h-9 w-9 border border-slate-100"
                                        />
                                    </div>
                                </MemberDetailModal>
                                <MemberDetailModal teamId={m.team_id} targetId={m.id} type="member">
                                    <span className="font-bold text-sm text-slate-700 cursor-pointer hover:underline decoration-slate-300 underline-offset-2">
                                        {projected.get(m.id)?.name ?? m.name}
                                    </span>
                                </MemberDetailModal>
                            </div>
                        </TableCell>

                        <TableCell>
                            {m.role && m.role !== 'general' ? (
                                <Badge variant="outline" className={cn(
                                    "font-normal border text-xs gap-1 pl-1 pr-2 whitespace-nowrap",
                                    m.role === 'owner' ? "bg-amber-50 text-amber-700 border-amber-200" : "bg-blue-50 text-blue-700 border-blue-200"
                                )}>
                                    {m.role === 'owner' ? <Crown size={12} /> : <Shield size={12} />}
                                    {m.role.toUpperCase()}
                                </Badge>
                            ) : (
                                <span className="text-xs text-slate-400">General</span>
                            )}
                        </TableCell>

                        <TableCell className="text-xs text-slate-600 font-mono whitespace-nowrap">{m.birthday || "未設定"}</TableCell>
                        <TableCell><span className="text-xs font-bold text-slate-600 whitespace-nowrap">{showGrade ? projected.get(m.id)?.gradeLabel ?? "未設定" : "-"}</span></TableCell>

                        <TableCell>
                            <div className="flex flex-wrap gap-1">
                                {(projected.get(m.id)?.groups ?? []).map((name,index) => (
                                    <span key={index} className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-600 border border-slate-200 whitespace-nowrap">
                                        {name}
                                    </span>
                                ))}
                                {!!projected.get(m.id)?.unnamedGroups && (
                                    <span className="text-xs text-muted-foreground">名称未取得 {projected.get(m.id)?.unnamedGroups}件</span>
                                )}
                                {!m.group_ids?.length && <span className="text-[10px] text-slate-300">-</span>}
                            </div>
                        </TableCell>

                        <TableCell>
                            {m.family_id || m.is_owner ? (
                                <div className="flex items-center gap-1 text-green-600 text-xs font-bold whitespace-nowrap">
                                    <CheckCircle2 size={14} />
                                    <span>連携済</span>
                                </div>
                            ) : (
                                <div className="flex items-center gap-1 whitespace-nowrap">
                                    {m.claim_code && (
                                        <div className="flex items-center bg-slate-50 border border-slate-200 rounded px-2 py-1 gap-2" title="連携コード">
                                            <span className="font-mono text-xs text-slate-600">{m.claim_code}</span>
                                            <button onClick={() => copyCode(m.claim_code!)} className="text-slate-400 hover:text-primary">
                                                <Copy size={12} />
                                            </button>
                                        </div>
                                    )}
                                    {m.invite_token && (
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-7 w-7 text-blue-500 hover:text-blue-700 hover:bg-blue-50"
                                            onClick={() => copyInviteLink(m.invite_token!)}
                                            title="招待リンクをコピー"
                                        >
                                            <LinkIcon size={14} />
                                        </Button>
                                    )}
                                </div>
                            )}
                        </TableCell>

                        <TableCell className="pr-6">
                            <div className="flex items-center gap-1 justify-end">
                                {m.status === MEMBER_STATUS.ARCHIVED && onQuickRestore && (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="h-8 px-2 text-xs font-bold text-amber-600 border-amber-200 hover:bg-amber-50"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onQuickRestore(m);
                                        }}
                                    >
                                        <Undo2 className="h-3 w-3 mr-1" /> 復元
                                    </Button>
                                )}

                                {!m.family_id && !m.is_owner && m.claim_code && m.pin && (
                                    <MemberClaimSheetButton
                                        teamName={teamName}
                                        memberName={m.name}
                                        claimCode={m.claim_code}
                                        pin={m.pin}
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
                    </>
                )}
            />
            {members.length === 0 && (
                <div className="text-center py-10 text-slate-400">メンバーが見つかりません</div>
            )}
        </div>
    );
}