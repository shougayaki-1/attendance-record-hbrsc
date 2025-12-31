import { createClient } from "@/utils/supabase/server";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { AddMemberDialog } from "../add-member-dialog"; // 相対パスに注意
import { CreateEventDialog } from "../create-event-dialog"; // 相対パスに注意
import { getGradeLabel, DEFAULT_GRADE_CONFIG } from "@/lib/grade-logic";
import { format } from "date-fns";
import { ja } from "date-fns/locale";

export default async function TeamDashboardPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    const supabase = await createClient();

    // 1. チーム情報の取得 (grade_config等が必要なため)
    const { data: team, error } = await supabase
        .from("teams")
        .select("*")
        .eq("id", id)
        .single();

    if (error || !team) {
        notFound();
    }

    // 2. メンバーの取得
    const { data: members } = await supabase
        .from("members")
        .select("*")
        .eq("team_id", id)
        .order("created_at", { ascending: true });

    // 3. 直近のイベント取得
    const { data: events } = await supabase
        .from("events")
        .select("*, attendances(status)")
        .eq("team_id", id)
        .gte("start_at", new Date().toISOString())
        .order("start_at", { ascending: true });

    // チーム固有の学年設定
    const gradeConfig = team.grade_config || DEFAULT_GRADE_CONFIG;

    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

            {/* 左カラム: メンバーリスト */}
            <Card className="md:col-span-1 h-fit shadow-soft border-0">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-lg font-bold text-text-main">メンバー</CardTitle>
                    <AddMemberDialog teamId={team.id} category={team.category} />
                </CardHeader>
                <CardContent>
                    {members && members.length > 0 ? (
                        <ul className="space-y-3">
                            {members.map((member) => (
                                <li key={member.id} className="p-3 bg-surface border border-slate-100 rounded-xl shadow-sm flex justify-between items-center">
                                    <div className="flex items-center gap-3">
                                        <Avatar className="h-9 w-9">
                                            <AvatarImage src={member.avatar_url || ""} className="object-cover" />
                                            <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">
                                                {member.name.slice(0, 1)}
                                            </AvatarFallback>
                                        </Avatar>
                                        <div>
                                            <div className="font-bold text-sm text-text-main">{member.name}</div>
                                            <div className="text-xs text-text-sub">
                                                {team.category === 'school'
                                                    ? getGradeLabel(member.graduation_year, gradeConfig)
                                                    : "一般"}
                                                ・ {member.birth_month}月生まれ
                                            </div>
                                        </div>
                                    </div>

                                    <div className="text-right">
                                        {member.family_id ? (
                                            <Badge variant="secondary" className="text-[10px] bg-green-100 text-green-700 hover:bg-green-100 border-none px-2 py-0.5">
                                                連携済
                                            </Badge>
                                        ) : (
                                            <div className="flex flex-col items-end">
                                                <span className="text-[9px] text-text-sub">CODE</span>
                                                <code className="text-sm font-bold text-primary tracking-widest leading-none">
                                                    {member.claim_code}
                                                </code>
                                            </div>
                                        )}
                                    </div>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <div className="text-center py-8 text-text-sub text-sm bg-background rounded-lg border-dashed border">
                            まだメンバーがいません。<br />
                            右上の「＋」から登録しましょう。
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* 右カラム: イベントリスト */}
            <Card className="md:col-span-2 shadow-soft border-0">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-lg font-bold text-text-main">直近の予定</CardTitle>
                    {/* ヘッダーから削除されたため、暫定的にここに配置 */}
                    <CreateEventDialog
                        teamId={team.id}
                        category={team.category}
                        gradeConfig={gradeConfig}
                    />
                </CardHeader>
                <CardContent>
                    {events && events.length > 0 ? (
                        <div className="space-y-4">
                            {events.map((event) => (
                                <div key={event.id} className="flex flex-col sm:flex-row gap-4 p-4 border border-slate-100 rounded-xl bg-surface shadow-sm hover:shadow-md transition-shadow">
                                    <div className="flex-shrink-0 text-center bg-primary/5 p-3 rounded-lg min-w-[80px] flex flex-col justify-center">
                                        <div className="text-sm font-bold text-primary">
                                            {format(new Date(event.start_at), "M/d", { locale: ja })}
                                        </div>
                                        <div className="text-xs text-primary/70 font-bold">
                                            {format(new Date(event.start_at), "E", { locale: ja })}
                                        </div>
                                        <div className="mt-1 text-sm font-bold text-text-main">
                                            {format(new Date(event.start_at), "HH:mm")}
                                        </div>
                                    </div>
                                    <div className="flex-grow flex flex-col justify-center">
                                        <h3 className="font-bold text-lg text-text-main mb-1">{event.title}</h3>
                                        <div className="text-sm text-text-sub flex flex-col gap-1">
                                            {event.location && <span>📍 {event.location}</span>}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="flex items-center justify-center h-48 bg-background rounded-xl border border-dashed border-slate-200 text-text-sub">
                            予定はまだありません
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}