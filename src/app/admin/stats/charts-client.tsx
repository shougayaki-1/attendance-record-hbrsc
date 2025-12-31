"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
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
    teams: { id: string; name: string }[];
    currentTeamId: string;
    category: "school" | "general";
    events: any[];
    members: any[];
};

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8'];

export function ChartsClient({ teams, currentTeamId, category, events, members }: Props) {
    const router = useRouter();

    // フィルター状態
    const [filterGrade, setFilterGrade] = useState<string>("all");
    const [filterMemberId, setFilterMemberId] = useState<string>("all");

    const handleTeamChange = (val: string) => {
        // チーム変更時はリロードしてデータを再取得
        router.push(`/admin/stats?teamId=${val}`);
    };

    // --- 1. メンバーの絞り込み ---
    // 学年ごとのグループ分けなどを計算
    const memberGrades = useMemo(() => {
        if (category !== 'school') return [];
        // 存在する学年リストを作成
        const grades = new Set(members.map(m => getGradeLabel(m.graduation_year)));
        return Array.from(grades).filter(Boolean); // "OB/OG"なども含む
    }, [members, category]);

    // フィルタリングされた「対象メンバーID」のリスト
    const targetMemberIds = useMemo(() => {
        let targets = members;

        // 学年フィルター
        if (filterGrade !== "all") {
            targets = targets.filter(m => getGradeLabel(m.graduation_year) === filterGrade);
        }

        // 個人フィルター (学年フィルターより優先、またはAND条件)
        if (filterMemberId !== "all") {
            targets = targets.filter(m => m.id === filterMemberId);
        }

        return targets.map(m => m.id);
    }, [members, filterGrade, filterMemberId]);


    // --- 2. データ集計 (フィルタリング結果に基づく) ---

    const { eventTrendData, attendanceData, eventTypeData } = useMemo(() => {
        // A. イベント推移 (折れ線)
        const trend = events.map(e => {
            // このイベントにおける、ターゲットメンバーの出欠状況
            // ターゲットメンバーが0人の場合は計算不能なので0%
            if (targetMemberIds.length === 0) {
                return { date: format(new Date(e.start_at), "M/d"), rate: 0, name: e.title };
            }

            // 出席者数 (ターゲットメンバーの中で)
            const presentCount = e.attendances.filter((a: any) =>
                targetMemberIds.includes(a.member_id) && a.status === 'present'
            ).length;

            // 個人フィルター時は「出席=100%, 欠席=0%」のような表示になる
            // 集団フィルター時は「その集団の出席率」になる
            const rate = Math.round((presentCount / targetMemberIds.length) * 100);

            return {
                date: format(new Date(e.start_at), "M/d"),
                rate: rate,
                name: e.title
            };
        });

        // B. メンバー別ランキング (棒グラフ)
        // ターゲットメンバー内でのランキングを作成
        const memberStats: Record<string, number> = {};
        // 初期化
        targetMemberIds.forEach(id => memberStats[id] = 0);

        events.forEach(e => {
            e.attendances.forEach((a: any) => {
                if (targetMemberIds.includes(a.member_id) && a.status === 'present') {
                    memberStats[a.member_id] = (memberStats[a.member_id] || 0) + 1;
                }
            });
        });

        const ranking = Object.entries(memberStats)
            .map(([id, count]) => {
                const m = members.find(mem => mem.id === id);
                return {
                    name: m ? m.name : "不明",
                    count: count,
                    grade: m && category === 'school' ? getGradeLabel(m.graduation_year) : ''
                };
            })
            .sort((a, b) => b.count - a.count)
            .slice(0, 15); // Top 15まで表示

        // C. イベント種別割合 (円グラフ) - これはフィルタに関係なく全体傾向を表示(またはフィルタするか？)
        // ここでは「その人たちが参加したイベント」ではなく「チームのイベント構成」として全体を表示します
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

            {/* コントロールバー */}
            <div className="bg-white p-4 rounded-lg border shadow-sm flex flex-col md:flex-row gap-4 items-end md:items-center justify-between">

                {/* 左側: チーム選択 */}
                <div className="space-y-1 w-full md:w-auto">
                    <label className="text-xs font-bold text-gray-500 block">チーム</label>
                    <Select value={currentTeamId} onValueChange={handleTeamChange}>
                        <SelectTrigger className="w-full md:w-[200px]"><SelectValue /></SelectTrigger>
                        <SelectContent>
                            {teams.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>

                {/* 右側: 分析フィルター */}
                <div className="flex flex-col sm:flex-row gap-4 w-full md:w-auto">
                    {/* 学年フィルター (Schoolのみ) */}
                    {category === 'school' && (
                        <div className="space-y-1 flex-1 sm:flex-none">
                            <label className="text-xs font-bold text-gray-500 flex items-center gap-1">
                                <Filter className="h-3 w-3" /> 学年
                            </label>
                            <Select value={filterGrade} onValueChange={val => { setFilterGrade(val); setFilterMemberId("all"); }}>
                                <SelectTrigger className="w-full sm:w-[140px]"><SelectValue placeholder="全員" /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">全学年</SelectItem>
                                    {memberGrades.map(g => (
                                        <SelectItem key={g} value={g}>{g}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    )}

                    {/* 個人フィルター */}
                    <div className="space-y-1 flex-1 sm:flex-none">
                        <label className="text-xs font-bold text-gray-500 flex items-center gap-1">
                            <User className="h-3 w-3" /> メンバー
                        </label>
                        <Select value={filterMemberId} onValueChange={setFilterMemberId}>
                            <SelectTrigger className="w-full sm:w-[180px]"><SelectValue placeholder="全員" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">全員 (ランキング表示)</SelectItem>
                                {/* 学年フィルターが効いていれば、その学年のメンバーだけ表示 */}
                                {members
                                    .filter(m => filterGrade === "all" || getGradeLabel(m.graduation_year) === filterGrade)
                                    .map(m => (
                                        <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                                    ))}
                            </SelectContent>
                        </Select>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

                {/* 1. 出席率推移 (折れ線) */}
                <Card className="col-span-1 lg:col-span-2">
                    <CardHeader>
                        <CardTitle>
                            {filterMemberId !== "all"
                                ? `${members.find(m => m.id === filterMemberId)?.name} の参加推移`
                                : `${filterGrade !== "all" ? filterGrade : "全体"}の出席率推移`}
                        </CardTitle>
                        <CardDescription>
                            {filterMemberId !== "all" ? "参加 = 100% / 不参加 = 0%" : "直近のイベントごとの出席率 (%)"}
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="h-[300px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={eventTrendData} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                                <YAxis unit="%" domain={[0, 100]} />
                                <Tooltip
                                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                                    labelStyle={{ color: '#666' }}
                                />
                                <Legend />
                                <Line
                                    type="monotone"
                                    dataKey="rate"
                                    name={filterMemberId !== "all" ? "参加状況" : "出席率"}
                                    stroke="#2563eb"
                                    strokeWidth={3}
                                    dot={{ r: 4 }}
                                    activeDot={{ r: 6 }}
                                />
                            </LineChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>

                {/* 2. メンバー別ランキング (棒グラフ) */}
                {/* 個人選択時は表示しても意味がない(1本だけになる)ので、全員or学年選択時のみ表示 */}
                {filterMemberId === "all" && (
                    <Card>
                        <CardHeader>
                            <CardTitle>出席数ランキング</CardTitle>
                            <CardDescription>
                                {filterGrade !== "all" ? `${filterGrade}内のランキング` : "チーム全体のランキング (Top 15)"}
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="h-[400px]">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={attendanceData} layout="vertical" margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                                    <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} />
                                    <XAxis type="number" hide />
                                    <YAxis dataKey="name" type="category" width={80} tick={{ fontSize: 11 }} />
                                    <Tooltip cursor={{ fill: 'transparent' }} />
                                    <Bar dataKey="count" name="出席回数" fill="#3b82f6" radius={[0, 4, 4, 0]} barSize={20} />
                                </BarChart>
                            </ResponsiveContainer>
                        </CardContent>
                    </Card>
                )}

                {/* 3. イベント種別割合 (円グラフ) */}
                <Card>
                    <CardHeader>
                        <CardTitle>活動内容の内訳</CardTitle>
                        <CardDescription>過去6ヶ月のイベント比率</CardDescription>
                    </CardHeader>
                    <CardContent className="h-[300px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={eventTypeData}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={60}
                                    outerRadius={80}
                                    paddingAngle={5}
                                    dataKey="value"
                                >
                                    {eventTypeData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip />
                                <Legend layout="vertical" verticalAlign="middle" align="right" />
                            </PieChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>

            </div>
        </div>
    );
}