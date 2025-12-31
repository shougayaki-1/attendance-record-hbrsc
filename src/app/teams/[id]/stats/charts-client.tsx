"use client";

import { useState, useMemo } from "react";
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
    LineChart, Line, PieChart, Pie, Cell
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import { getGradeLabel } from "@/lib/grade-logic";
import { Filter, User } from "lucide-react";

type Props = {
    category: "school" | "general";
    events: any[];
    members: any[];
};

const COLORS = ['#2255CC', '#00C49F', '#FFBB28', '#FF8042', '#8884d8']; // Primary color updated

export function ChartsClient({ category, events, members }: Props) {
    const [filterGrade, setFilterGrade] = useState<string>("all");
    const [filterMemberId, setFilterMemberId] = useState<string>("all");

    // --- ロジックは既存のものを維持 ---
    const memberGrades = useMemo(() => {
        if (category !== 'school') return [];
        const grades = new Set(members.map(m => getGradeLabel(m.graduation_year)));
        return Array.from(grades).filter(Boolean);
    }, [members, category]);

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

    const { eventTrendData, attendanceData, eventTypeData } = useMemo(() => {
        // ... (既存の集計ロジックをそのままコピー) ...
        const trend = events.map(e => {
            if (targetMemberIds.length === 0) return { date: format(new Date(e.start_at), "M/d"), rate: 0, name: e.title };
            const presentCount = e.attendances.filter((a: any) => targetMemberIds.includes(a.member_id) && a.status === 'present').length;
            const rate = Math.round((presentCount / targetMemberIds.length) * 100);
            return { date: format(new Date(e.start_at), "M/d"), rate: rate, name: e.title };
        });

        const memberStats: Record<string, number> = {};
        targetMemberIds.forEach(id => memberStats[id] = 0);
        events.forEach(e => {
            e.attendances.forEach((a: any) => {
                if (targetMemberIds.includes(a.member_id) && a.status === 'present') {
                    memberStats[a.member_id] = (memberStats[a.member_id] || 0) + 1;
                }
            });
        });
        const ranking = Object.entries(memberStats).map(([id, count]) => {
            const m = members.find(mem => mem.id === id);
            return { name: m ? m.name : "不明", count: count };
        }).sort((a, b) => b.count - a.count).slice(0, 15);

        const typeStats: Record<string, number> = {};
        events.forEach(e => {
            const type = e.event_type || "その他";
            typeStats[type] = (typeStats[type] || 0) + 1;
        });
        const pieData = Object.entries(typeStats).map(([name, value]) => ({ name, value }));

        return { eventTrendData: trend, attendanceData: ranking, eventTypeData: pieData };
    }, [events, members, targetMemberIds, category]);

    return (
        <div className="space-y-6">
            {/* フィルターバー */}
            <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-soft flex flex-col md:flex-row gap-4 items-center justify-between">
                <div className="font-bold text-slate-700 flex items-center gap-2">
                    <Filter className="h-5 w-5 text-primary" />
                    分析フィルター
                </div>
                <div className="flex flex-col sm:flex-row gap-4 w-full md:w-auto">
                    {category === 'school' && (
                        <Select value={filterGrade} onValueChange={val => { setFilterGrade(val); setFilterMemberId("all"); }}>
                            <SelectTrigger className="w-full sm:w-[140px] rounded-xl border-slate-200"><SelectValue placeholder="全学年" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">全学年</SelectItem>
                                {memberGrades.map(g => (<SelectItem key={g} value={g}>{g}</SelectItem>))}
                            </SelectContent>
                        </Select>
                    )}
                    <Select value={filterMemberId} onValueChange={setFilterMemberId}>
                        <SelectTrigger className="w-full sm:w-[180px] rounded-xl border-slate-200"><SelectValue placeholder="全員" /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">全員 (ランキング)</SelectItem>
                            {members
                                .filter(m => filterGrade === "all" || getGradeLabel(m.graduation_year) === filterGrade)
                                .map(m => (<SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>))}
                        </SelectContent>
                    </Select>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* グラフコンポーネント (Cardデザインを適用) */}
                <Card className="col-span-1 lg:col-span-2 shadow-soft border-0 rounded-2xl">
                    <CardHeader>
                        <CardTitle className="text-lg text-slate-800">出席率推移</CardTitle>
                        <CardDescription>直近のイベントごとの出席率 (%)</CardDescription>
                    </CardHeader>
                    <CardContent className="h-[300px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={eventTrendData}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eee" />
                                <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#888' }} />
                                <YAxis unit="%" domain={[0, 100]} tick={{ fontSize: 12, fill: '#888' }} />
                                <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }} />
                                <Line type="monotone" dataKey="rate" stroke="#2255CC" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                            </LineChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>

                {filterMemberId === "all" && (
                    <Card className="shadow-soft border-0 rounded-2xl">
                        <CardHeader>
                            <CardTitle className="text-lg text-slate-800">出席数ランキング</CardTitle>
                        </CardHeader>
                        <CardContent className="h-[300px]">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={attendanceData} layout="vertical" margin={{ left: 20 }}>
                                    <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#eee" />
                                    <XAxis type="number" hide />
                                    <YAxis dataKey="name" type="category" width={80} tick={{ fontSize: 11 }} />
                                    <Tooltip cursor={{ fill: '#f8f9fa' }} contentStyle={{ borderRadius: '12px' }} />
                                    <Bar dataKey="count" fill="#2255CC" radius={[0, 4, 4, 0]} barSize={20} />
                                </BarChart>
                            </ResponsiveContainer>
                        </CardContent>
                    </Card>
                )}

                <Card className="shadow-soft border-0 rounded-2xl">
                    <CardHeader>
                        <CardTitle className="text-lg text-slate-800">活動内容の内訳</CardTitle>
                    </CardHeader>
                    <CardContent className="h-[300px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie data={eventTypeData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                                    {eventTypeData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip contentStyle={{ borderRadius: '12px' }} />
                                <Legend layout="vertical" verticalAlign="middle" align="right" />
                            </PieChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}