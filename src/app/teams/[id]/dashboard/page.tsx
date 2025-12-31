import { createClient } from "@/utils/supabase/server";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { AddMemberDialog } from "@/components/add-member-dialog";
import { getGradeLabel, DEFAULT_GRADE_CONFIG } from "@/lib/grade-logic";
import { format } from "date-fns";
import { ja } from "date-fns/locale";
import { Role, hasRole } from "@/lib/permissions"; // ★追加

export default async function TeamDashboardPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser(); // ユーザー取得

    const [teamRes, membersRes, eventsRes, adminRes] = await Promise.all([
        supabase.from("teams").select("*").eq("id", id).single(),
        supabase.from("members").select("*").eq("team_id", id).order("created_at", { ascending: true }),
        supabase.from("events").select("*, attendances(status)").eq("team_id", id).gte("start_at", new Date().toISOString()).order("start_at", { ascending: true }),
        supabase.from("team_admins").select("role").eq("team_id", id).eq("user_id", user?.id).single()
    ]);

    const team = teamRes.data;
    if (teamRes.error || !team) notFound();

    // ★権限判定
    let role: Role = 'general';
    if (team.owner_id === user?.id) role = 'owner';
    else if (adminRes.data) role = adminRes.data.role as Role;

    const members = membersRes.data;
    const gradeConfig = team.grade_config || DEFAULT_GRADE_CONFIG;

    // ★予約投稿フィルタリング (Manager以上なら全部見える)
    const now = new Date();
    const events = (eventsRes.data || []).filter((e: any) => {
        if (hasRole(role, 'manager')) return true;
        const scheduledDate = e.scheduled_at ? new Date(e.scheduled_at) : new Date(e.created_at);
        return scheduledDate <= now;
    });

    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pb-20">

            {/* メンバーリスト */}
            <Card className="md:col-span-1 h-fit shadow-soft border-0 rounded-2xl overflow-hidden w-full">
                <CardHeader className="flex flex-row items-center justify-between pb-2 border-b border-slate-100 px-4 pt-4">
                    <CardTitle className="text-lg font-bold text-slate-800">Members</CardTitle>
                    {/* ★Admin以上のみ追加可能 */}
                    {hasRole(role, 'admin') && <AddMemberDialog teamId={team.id} category={team.category} />}
                </CardHeader>
                <CardContent className="p-4 pt-4 max-h-[400px] overflow-y-auto">
                    {/* ... (メンバーリスト表示部分は変更なし) ... */}
                    {members && members.length > 0 ? (
                        <ul className="space-y-3">
                            {members.map((member) => (
                                <li key={member.id} className="p-3 bg-white border border-slate-100 rounded-xl shadow-sm flex justify-between items-center gap-3 w-full">
                                    <div className="flex items-center gap-3 overflow-hidden min-w-0 flex-1">
                                        <Avatar className="h-10 w-10 border border-slate-100 flex-shrink-0">
                                            <AvatarImage src={member.avatar_url || ""} className="object-cover" />
                                            <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">{member.name.slice(0, 1)}</AvatarFallback>
                                        </Avatar>
                                        <div className="min-w-0 flex-1">
                                            <div className="font-bold text-sm text-slate-800 truncate">{member.name}</div>
                                            <div className="text-xs text-slate-500 truncate">
                                                {team.category === 'school' ? getGradeLabel(member.graduation_year, gradeConfig) : "一般"}
                                                ・{member.birth_month}月
                                            </div>
                                        </div>
                                    </div>
                                    <div className="text-right flex-shrink-0 ml-2">
                                        {member.family_id ? (
                                            <Badge variant="secondary" className="text-[10px] bg-green-50 text-green-600 border-none whitespace-nowrap">連携済</Badge>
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
                            まだメンバーがいません。
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* イベントリスト */}
            <Card className="md:col-span-2 shadow-soft border-0 rounded-2xl overflow-hidden w-full">
                <CardHeader className="pb-2 border-b border-slate-100 px-4 pt-4">
                    <CardTitle className="text-lg font-bold text-slate-800">Upcoming Events</CardTitle>
                </CardHeader>
                <CardContent className="p-4 pt-4">
                    {events && events.length > 0 ? (
                        <div className="space-y-4">
                            {events.map((event) => (
                                <div key={event.id} className="flex flex-col sm:flex-row gap-4 p-4 border border-slate-100 rounded-xl bg-white shadow-sm hover:shadow-md transition-shadow w-full">
                                    <div className="flex-shrink-0 flex sm:flex-col items-center sm:justify-center justify-between bg-primary/5 p-3 rounded-xl min-w-[80px] border border-primary/10">
                                        <div className="flex items-center gap-2 sm:flex-col sm:gap-0">
                                            <div className="text-sm font-bold text-primary">{format(new Date(event.start_at), "M/d", { locale: ja })}</div>
                                            <div className="text-xs text-primary/70 font-bold">{format(new Date(event.start_at), "E", { locale: ja })}</div>
                                        </div>
                                        <div className="mt-0 sm:mt-1 text-sm font-bold text-slate-800">{format(new Date(event.start_at), "HH:mm")}</div>
                                    </div>

                                    <div className="flex-grow flex flex-col justify-center min-w-0">
                                        <div className="flex items-center gap-2 mb-1">
                                            <h3 className="font-bold text-lg text-slate-800 truncate">{event.title}</h3>
                                            {/* ★予約中バッジ (Manager以上) */}
                                            {hasRole(role, 'manager') && new Date(event.scheduled_at) > now && (
                                                <Badge variant="outline" className="text-[10px] text-slate-500 border-slate-300">予約済</Badge>
                                            )}
                                        </div>
                                        <div className="text-sm text-slate-500 flex flex-col gap-1 truncate">
                                            {event.location && <span className="truncate">📍 {event.location}</span>}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center h-48 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-slate-400">
                            <p>予定はまだありません</p>
                            <p className="text-xs mt-2">下の「＋」ボタンから作成できます</p>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}