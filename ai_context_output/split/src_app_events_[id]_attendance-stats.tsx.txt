"use client";

import { useMemo, useState } from "react";
import { MemberForList, Attendance } from "@/types/app";
import { ATTENDANCE_STATUS, TEAM_CATEGORY } from "@/lib/constants";
import { getGradeLabel, GradeConfig } from "@/lib/grade-logic";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { OptimizedAvatar } from "@/components/optimized-avatar";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, XCircle } from "lucide-react";

type Props = {
    members: MemberForList[];
    attendances: Attendance[];
    fMonth: number;
    fDay: number;
    gradeConfig: GradeConfig[];
    teamCategory: string;
    readMemberIds?: Set<string>;
};

// CUD推奨配色 (Material Design 準拠)
const COLORS = {
    present: "#1976D2",     // Blue 700 (出席)
    absent: "#D32F2F",      // Red 700 (欠席)
    late: "#FBC02D",        // Amber 700 (遅刻/早退)
    undecided: "#78909C"    // Blue Grey 400 (未回答)
};

type StatusKey = 'present' | 'absent' | 'late' | 'early_leave' | 'undecided';

export function AttendanceStats({ members, attendances, fMonth, fDay, gradeConfig, teamCategory, readMemberIds }: Props) {
    // ドリルダウン用のState
    const [selectedSegment, setSelectedSegment] = useState<{ label: string, members: MemberForList[], statusType?: string } | null>(null);

    const stats = useMemo(() => {
        // ステータスごとの初期化
        const total = members.length;
        const counts = {
            present: 0,
            absent: 0,
            late: 0,
            early_leave: 0,
            undecided: 0
        };

        const attendanceMap = new Map(attendances.map(a => [a.member_id, a.status]));

        // グループ分け用データ
        // 修正: 文字列キーのRecordではなく、ソート順を保持できるMap/Array構造に変更
        const gradeGroupMap = new Map<string, { label: string, members: MemberForList[], orderKey: number }>();
        const groupMap: Record<string, MemberForList[]> = {};

        members.forEach(member => {
            const status = (attendanceMap.get(member.id) || ATTENDANCE_STATUS.UNDECIDED) as StatusKey;
            counts[status]++;

            // 学年ごとのメンバーリスト作成
            if (teamCategory === TEAM_CATEGORY.SCHOOL) {
                const gradeLabel = getGradeLabel(member.graduation_year, gradeConfig, fMonth, fDay) || "その他";
                // 数値ソート用キー: 卒業年度を使用（nullの場合は末尾へ）
                // 卒業年度が小さい＝年上＝高学年
                const orderKey = member.graduation_year || 99999;

                if (!gradeGroupMap.has(gradeLabel)) {
                    gradeGroupMap.set(gradeLabel, { label: gradeLabel, members: [], orderKey });
                }
                // ★修正: undefined チェックを追加
                const group = gradeGroupMap.get(gradeLabel);
                if (group) {
                    group.members.push(member);
                }
            }

            // グループごとのメンバーリスト作成
            if (member.groups && member.groups.length > 0) {
                member.groups.forEach(g => {
                    // ★修正: 配列初期化とプッシュを安全に行う
                    if (!groupMap[g.name]) groupMap[g.name] = [];
                    groupMap[g.name]?.push(member);
                });
            }
        });

        // 修正: 卒業年度順（昇順）にソートした配列を作成
        // これによりサーバー/クライアント間での並び順不一致（Hydration Mismatch）を防ぐ
        const sortedGradeGroups = Array.from(gradeGroupMap.values()).sort((a, b) => a.orderKey - b.orderKey);

        // チャート用データ (遅刻と早退はまとめる)
        const pieData = [
            { name: "出席", value: counts.present, color: COLORS.present, type: 'present' },
            { name: "遅刻/早退", value: counts.late + counts.early_leave, color: COLORS.late, type: 'late' },
            { name: "欠席", value: counts.absent, color: COLORS.absent, type: 'absent' },
            { name: "未回答", value: counts.undecided, color: COLORS.undecided, type: 'undecided' },
        ].filter(d => d.value > 0);

        return { total, counts, sortedGradeGroups, groupMap, pieData, attendanceMap };
    }, [members, attendances, fMonth, fDay, gradeConfig, teamCategory]);

    // プログレスバーの計算ヘルパー
    const calculateStats = (memberList: MemberForList[]) => {
        const localCounts = { present: 0, late: 0, absent: 0, undecided: 0, total: memberList.length };
        memberList.forEach(m => {
            const s = stats.attendanceMap.get(m.id) || ATTENDANCE_STATUS.UNDECIDED;
            if (s === 'present') localCounts.present++;
            else if (s === 'late' || s === 'early_leave') localCounts.late++;
            else if (s === 'absent') localCounts.absent++;
            else localCounts.undecided++;
        });
        return localCounts;
    };

    const renderProgressBar = (data: { present: number, late: number, total: number }) => {
        const presentRate = data.total > 0 ? ((data.present + data.late) / data.total) * 100 : 0;
        return (
            <div className="flex items-center gap-2 text-xs">
                <Progress value={presentRate} className="h-2 w-full bg-slate-200" indicatorClassName="bg-[#1976D2]" />
                <span className="font-bold w-12 text-right">{data.present + data.late}/{data.total}</span>
            </div>
        );
    };

    const StatRow = ({ label, memberList }: { label: string, memberList: MemberForList[] }) => {
        const data = calculateStats(memberList);
        return (
            <div
                className="flex items-center justify-between py-2 border-b last:border-0 cursor-pointer hover:bg-slate-50 transition-colors px-2 rounded-lg"
                onClick={() => setSelectedSegment({ label, members: memberList })}
            >
                <div className="w-24 font-bold text-sm text-slate-700 truncate">{label}</div>
                <div className="flex-1 px-4">
                    {renderProgressBar(data)}
                </div>
                <div className="flex gap-2 text-[10px] text-slate-500 w-32 justify-end">
                    {data.absent > 0 && <span className="text-[#D32F2F] font-bold">欠{data.absent}</span>}
                    {data.undecided > 0 && <span className="text-[#78909C]">未{data.undecided}</span>}
                </div>
            </div>
        );
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const handlePieClick = (data: any) => {
        // 全メンバーの中から、そのステータスの人を抽出
        const type = data.type;
        const targetMembers = members.filter(m => {
            const s = stats.attendanceMap.get(m.id) || ATTENDANCE_STATUS.UNDECIDED;
            if (type === 'present') return s === 'present';
            if (type === 'absent') return s === 'absent';
            if (type === 'late') return s === 'late' || s === 'early_leave';
            return s === 'undecided';
        });
        setSelectedSegment({ label: data.name, members: targetMembers, statusType: type });
    };

    return (
        <div className="space-y-6 animate-in fade-in zoom-in-95 duration-300">
            {/* サマリーカード */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <Card className="border-0 shadow-sm bg-blue-50">
                    <CardContent className="p-4 text-center">
                        <div className="text-2xl font-extrabold text-[#1976D2]">{stats.counts.present}</div>
                        <div className="text-xs font-bold text-blue-700/60">出席</div>
                    </CardContent>
                </Card>
                <Card className="border-0 shadow-sm bg-amber-50">
                    <CardContent className="p-4 text-center">
                        <div className="text-2xl font-extrabold text-[#FBC02D]">{stats.counts.late + stats.counts.early_leave}</div>
                        <div className="text-xs font-bold text-amber-700/60">遅刻/早退</div>
                    </CardContent>
                </Card>
                <Card className="border-0 shadow-sm bg-red-50">
                    <CardContent className="p-4 text-center">
                        <div className="text-2xl font-extrabold text-[#D32F2F]">{stats.counts.absent}</div>
                        <div className="text-xs font-bold text-red-700/60">欠席</div>
                    </CardContent>
                </Card>
                <Card className="border-0 shadow-sm bg-slate-100">
                    <CardContent className="p-4 text-center">
                        <div className="text-2xl font-extrabold text-[#78909C]">{stats.counts.undecided}</div>
                        <div className="text-xs font-bold text-slate-500">未回答</div>
                    </CardContent>
                </Card>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* 円グラフ */}
                <Card className="border-0 shadow-soft md:col-span-1">
                    <CardHeader className="pb-0"><CardTitle className="text-sm font-bold text-slate-500">全体構成</CardTitle></CardHeader>
                    <CardContent className="h-[200px] relative">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={stats.pieData}
                                    innerRadius={50}
                                    outerRadius={70}
                                    paddingAngle={2}
                                    dataKey="value"
                                    onClick={handlePieClick}
                                    cursor="pointer"
                                >
                                    {stats.pieData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={entry.color} strokeWidth={0} />
                                    ))}
                                </Pie>
                                <Tooltip />
                            </PieChart>
                        </ResponsiveContainer>
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                            <div className="text-center">
                                <div className="text-3xl font-extrabold text-slate-800">{stats.total}</div>
                                <div className="text-[10px] text-slate-400 font-bold uppercase">Total</div>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* 詳細リスト */}
                <Card className="border-0 shadow-soft md:col-span-2">
                    <CardHeader className="pb-2 border-b"><CardTitle className="text-sm font-bold text-slate-500">内訳詳細</CardTitle></CardHeader>
                    <CardContent className="p-0">
                        <div className="p-4 space-y-6">
                            {teamCategory === TEAM_CATEGORY.SCHOOL && (
                                <div>
                                    <h4 className="text-xs font-bold text-slate-400 mb-2 uppercase tracking-wider">学年別 (クリックで詳細)</h4>
                                    <div className="space-y-1">
                                        {/* 修正: ソート済みの配列をマップする */}
                                        {stats.sortedGradeGroups.map((group) => (
                                            <StatRow key={group.label} label={group.label} memberList={group.members} />
                                        ))}
                                    </div>
                                </div>
                            )}

                            {Object.keys(stats.groupMap).length > 0 && (
                                <div>
                                    <h4 className="text-xs font-bold text-slate-400 mb-2 uppercase tracking-wider">グループ別 (クリックで詳細)</h4>
                                    <div className="space-y-1">
                                        {Object.entries(stats.groupMap).map(([group, list]) => (
                                            <StatRow key={group} label={group} memberList={list} />
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* ドリルダウンモーダル */}
            <Dialog open={!!selectedSegment} onOpenChange={(o) => !o && setSelectedSegment(null)}>
                <DialogContent className="max-h-[80vh] overflow-hidden flex flex-col">
                    <DialogHeader>
                        <DialogTitle>{selectedSegment?.label} のメンバー ({selectedSegment?.members.length}名)</DialogTitle>
                    </DialogHeader>
                    <div className="flex-1 overflow-y-auto space-y-2 p-1">
                        {selectedSegment?.members.map(m => {
                            const status = stats.attendanceMap.get(m.id) || ATTENDANCE_STATUS.UNDECIDED;
                            const isRead = readMemberIds?.has(m.id);

                            return (
                                <div key={m.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-100">
                                    <div className="flex items-center gap-3">
                                        {/* ★修正: fallback に null/undefined チェックを追加 */}
                                        <OptimizedAvatar src={m.avatar_url} fallback={m.name?.[0] ?? "?"} className="h-8 w-8" />
                                        <span className="font-bold text-sm text-slate-700">{m.name}</span>
                                    </div>
                                    <div>
                                        {status === 'undecided' ? (
                                            isRead ? (
                                                <Badge variant="outline" className="text-green-600 border-green-200 bg-green-50 gap-1">
                                                    <CheckCircle2 className="h-3 w-3" /> 既読
                                                </Badge>
                                            ) : (
                                                <Badge variant="outline" className="text-slate-400 border-slate-200 bg-white gap-1">
                                                    <XCircle className="h-3 w-3" /> 未読
                                                </Badge>
                                            )
                                        ) : (
                                            <Badge className={
                                                status === 'present' ? "bg-[#1976D2]" :
                                                    status === 'absent' ? "bg-[#D32F2F]" :
                                                        "bg-[#FBC02D]"
                                            }>
                                                {status === 'present' ? "出席" : status === 'absent' ? "欠席" : "遅刻/早退"}
                                            </Badge>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}