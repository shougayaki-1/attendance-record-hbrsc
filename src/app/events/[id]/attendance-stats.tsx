"use client";

import { useMemo } from "react";
import { MemberForList } from "./attendance-list";
import { Attendance } from "@/types/app";
import { ATTENDANCE_STATUS, TEAM_CATEGORY } from "@/lib/constants";
import { getGradeLabel, GradeConfig } from "@/lib/grade-logic";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { Badge } from "@/components/ui/badge";

type Props = {
    members: MemberForList[];
    attendances: Attendance[];
    fMonth: number;
    fDay: number;
    gradeConfig: GradeConfig[];
    teamCategory: string;
};

const COLORS = {
    present: "#16a34a", // green-600
    absent: "#ef4444",  // red-500
    late: "#eab308",    // yellow-500
    early_leave: "#f97316", // orange-500
    undecided: "#cbd5e1" // slate-300
};

type StatusKey = keyof typeof COLORS;

export function AttendanceStats({ members, attendances, fMonth, fDay, gradeConfig, teamCategory }: Props) {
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

        // 学年ごと、グループごとの集計用
        const gradeStats: Record<string, typeof counts & { total: number }> = {};
        const groupStats: Record<string, typeof counts & { total: number }> = {};

        // マッピング作成
        const attendanceMap = new Map(attendances.map(a => [a.member_id, a.status]));

        members.forEach(member => {
            const status = (attendanceMap.get(member.id) || ATTENDANCE_STATUS.UNDECIDED) as StatusKey;
            counts[status]++;

            // 学年集計 (学校カテゴリのみ)
            if (teamCategory === TEAM_CATEGORY.SCHOOL) {
                const grade = getGradeLabel(member.graduation_year, gradeConfig, fMonth, fDay) || "その他";
                if (!gradeStats[grade]) gradeStats[grade] = { present: 0, absent: 0, late: 0, early_leave: 0, undecided: 0, total: 0 };
                gradeStats[grade][status]++;
                gradeStats[grade].total++;
            }

            // グループ集計
            if (member.groups && member.groups.length > 0) {
                member.groups.forEach(g => {
                    if (!groupStats[g.name]) groupStats[g.name] = { present: 0, absent: 0, late: 0, early_leave: 0, undecided: 0, total: 0 };
                    groupStats[g.name][status]++;
                    groupStats[g.name].total++;
                });
            }
        });

        // チャート用データ
        const pieData = [
            { name: "出席", value: counts.present, color: COLORS.present },
            { name: "遅刻", value: counts.late, color: COLORS.late },
            { name: "早退", value: counts.early_leave, color: COLORS.early_leave },
            { name: "欠席", value: counts.absent, color: COLORS.absent },
            { name: "未回答", value: counts.undecided, color: COLORS.undecided },
        ].filter(d => d.value > 0);

        return { total, counts, gradeStats, groupStats, pieData };
    }, [members, attendances, fMonth, fDay, gradeConfig, teamCategory]);

    const renderProgressBar = (data: typeof stats.counts & { total: number }) => {
        const presentRate = data.total > 0 ? ((data.present + data.late + data.early_leave) / data.total) * 100 : 0;
        return (
            <div className="flex items-center gap-2 text-xs">
                <Progress value={presentRate} className="h-2 w-full" indicatorClassName="bg-green-600" />
                <span className="font-bold w-12 text-right">{data.present + data.late + data.early_leave}/{data.total}</span>
            </div>
        );
    };

    const StatRow = ({ label, data }: { label: string, data: typeof stats.counts & { total: number } }) => (
        <div className="flex items-center justify-between py-2 border-b last:border-0">
            <div className="w-24 font-bold text-sm text-slate-700 truncate">{label}</div>
            <div className="flex-1 px-4">
                {renderProgressBar(data)}
            </div>
            <div className="flex gap-2 text-[10px] text-slate-500 w-32 justify-end">
                {data.absent > 0 && <span className="text-red-500 font-bold">欠{data.absent}</span>}
                {data.undecided > 0 && <span className="text-slate-400">未{data.undecided}</span>}
            </div>
        </div>
    );

    return (
        <div className="space-y-6 animate-in fade-in zoom-in-95 duration-300">
            {/* 全体サマリー */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <Card className="border-0 shadow-sm bg-green-50">
                    <CardContent className="p-4 text-center">
                        <div className="text-2xl font-extrabold text-green-600">{stats.counts.present}</div>
                        <div className="text-xs font-bold text-green-700/60">出席</div>
                    </CardContent>
                </Card>
                <Card className="border-0 shadow-sm bg-yellow-50">
                    <CardContent className="p-4 text-center">
                        <div className="text-2xl font-extrabold text-yellow-600">{stats.counts.late + stats.counts.early_leave}</div>
                        <div className="text-xs font-bold text-yellow-700/60">遅刻/早退</div>
                    </CardContent>
                </Card>
                <Card className="border-0 shadow-sm bg-red-50">
                    <CardContent className="p-4 text-center">
                        <div className="text-2xl font-extrabold text-red-500">{stats.counts.absent}</div>
                        <div className="text-xs font-bold text-red-700/60">欠席</div>
                    </CardContent>
                </Card>
                <Card className="border-0 shadow-sm bg-slate-50">
                    <CardContent className="p-4 text-center">
                        <div className="text-2xl font-extrabold text-slate-500">{stats.counts.undecided}</div>
                        <div className="text-xs font-bold text-slate-600/60">未回答</div>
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
                                    paddingAngle={5}
                                    dataKey="value"
                                >
                                    {stats.pieData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={entry.color} strokeWidth={0} />
                                    ))}
                                </Pie>
                                <Tooltip
                                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                                    itemStyle={{ fontSize: '12px', fontWeight: 'bold' }}
                                />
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

                {/* 詳細テーブル */}
                <Card className="border-0 shadow-soft md:col-span-2">
                    <CardHeader className="pb-2 border-b"><CardTitle className="text-sm font-bold text-slate-500">内訳詳細</CardTitle></CardHeader>
                    <CardContent className="p-0">
                        <div className="p-4 space-y-6">
                            {teamCategory === TEAM_CATEGORY.SCHOOL && (
                                <div>
                                    <h4 className="text-xs font-bold text-slate-400 mb-2 uppercase tracking-wider">学年別</h4>
                                    <div className="space-y-1">
                                        {Object.entries(stats.gradeStats)
                                            .sort((a, b) => a[0].localeCompare(b[0])) // 学年順ソートは簡易的に文字列比較
                                            .map(([grade, data]) => (
                                                <StatRow key={grade} label={grade} data={data} />
                                            ))}
                                    </div>
                                </div>
                            )}

                            {Object.keys(stats.groupStats).length > 0 && (
                                <div>
                                    <h4 className="text-xs font-bold text-slate-400 mb-2 uppercase tracking-wider">グループ別</h4>
                                    <div className="space-y-1">
                                        {Object.entries(stats.groupStats).map(([group, data]) => (
                                            <StatRow key={group} label={group} data={data} />
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}