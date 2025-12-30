import { createClient } from "@/utils/supabase/server";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { AddMemberDialog } from "./add-member-dialog";
import { CreateEventDialog } from "./create-event-dialog";
import { getGradeLabel } from "@/lib/grade-logic";
import { format } from "date-fns";
import { ja } from "date-fns/locale";

// Next.js 15: params は Promise なので await が必要です
export default async function TeamDashboardPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    const supabase = await createClient();

    // 1. チーム情報の取得
    const { data: team, error } = await supabase
        .from("teams")
        .select("*")
        .eq("id", id)
        .single();

    if (error || !team) {
        console.error("Fetch Team Error:", error);
        notFound(); // 404ページを表示
    }

    // 2. 所属メンバーの取得
    const { data: members } = await supabase
        .from("members")
        .select("*")
        .eq("team_id", id)
        .order("created_at", { ascending: true });

    // 3. 直近のイベント取得 (今日以降の日付でソート)
    const { data: events } = await supabase
        .from("events")
        .select("*")
        .eq("team_id", id)
        .gte("start_at", new Date().toISOString()) // 過去のイベントは表示しない
        .order("start_at", { ascending: true });

    return (
        <div className="min-h-screen bg-gray-50 p-6">
            <div className="max-w-5xl mx-auto space-y-8">

                {/* ヘッダーエリア */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                        <div className="flex items-center gap-3">
                            <h1 className="text-3xl font-bold text-gray-900">{team.name}</h1>
                            <Badge variant={team.category === "school" ? "default" : "secondary"}>
                                {team.category === "school" ? "学校・学年制" : "一般チーム"}
                            </Badge>
                        </div>
                        <p className="text-sm text-gray-500 mt-1">Team ID: {team.id}</p>
                    </div>

                    <div className="flex gap-2">
                        <Button asChild variant="outline">
                            <Link href="/">ダッシュボードに戻る</Link>
                        </Button>
                        {/* イベント作成ダイアログ */}
                        <CreateEventDialog teamId={team.id} category={team.category} />
                    </div>
                </div>

                {/* コンテンツエリア */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

                    {/* 左カラム: メンバーリスト */}
                    <Card className="md:col-span-1 h-fit">
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-lg font-semibold">メンバー</CardTitle>
                            {/* メンバー追加ダイアログ */}
                            <AddMemberDialog teamId={team.id} category={team.category} />
                        </CardHeader>
                        <CardContent>
                            {members && members.length > 0 ? (
                                <ul className="space-y-3">
                                    {members.map((member) => (
                                        <li key={member.id} className="p-3 bg-white border rounded shadow-sm flex justify-between items-center">
                                            <div>
                                                <div className="font-medium">{member.name}</div>
                                                <div className="text-xs text-gray-500">
                                                    {/* ロジックを使って「小5」などを表示 */}
                                                    {team.category === 'school'
                                                        ? getGradeLabel(member.graduation_year)
                                                        : "一般"}
                                                    ・ {member.birth_month}月生まれ
                                                </div>
                                            </div>

                                            {/* 連携ステータス表示 */}
                                            <div className="text-right">
                                                {member.family_id ? (
                                                    <Badge variant="secondary" className="text-xs bg-green-100 text-green-700 hover:bg-green-100 border-none">
                                                        連携済
                                                    </Badge>
                                                ) : (
                                                    <div className="flex flex-col items-end">
                                                        <span className="text-[10px] text-gray-400">CODE</span>
                                                        <code className="text-lg font-bold text-blue-600 tracking-widest leading-none">
                                                            {member.claim_code}
                                                        </code>
                                                    </div>
                                                )}
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <div className="text-center py-6 text-gray-400 text-sm">
                                    まだメンバーがいません。<br />
                                    右上の「メンバー追加」から登録しましょう。
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* 右カラム: イベントリスト */}
                    <Card className="md:col-span-2">
                        <CardHeader>
                            <CardTitle className="text-lg font-semibold">直近の予定</CardTitle>
                        </CardHeader>
                        <CardContent>
                            {events && events.length > 0 ? (
                                <div className="space-y-4">
                                    {events.map((event) => (
                                        <div key={event.id} className="flex flex-col sm:flex-row gap-4 p-4 border rounded-lg bg-white shadow-sm">
                                            {/* 日付ブロック */}
                                            <div className="flex-shrink-0 text-center bg-blue-50 p-3 rounded-md min-w-[80px]">
                                                <div className="text-sm font-bold text-blue-600">
                                                    {format(new Date(event.start_at), "M/d", { locale: ja })}
                                                </div>
                                                <div className="text-xs text-blue-400">
                                                    {format(new Date(event.start_at), "E", { locale: ja })}
                                                </div>
                                                <div className="mt-1 text-lg font-bold text-gray-800">
                                                    {format(new Date(event.start_at), "HH:mm")}
                                                </div>
                                            </div>

                                            {/* 内容ブロック */}
                                            <div className="flex-grow">
                                                <h3 className="font-bold text-lg mb-1">{event.title}</h3>
                                                <div className="text-sm text-gray-600 flex flex-col gap-1">
                                                    {event.location && <span>📍 {event.location}</span>}
                                                    {event.description && <span className="whitespace-pre-wrap">📝 {event.description}</span>}
                                                </div>
                                                {/* 対象学年バッジ (指定がある場合のみ表示) */}
                                                {event.target_grad_years && event.target_grad_years.length > 0 && (
                                                    <div className="mt-2 flex gap-1 flex-wrap">
                                                        <span className="text-xs text-gray-400 mr-1 mt-1">対象:</span>
                                                        {/* DBの年度を学年ラベルに戻して表示 */}
                                                        {event.target_grad_years.map((year: number) => (
                                                            <Badge key={year} variant="outline" className="text-xs">
                                                                {getGradeLabel(year)}
                                                            </Badge>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="flex items-center justify-center h-48 bg-slate-50 rounded border border-dashed border-slate-300 text-gray-400">
                                    予定はまだありません
                                </div>
                            )}
                        </CardContent>
                    </Card>

                </div>
            </div>
        </div>
    );
}