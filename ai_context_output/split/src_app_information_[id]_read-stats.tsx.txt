"use client";

import { useState } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { CheckCircle2, XCircle, Users, MailOpen } from "lucide-react";
import { MemberDetailModal } from "@/components/member-detail-modal";

type UserProfile = {
    id: string;
    name: string | null;
    avatar_url: string | null;
    email: string | null;
    readAt?: string | null; // マッピング用に追加
};

type ReadRecord = {
    user_id: string;
    read_at: string | null;
};

type Props = {
    targetUsers: UserProfile[];
    readRecords: ReadRecord[];
    teamId: string;
};

const COLORS = {
    read: "#16a34a",   // green-600
    unread: "#cbd5e1", // slate-300
};

// コンポーネントを外に出して定義
function UserList({ users, isRead, teamId }: { users: UserProfile[], isRead: boolean, teamId: string }) {
    return (
        <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2">
            {users.length > 0 ? (
                users.map((u) => (
                    <div key={u.id} className="flex items-center justify-between p-3 bg-white rounded-xl border border-slate-100 shadow-sm">
                        <div className="flex items-center gap-3">
                            <MemberDetailModal teamId={teamId} targetId={u.id} type="user">
                                <div className="cursor-pointer hover:opacity-80">
                                    <Avatar className="h-8 w-8 border border-slate-100">
                                        <AvatarImage src={u.avatar_url || ""} />
                                        <AvatarFallback className="bg-slate-100 text-slate-500 text-xs font-bold">
                                            {u.name?.[0] || "?"}
                                        </AvatarFallback>
                                    </Avatar>
                                </div>
                            </MemberDetailModal>
                            <div>
                                <MemberDetailModal teamId={teamId} targetId={u.id} type="user">
                                    <div className="font-bold text-sm text-slate-700 cursor-pointer hover:underline decoration-slate-300 underline-offset-2">{u.name || "名称未設定"}</div>
                                </MemberDetailModal>
                            </div>
                        </div>
                        {isRead ? (
                            <div className="text-right">
                                <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 gap-1 mb-0.5">
                                    <CheckCircle2 className="h-3 w-3" /> 既読
                                </Badge>
                                <div className="text-[10px] text-slate-400 font-mono">
                                    {u.readAt ? format(new Date(u.readAt), "M/d HH:mm") : ""}
                                </div>
                            </div>
                        ) : (
                            <Badge variant="outline" className="bg-slate-100 text-slate-500 border-slate-200 gap-1">
                                <XCircle className="h-3 w-3" /> 未読
                            </Badge>
                        )}
                    </div>
                ))
            ) : (
                <div className="text-center py-8 text-slate-400 text-sm">該当するユーザーはいません</div>
            )}
        </div>
    );
}

export function ReadStats({ targetUsers, readRecords, teamId }: Props) {
    const [activeTab, setActiveTab] = useState("chart");

    // 集計ロジック
    const { readUsers, unreadUsers, stats } = (() => {
        const readSet = new Set(readRecords.map(r => r.user_id));
        const readMap = new Map(readRecords.map(r => [r.user_id, r.read_at]));

        const read = targetUsers
            .filter(u => readSet.has(u.id))
            .map(u => ({ ...u, readAt: readMap.get(u.id) }));

        const unread = targetUsers.filter(u => !readSet.has(u.id));

        return {
            readUsers: read,
            unreadUsers: unread,
            stats: [
                { name: "既読", value: read.length, color: COLORS.read },
                { name: "未読", value: unread.length, color: COLORS.unread },
            ]
        };
    })();

    const readRate = targetUsers.length > 0
        ? Math.round((readUsers.length / targetUsers.length) * 100)
        : 0;

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* 既読率サマリー */}
                <Card className="border-0 shadow-soft sm:col-span-1 bg-white">
                    <CardHeader className="pb-0 pt-4 px-4">
                        <CardTitle className="text-sm font-bold text-slate-500 flex items-center gap-2">
                            <MailOpen className="h-4 w-4" /> 既読率
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="h-[180px] relative">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={stats}
                                    innerRadius={40}
                                    outerRadius={60}
                                    paddingAngle={5}
                                    dataKey="value"
                                    stroke="none"
                                >
                                    {stats.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={entry.color} />
                                    ))}
                                </Pie>
                                <Tooltip
                                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                                    itemStyle={{ fontSize: '12px', fontWeight: 'bold' }}
                                />
                            </PieChart>
                        </ResponsiveContainer>
                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                            <span className="text-3xl font-extrabold text-slate-800">{readRate}%</span>
                            <span className="text-[10px] text-slate-400 font-bold">{readUsers.length} / {targetUsers.length}</span>
                        </div>
                    </CardContent>
                </Card>

                {/* 詳細リスト */}
                <Card className="border-0 shadow-soft sm:col-span-2 bg-slate-50/50">
                    <CardHeader className="pb-2 pt-4 px-4 border-b border-slate-100 bg-white rounded-t-xl">
                        <div className="flex items-center justify-between">
                            <CardTitle className="text-sm font-bold text-slate-700 flex items-center gap-2">
                                <Users className="h-4 w-4" /> 閲覧状況
                            </CardTitle>
                            <Tabs value={activeTab} onValueChange={setActiveTab}>
                                <TabsList className="h-8 bg-slate-100">
                                    <TabsTrigger value="chart" className="h-6 text-xs px-3">すべて</TabsTrigger>
                                    <TabsTrigger value="read" className="h-6 text-xs px-3">既読 ({readUsers.length})</TabsTrigger>
                                    <TabsTrigger value="unread" className="h-6 text-xs px-3 text-red-500 data-[state=active]:text-red-600">未読 ({unreadUsers.length})</TabsTrigger>
                                </TabsList>
                            </Tabs>
                        </div>
                    </CardHeader>
                    <CardContent className="p-4">
                        <Tabs value={activeTab} onValueChange={setActiveTab}>
                            <TabsContent value="chart" className="mt-0">
                                <div className="space-y-4">
                                    {unreadUsers.length > 0 && (
                                        <div>
                                            <h4 className="text-xs font-bold text-red-500 mb-2 px-1">未読のメンバー</h4>
                                            <UserList users={unreadUsers} isRead={false} teamId={teamId} />
                                        </div>
                                    )}
                                    {readUsers.length > 0 && (
                                        <div>
                                            <h4 className="text-xs font-bold text-green-600 mb-2 px-1 mt-4">既読のメンバー</h4>
                                            <UserList users={readUsers} isRead={true} teamId={teamId} />
                                        </div>
                                    )}
                                </div>
                            </TabsContent>
                            <TabsContent value="read" className="mt-0">
                                <UserList users={readUsers} isRead={true} teamId={teamId} />
                            </TabsContent>
                            <TabsContent value="unread" className="mt-0">
                                <UserList users={unreadUsers} isRead={false} teamId={teamId} />
                            </TabsContent>
                        </Tabs>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}