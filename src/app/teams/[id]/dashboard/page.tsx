import { createClient } from "@/utils/supabase/server";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
// ★修正: パスを変更
import { AddMemberDialog } from "@/components/add-member-dialog";
// ★修正: create-event-dialogはGlobalDialog化したため、ページ内ボタンとしては削除するか、GlobalDialogを呼び出す形にします
// ここではシンプルにGlobalDialogがあるため「イベント作成」ボタンはヘッダー（サイドバー）に任せ、
// ダッシュボード上は「表示のみ」または「GlobalDialogを開くトリガー」を置くのが自然です。
// 今回は「イベントはありません」の空状態表示のみ残します。
import { getGradeLabel, DEFAULT_GRADE_CONFIG } from "@/lib/grade-logic";
import { format } from "date-fns";
import { ja } from "date-fns/locale";

export default async function TeamDashboardPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const supabase = await createClient();

    // 1. チーム情報の取得
    const { data: team, error } = await supabase.from("teams").select("*").eq("id", id).single();
    if (error || !team) notFound();

    // 2. メンバー取得
    const { data: members } = await supabase.from("members").select("*").eq("team_id", id).order("created_at", { ascending: true });

    // 3. 直近のイベント取得
    const { data: events } = await supabase
        .from("events")
        .select("*, attendances(status)")
        .eq("team_id", id)
        .gte("start_at", new Date().toISOString())
        .order("start_at", { ascending: true });

    const gradeConfig = team.grade_config || DEFAULT_GRADE_CONFIG;

    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* 左カラム: メンバーリスト */}
            <Card className="md:col-span-1 h-fit shadow-soft border-0 rounded-2xl">
                <CardHeader className="flex flex-row items-center justify-between pb-2 border-b border-slate-100">
                    <CardTitle className="text-lg font-bold text-slate-800">Members</CardTitle>
                    <AddMemberDialog teamId={team.id} category={team.category} />
                </CardHeader>
                <CardContent className="pt-4 max-h-[500px] overflow-y-auto">
                    {members && members.length > 0 ? (
                        <ul className="space-y-3">
                            {members.map((member) => (
                                <li key={member.id} className="p-3 bg-white border border-slate-100 rounded-xl shadow-sm flex justify-between items-center">
                                    <div className="flex items-center gap-3">
                                        <Avatar className="h-10 w-10 border border-slate-100">
                                            <AvatarImage src={member.avatar_url || ""} className="object-cover" />
                                            <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">{member.name.slice(0, 1)}</AvatarFallback>
                                        </Avatar>
                                        <div>
                                            <div className="font-bold text-sm text-slate-800">{member.name}</div>
                                            <div className="text-xs text-slate-500">
                                                {team.category === 'school' ? getGradeLabel(member.graduation_year, gradeConfig) : "一般"}
                                                ・{member.birth_month}月
                                            </div>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        {member.family_id ? (
                                            <Badge variant="secondary" className="text-[10px] bg-green-50 text-green-600 border-none">連携済</Badge>
                                        ) : (
                                            <div className="flex flex-col items-end">
                                                <span className="text-[9px] text-slate-400">CODE</span>
                                                <code className="text-sm font-bold text-primary">{member.claim_code}</code>
                                            </div>
                                        )}
                                    </div>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <div className="text-center py-8 text-slate-400 text-sm">
                            まだメンバーがいません。<br />右上のボタンから追加してください。
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* 右カラム: イベントリスト */}
            <Card className="md:col-span-2 shadow-soft border-0 rounded-2xl">
                <CardHeader className="pb-2 border-b border-slate-100">
                    <CardTitle className="text-lg font-bold text-slate-800">Upcoming Events</CardTitle>
                </CardHeader>
                <CardContent className="pt-4">
                    {events && events.length > 0 ? (
                        <div className="space-y-4">
                            {events.map((event) => (
                                <div key={event.id} className="flex flex-col sm:flex-row gap-4 p-4 border border-slate-100 rounded-xl bg-white shadow-sm hover:shadow-md transition-shadow">
                                    <div className="flex-shrink-0 text-center bg-primary/5 p-3 rounded-xl min-w-[80px] flex flex-col justify-center border border-primary/10">
                                        <div className="text-sm font-bold text-primary">{format(new Date(event.start_at), "M/d", { locale: ja })}</div>
                                        <div className="text-xs text-primary/70 font-bold">{format(new Date(event.start_at), "E", { locale: ja })}</div>
                                        <div className="mt-1 text-sm font-bold text-slate-800">{format(new Date(event.start_at), "HH:mm")}</div>
                                    </div>
                                    <div className="flex-grow flex flex-col justify-center">
                                        <h3 className="font-bold text-lg text-slate-800 mb-1">{event.title}</h3>
                                        <div className="text-sm text-slate-500 flex flex-col gap-1">
                                            {event.location && <span>📍 {event.location}</span>}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center h-48 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-slate-400">
                            <p>予定はまだありません</p>
                            <p className="text-xs mt-2">サイドバーの「イベント作成」から追加できます</p>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}