import { createClient } from "@/utils/supabase/server";
import { notFound, redirect } from "next/navigation";
import { format } from "date-fns";
import { ja } from "date-fns/locale";
import { MapPin, Clock, Smile } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { AttendanceList } from "./attendance-list";
import { EditEventDialog } from "./edit-event-dialog";
import { AddToCalendarButton } from "@/components/add-to-calendar";
import { LinkifiedText } from "@/components/linkified-text";
import { AttendanceToggle } from "@/app/family/attendance-toggle";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Role, hasRole } from "@/lib/permissions";
import { safeParseGradeConfig } from "@/lib/type-guards";

export default async function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    const { data: event } = await supabase
        .from("events")
        .select("*, teams(*)")
        .eq("id", id)
        .single();

    if (!event) notFound();

    const teamData = Array.isArray(event.teams) ? event.teams[0] : event.teams;
    if (!teamData) notFound();

    const fMonth = teamData.fiscal_year_start_month || 4;
    const fDay = teamData.fiscal_year_start_day || 1;
    const gradeConfig = safeParseGradeConfig(teamData.grade_config);

    let userRole: Role = 'general';
    if (teamData.owner_id === user.id) {
        userRole = 'owner';
    } else {
        const { data: admin } = await supabase.from("team_admins").select("role").eq("team_id", event.team_id).eq("user_id", user.id).single();
        if (admin) userRole = admin.role as Role;
    }

    const canManageEvent = ['owner', 'admin', 'manager'].includes(userRole);
    const isScheduled = event.scheduled_at && new Date(event.scheduled_at) > new Date();
    if (isScheduled && !canManageEvent) notFound();

    const [lt, dt, rawMembers, attendances, familyUser] = await Promise.all([
        supabase.from("location_templates").select("*").eq("team_id", event.team_id),
        supabase.from("description_templates").select("*").eq("team_id", event.team_id),
        // ★修正: グループ情報も取得する
        supabase.from("members")
            .select(`
                id, name, graduation_year, avatar_url, status, family_id,
                teams(category),
                group_members(
                    groups(id, name)
                )
            `)
            .eq("team_id", event.team_id)
            .order("graduation_year", { ascending: true })
            .order("name", { ascending: true }),
        supabase.from("attendances").select("*").eq("event_id", id),
        supabase.from("family_users").select("family_id").eq("user_id", user.id).single()
    ]);

    const { data: staffUsers } = await supabase
        .from("team_admins")
        .select("user_id")
        .eq("team_id", event.team_id)
        .in("role", ["owner", "admin", "manager", "coach"]);

    const staffUserIds = staffUsers?.map(s => s.user_id) || [];
    if (teamData.owner_id) staffUserIds.push(teamData.owner_id);

    let staffFamilyIds: string[] = [];
    if (staffUserIds.length > 0) {
        const { data: staffFamilies } = await supabase
            .from("family_users")
            .select("family_id")
            .in("user_id", staffUserIds);
        staffFamilyIds = staffFamilies?.map(f => f.family_id) || [];
    }

    const attendedMemberIds = new Set(attendances.data?.map(a => a.member_id));

    // ★修正: データ整形と型変換
    const members: any[] = (rawMembers.data || []).map((m: any) => {
        const t = Array.isArray(m.teams) ? m.teams[0] : m.teams;
        // group_members -> groups の整形
        const groups = m.group_members?.map((gm: any) => {
            const g = Array.isArray(gm.groups) ? gm.groups[0] : gm.groups;
            return g ? { id: g.id, name: g.name } : null;
        }).filter(Boolean) || [];

        return {
            id: m.id,
            name: m.name,
            graduation_year: m.graduation_year,
            avatar_url: m.avatar_url,
            status: m.status,
            family_id: m.family_id,
            teams: t ? { category: t.category } : null,
            groups: groups
        };
    }).filter(m => {
        const isActiveOrAttended = m.status === 'active' || attendedMemberIds.has(m.id);
        if (!isActiveOrAttended) return false;

        if (event.target_grad_years && event.target_grad_years.length > 0) {
            if (m.family_id && staffFamilyIds.includes(m.family_id)) return true;
            if (!m.graduation_year) return false;
            if (!event.target_grad_years.includes(m.graduation_year)) return false;
        }
        return true;
    });

    let myChildren: any[] = [];
    if (familyUser.data) {
        // ここは別途取得せず、整形済みmembersから探す方が効率的だが、
        // 既存ロジック(対象外の子供も表示するかどうか等)への影響を最小限にするため、
        // ここでは自分の子供を表示するロジックは維持しつつ、membersデータを使用する形にはしないでおく
        // (ただし、実際の運用ではmembersからフィルタリングしたほうが整合性が高い)
        const { data: children } = await supabase.from("members").select("id, name, avatar_url, graduation_year, family_id").eq("family_id", familyUser.data.family_id).eq("team_id", event.team_id);

        myChildren = (children || []).filter(child => {
            if (event.target_grad_years && event.target_grad_years.length > 0) {
                if (child.family_id && staffFamilyIds.includes(child.family_id)) return true;
                if (!child.graduation_year) return false;
                if (!event.target_grad_years.includes(child.graduation_year)) return false;
            }
            return true;
        });
    }

    return (
        <div className="max-w-3xl mx-auto space-y-8 pb-24 p-4 md:p-8 text-left">
            <Card className="border-0 shadow-soft rounded-[2rem] overflow-hidden bg-white">
                <CardContent className="p-6 md:p-8 space-y-6">
                    {/* flex-col md:flex-row でレスポンシブ対応 */}
                    <div className="flex flex-col md:flex-row justify-between items-start gap-4">
                        <div className="min-w-0 w-full">
                            <div className="flex flex-wrap items-center gap-2 mb-3">
                                <Badge variant="outline" className="bg-primary/5 text-primary border-primary/10 font-bold">{teamData.name}</Badge>
                                {isScheduled && <Badge variant="outline" className="text-orange-600 border-orange-200 bg-orange-50 font-bold">予約中</Badge>}
                                {event.target_grad_years && event.target_grad_years.length > 0 && (
                                    <Badge variant="secondary" className="text-[10px]">対象限定</Badge>
                                )}
                            </div>
                            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-800 leading-tight break-words">{event.title}</h1>
                        </div>
                        <div className="flex gap-2 shrink-0 self-end md:self-auto">
                            <AddToCalendarButton event={event} />
                            {canManageEvent && (
                                <EditEventDialog
                                    event={event}
                                    teamConfig={teamData.event_type_config}
                                    locationTemplates={lt.data || []}
                                    descriptionTemplates={dt.data || []}
                                    team={teamData}
                                />
                            )}
                        </div>
                    </div>

                    <div className="grid gap-4 text-sm md:text-base border-t pt-6">
                        <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600 shrink-0"><Clock className="w-5 h-5" /></div>
                            <div>
                                <p className="font-bold text-slate-800">{format(new Date(event.start_at), "yyyy年M月d日 (E)", { locale: ja })}</p>
                                <p className="text-slate-500 font-medium">{format(new Date(event.start_at), "HH:mm")} {event.end_at && `〜 ${format(new Date(event.end_at), "HH:mm")}`}</p>
                            </div>
                        </div>

                        {event.location && (
                            <div className="flex items-center gap-4">
                                <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center text-orange-600 shrink-0"><MapPin className="w-5 h-5" /></div>
                                <div className="flex-1">
                                    <p className="font-bold text-slate-800">{event.location}</p>
                                    {event.location_url && <a href={event.location_url} target="_blank" className="text-xs text-primary font-bold hover:underline">地図を見る</a>}
                                </div>
                            </div>
                        )}
                    </div>

                    {event.description && (
                        <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100">
                            <LinkifiedText content={event.description} />
                        </div>
                    )}
                </CardContent>
            </Card>

            {myChildren.length > 0 && (
                <Card className="border-primary/20 bg-primary/5 rounded-[2rem] shadow-none">
                    <CardHeader className="pb-2 px-6 pt-6"><CardTitle className="text-lg flex items-center gap-2 text-primary font-bold"><Smile className="w-5 h-5" /> 出欠を回答する</CardTitle></CardHeader>
                    <CardContent className="space-y-4 p-6">
                        {myChildren.map(child => {
                            const att = attendances.data?.find(a => a.member_id === child.id);
                            return (
                                <div key={child.id} className="space-y-2">
                                    <div className="flex items-center gap-2 px-1 font-bold text-slate-600 text-sm"><Avatar className="w-5 h-5"><AvatarImage src={child.avatar_url || ""} /><AvatarFallback>{child.name[0]}</AvatarFallback></Avatar>{child.name}</div>
                                    <AttendanceToggle eventId={id} memberId={child.id} initialStatus={att?.status || "undecided"} initialNote={att?.note || ""} />
                                </div>
                            );
                        })}
                    </CardContent>
                </Card>
            )}

            <AttendanceList
                eventId={id}
                members={members}
                attendances={attendances.data || []}
                userRole={userRole}
                fMonth={fMonth}
                fDay={fDay}
                gradeConfig={gradeConfig}
                teamCategory={teamData.category}
            />
        </div>
    );
}