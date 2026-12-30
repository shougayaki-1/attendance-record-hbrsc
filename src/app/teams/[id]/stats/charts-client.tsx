"use client";

import { useState, useMemo, useEffect } from "react";
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
    LineChart, Line, PieChart, Pie, Cell
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatJst } from "@/lib/date-utils";
import { getGradeLabel } from "@/lib/grade-logic";
import { Filter, TrendingUp, Users, PieChart as PieIcon, Loader2 } from "lucide-react";
import { EventForStats, Member } from "@/types/app";

type Props = {
    category: "school" | "general";
    events: EventForStats[];
    members: Member[];
};

const COLORS = ['#2255CC', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];
const FALLBACK_COLOR = '#94a3b8'; // 色が取得できなかった場合のグレー

export function ChartsClient({ category, events, members }: Props) {
    const [isMounted, setIsMounted] = useState(false);
    const [filterGrade, setFilterGrade] = useState<string>("all");
    const [filterMemberId, setFilterMemberId] = useState<string>("all");

    useEffect(() => {
        setIsMounted(true);
    }, []);

    // 学年リストの生成
    const memberGrades = useMemo(() => {
        if (category !== 'school') return [];
        const grades = new Set(members.map(m => getGradeLabel(m.graduation_year)));
        return Array.from(grades).filter(Boolean).sort();
    }, [members, category]);

    // フィルタリングされたターゲットメンバーID
    const targetMemberIds = useMemo(() => {
        let targets = members;
        if (filterGrade !== "all") {
            targets = targets.filter(m => getGradeLabel(m.graduation_year) === filterGrade);
        }
        if (filterMemberId !== "all") {
            targets = targets.filter(m => m.id === filterMemberId);
        }
        return targets.map(m => m.id);
    }, [members, filterGrade, filterMemberId]);

    // 集計ロジック
    const { eventTrendData, attendanceData, eventTypeData } = useMemo(() => {
        // 1. 出席率推移
        const trend = events.map(e => {
            if (targetMemberIds.length === 0) return { date: formatJst(e.start_at, "M/d"), rate: 0 };
            const presentCount = e.attendances.filter((a) => targetMemberIds.includes(a.member_id) && a.status === 'present').length;
            const rate = Math.round((presentCount / targetMemberIds.length) * 100);
            return { date: formatJst(e.start_at, "M/d"), rate, name: e.title };
        });

        // 2. 個人別ランキング
        const memberStats: Record<string, number> = {};
        targetMemberIds.forEach(id => memberStats[id] = 0);
        events.forEach(e => {
            e.attendances.forEach((a) => {
                if (targetMemberIds.includes(a.member_id) && a.status === 'present') {
                    memberStats[a.member_id] = (memberStats[a.member_id] || 0) + 1;
                }
            });
        });
        const ranking = Object.entries(memberStats)
            .map(([id, count]) => ({
                name: members.find(m => m.id === id)?.name || "不明",
                count
            }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 10);

        // 3. イベントタイプ内訳
        const typeStats: Record<string, number> = {};
        events.forEach(e => {
            const type = e.event_type || "その他";
            typeStats[type] = (typeStats[type] || 0) + 1;
        });
        const pieData = Object.entries(typeStats).map(([name, value]) => ({ name, value }));

        return { eventTrendData: trend, attendanceData: ranking, eventTypeData: pieData };
    }, [events, members, targetMemberIds]);

    if (!isMounted) {
        return <div className="flex h-[500px] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-slate-300" /></div>;
    }

    return (
        <div className="space-y-6 pb-24">
            <p className="text-sm text-slate-600">現在の名簿と取得済み回答の参考集計です。開催時の対象者を確定した履歴や実際の参加実績は未接続です。</p>
            <Card className="border-0 shadow-soft rounded-2xl bg-white">
                <CardContent className="p-4 flex flex-col sm:flex-row gap-4 items-center">
                    <div className="flex items-center gap-2 text-slate-700 font-bold min-w-fit w-full sm:w-auto">
                        <Filter className="h-5 w-5 text-primary" />
                        <span>表示条件:</span>
                    </div>
                    {/* flex-wrap でスマホ対応 */}
                    <div className="flex flex-wrap gap-2 w-full">
                        {category === 'school' && (
                            <Select value={filterGrade} onValueChange={val => { setFilterGrade(val); setFilterMemberId("all"); }}>
                                <SelectTrigger className="w-full sm:w-[140px] rounded-xl"><SelectValue placeholder="全学年" /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">全学年</SelectItem>
                                    {memberGrades.map(g => <SelectItem key={g} value={g}>{g}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        )}
                        <Select value={filterMemberId} onValueChange={setFilterMemberId}>
                            <SelectTrigger className="w-full sm:w-[180px] rounded-xl"><SelectValue placeholder="全員" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">全員を表示</SelectItem>
                                {members
                                    .filter(m => filterGrade === "all" || getGradeLabel(m.graduation_year) === filterGrade)
                                    .map(m => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>
                </CardContent>
            </Card>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Card className="lg:col-span-2 border-0 shadow-soft rounded-2xl overflow-hidden">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-lg">
                            <TrendingUp className="h-5 w-5 text-blue-500" /> 出席回答率の推移（参考）
                        </CardTitle>
                        <CardDescription>現在の選択名簿を分母とした出席回答の割合（%）</CardDescription>
                    </CardHeader>
                    <CardContent className="h-[300px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={eventTrendData}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} dy={10} />
                                <YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                                <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }} />
                                <Line type="monotone" dataKey="rate" stroke="#2255CC" strokeWidth={4} dot={{ r: 4, fill: '#2255CC', strokeWidth: 2, stroke: '#fff' }} activeDot={{ r: 6 }} />
                            </LineChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>

                <Card className="border-0 shadow-soft rounded-2xl overflow-hidden">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-lg">
                            <PieIcon className="h-5 w-5 text-green-500" /> 活動内容
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="h-[300px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie data={eventTypeData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={8} dataKey="value">
                                    {eventTypeData.map((_, index) => (
                                        // 修正: 配列アクセスにフォールバックを追加
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length] ?? FALLBACK_COLOR} />
                                    ))}
                                </Pie>
                                <Tooltip />
                                <Legend verticalAlign="bottom" height={36} />
                            </PieChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>

                <Card className="lg:col-span-3 border-0 shadow-soft rounded-2xl overflow-hidden">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-lg">
                            <Users className="h-5 w-5 text-orange-500" /> 出席回答数（上位10人・参考）
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="h-[350px] pb-8">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={attendanceData} layout="vertical" margin={{ left: 20, right: 30 }}>
                                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                                <XAxis type="number" hide />
                                <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 12, fontWeight: 'bold' }} width={80} />
                                <Tooltip cursor={{ fill: '#f8fafc' }} />
                                <Bar dataKey="count" fill="#2255CC" radius={[0, 10, 10, 0]} barSize={20} />
                            </BarChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}