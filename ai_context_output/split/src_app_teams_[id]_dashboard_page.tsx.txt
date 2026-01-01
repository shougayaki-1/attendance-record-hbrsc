import { createClient } from "@/utils/supabase/server";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { AddMemberDialog } from "@/components/add-member-dialog";
import { getGradeLabel, DEFAULT_GRADE_CONFIG } from "@/lib/grade-logic";
import { Role, hasRole } from "@/lib/permissions";
import { CalendarDays, Users as UsersIcon } from "lucide-react";

// JST変換ヘルパー
const formatJstDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const jstMs = date.getTime() + 9 * 60 * 60 * 1000;
    const jstDate = new Date(jstMs);

    const pad = (n: number) => n.toString().padStart(2, '0');
    const month = jstDate.getUTCMonth() + 1;
    const day = jstDate.getUTCDate();
    const weekMap = ['日', '月', '火', '水', '木', '金', '土'];
    const week = weekMap[jstDate.getUTCDay()];

    return {
        md: `${month}/${day}`,
        week: week,
        time: `${pad(jstDate.getUTCHours())}:${pad(jstDate.getUTCMinutes())}`
    };
};

export default async function TeamDashboardPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    const [teamRes, membersRes, eventsRes, adminRes] = await Promise.all([
        supabase.from("teams").select("*").eq("id", id).single(),
        supabase.from("members").select("*").eq("team_id", id).eq("status", "active").order("graduation_year", { ascending: true }).order("name", { ascending: true }),
        supabase.from("events").select("*, attendances(status)").eq("team_id", id).gte("start_at", new Date().toISOString()).order("start_at", { ascending: true }).limit(20), // 多めに取得
        supabase.from("team_admins").select("role").eq("team_id", id).eq("user_id", user?.id).single()
    ]);

    const team = teamRes.data;
    if (!team) notFound();

    let role: Role = 'general';
    if (team.owner_id === user?.id) role = 'owner';
    else if (adminRes.data) role = adminRes.data.role as Role;

    const members = membersRes.data || [];
    const gradeConfig = team.grade_config || DEFAULT_GRADE_CONFIG;
    const fMonth = team.fiscal_year_start_month || 4;
    const fDay = team.fiscal_year_start_day || 1;

    const now = new Date();
    const rawEvents = eventsRes.data || [];

    // ★修正: 予約投稿フィルタリング
    // 管理権限(Manager以上)がない場合、未来の予約投稿を除外
    const isManager = hasRole(role, 'manager');
    const events = rawEvents.filter(e => {
        if (isManager) return true;
        if (e.scheduled_at && new Date(e.scheduled_at) > now) return false;
        return true;
    }).slice(0, 10); // 表示は10件まで

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pb-24 text-left">
            {/* Members Card */}
            <Card className="lg:col-span-1 border-0 shadow-soft rounded-3xl overflow-hidden bg-white h-fit">
                <CardHeader className="flex flex-row items-center justify-between border-b bg-slate-50/50 px-5 py-4">
                    <CardTitle className="text-lg font-bold flex items-center gap-2"><UsersIcon className="h-5 w-5 text-primary" /> Members</CardTitle>
                    {hasRole(role, 'admin') && <AddMemberDialog teamId={team.id} category={team.category} />}
                </CardHeader>
                <CardContent className="p-0 max-h-[500px] overflow-y-auto">
                    {members.length > 0 ? (
                        <ul className="divide-y">
                            {members.map((member) => (
                                <li key={member.id} className="p-4 flex justify-between items-center hover:bg-slate-50 transition-colors">
                                    <div className="flex items-center gap-3">
                                        <Avatar className="h-10 w-10 border shadow-sm"><AvatarImage src={member.avatar_url || ""} /><AvatarFallback className="text-xs bg-primary/5 text-primary font-bold">{member.name[0]}</AvatarFallback></Avatar>
                                        <div className="min-w-0">
                                            <div className="font-bold text-sm text-slate-800 truncate">{member.name}</div>
                                            <div className="text-[10px] text-slate-400 font-medium">{team.category === 'school' ? getGradeLabel(member.graduation_year, gradeConfig, fMonth, fDay) : "一般"}</div>
                                        </div>
                                    </div>
                                    {!member.family_id && <Badge variant="outline" className="text-[10px] font-mono text-primary border-primary/20 bg-primary/5">{member.claim_code}</Badge>}
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <div className="p-10 text-center text-slate-400 text-sm">メンバーはいません。</div>
                    )}
                </CardContent>
            </Card>

            {/* Events Card */}
            <Card className="lg:col-span-2 border-0 shadow-soft rounded-3xl overflow-hidden bg-white">
                <CardHeader className="border-b bg-slate-50/50 px-5 py-4">
                    <CardTitle className="text-lg font-bold flex items-center gap-2"><CalendarDays className="h-5 w-5 text-primary" /> Upcoming Events</CardTitle>
                </CardHeader>
                <CardContent className="p-4 md:p-6">
                    {events.length > 0 ? (
                        <div className="space-y-4">
                            {events.map((event) => {
                                const jst = formatJstDate(event.start_at);
                                return (
                                    <div key={event.id} className="flex gap-4 p-4 border rounded-2xl bg-white hover:border-primary/30 transition-all shadow-sm">
                                        <div className="w-14 h-14 bg-primary-light rounded-xl flex flex-col items-center justify-center text-primary flex-shrink-0 border border-blue-100">
                                            <span className="text-sm font-bold leading-none">{jst.md}</span>
                                            <span className="text-[10px] font-bold opacity-70">{jst.week}</span>
                                        </div>
                                        <div className="flex-1 min-w-0 flex flex-col justify-center">
                                            <div className="flex items-center gap-2 mb-1">
                                                <h3 className="font-bold text-slate-800 truncate">{event.title}</h3>
                                                {event.scheduled_at && new Date(event.scheduled_at) > now && <Badge className="text-[8px] h-4">予約済</Badge>}
                                            </div>
                                            <div className="text-xs text-slate-400 flex items-center gap-2">
                                                <span className="flex items-center gap-1 font-bold text-slate-500"><ClockIcon size={12} />{jst.time}</span>
                                                {event.location && <span className="truncate">📍 {event.location}</span>}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="p-20 text-center text-slate-400 font-bold border-2 border-dashed rounded-[2rem]">予定はありません</div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}

function ClockIcon({ size }: { size: number }) { return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>; }