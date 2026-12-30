import { createClient } from "@/utils/supabase/server";
import { notFound, redirect } from "next/navigation";
import { format } from "date-fns";
import { ja } from "date-fns/locale";
import { MapPin, Clock, Smile, AlertCircle, CalendarClock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AttendanceList } from "./attendance-list";
import { EditEventDialog } from "./edit-event-dialog";
import { AddToCalendarButton } from "@/components/add-to-calendar";
import { LinkifiedText } from "@/components/linkified-text";
import { AttendanceToggle } from "@/components/attendance-toggle";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Role } from "@/lib/permissions";
import { safeParseGradeConfig } from "@/lib/type-guards";
import { MarkEventRead } from "@/components/mark-event-read";
import { AttachmentList } from "@/components/attachment-list";
import { LocationMapPreview } from "@/components/lazy-location-picker";
import { Team } from "@/types/app";
import { cn } from "@/lib/utils";
import { formatJst, shouldHideTime } from "@/lib/date-utils";

export default async function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    const { data: eventRaw } = await supabase
        .from("events")
        .select("*, teams(*)")
        .eq("id", id)
        .single();

    if (!eventRaw) notFound();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const teamData = (Array.isArray(eventRaw.teams) ? eventRaw.teams[0] : eventRaw.teams) as unknown as Team;
    if (!teamData) notFound();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const attachments = eventRaw.attachments ? (eventRaw.attachments as any[]) : [];
    const fMonth = teamData.fiscal_year_start_month || 4;
    const fDay = teamData.fiscal_year_start_day || 1;
    const gradeConfig = safeParseGradeConfig(teamData.grade_config);

    let userRole: Role = 'general';
    if (teamData.owner_id === user.id) {
        userRole = 'owner';
    } else {
        const { data: admin } = await supabase.from("team_admins").select("role").eq("team_id", eventRaw.team_id).eq("user_id", user.id).single();
        if (admin) userRole = admin.role as Role;
    }

    const canManageEvent = ['owner', 'admin', 'manager'].includes(userRole);
    const isScheduled = eventRaw.scheduled_at && new Date(eventRaw.scheduled_at) > new Date();
    if (isScheduled && !canManageEvent) notFound();

    const now = new Date();
    const deadline = eventRaw.response_deadline ? new Date(eventRaw.response_deadline) : null;
    const isDeadlineExpired = deadline ? deadline < now : false;
    const canAnswer = !isDeadlineExpired || eventRaw.allow_late_answer || false;
    const deadlineMessage = teamData.deadline_message || "回答期限を過ぎました。変更がある場合はコーチへ直接ご連絡ください。";

    const hideTime = shouldHideTime(eventRaw.start_at, eventRaw.end_at);

    const [lt, dt, rawMembers, attendances, familyUser, eventReads] = await Promise.all([
        supabase.from("location_templates").select("*").eq("team_id", eventRaw.team_id),
        supabase.from("description_templates").select("*").eq("team_id", eventRaw.team_id),
        supabase.from("members")
            .select(`
                id, name, graduation_year, avatar_url, status, family_id, role,
                teams(category),
                group_members(
                    groups(id, name)
                )
            `)
            .eq("team_id", eventRaw.team_id)
            .order("graduation_year", { ascending: true })
            .order("name", { ascending: true }),
        supabase.from("attendances").select("*").eq("event_id", id),
        supabase.from("family_users").select("family_id").eq("user_id", user.id).single(),
        supabase.from("event_reads").select("member_id").eq("event_id", id)
    ]);

    const readMemberIds = new Set(eventReads.data?.map(r => r.member_id) || []);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const attendedMemberIds = new Set(attendances.data?.map(a => a.member_id));

    // リスト表示用のメンバー整形
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const members: any[] = (rawMembers.data || []).map((m: any) => {
        const t = Array.isArray(m.teams) ? m.teams[0] : m.teams;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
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
            role: m.role,
            teams: t ? { category: t.category } : null,
            groups: groups
        };
    }).filter(m => {
        const isActiveOrAttended = m.status === 'active' || attendedMemberIds.has(m.id);
        if (!isActiveOrAttended) return false;

        // スタッフは常に表示
        if (m.role && m.role !== 'general') return true;

        // ターゲット指定がある場合のフィルタリング（一般メンバーのみ適用）
        if (eventRaw.target_grad_years && eventRaw.target_grad_years.length > 0) {
            if (!m.graduation_year) return false;
            if (!eventRaw.target_grad_years.includes(m.graduation_year)) return false;
        }
        if (eventRaw.target_group_ids && eventRaw.target_group_ids.length > 0) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const memberGroupIds = m.groups.map((g: any) => g.id);
            if (!memberGroupIds.some((gid: string) => eventRaw.target_group_ids!.includes(gid))) return false;
        }
        
        return true;
    });

    // 自分の子供（回答対象）の抽出
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let myChildren: any[] = [];
    if (familyUser.data) {
        const { data: children } = await supabase.from("members")
            .select("id, name, avatar_url, graduation_year, family_id, role, group_members(group_id)")
            .eq("family_id", familyUser.data.family_id)
            .eq("team_id", eventRaw.team_id)
            .eq("status", "active"); // ★追加: アーカイブメンバーを除外

        myChildren = (children || []).map(child => {
            let isTarget = false;

            // スタッフ権限を持つメンバー（自分自身など）は無条件で回答可能
            if (child.role && child.role !== 'general') {
                isTarget = true;
            } else {
                // 一般メンバーはターゲット設定に従う
                const hasGradConfig = eventRaw.target_grad_years && eventRaw.target_grad_years.length > 0;
                const hasGroupConfig = eventRaw.target_group_ids && eventRaw.target_group_ids.length > 0;

                if (!hasGradConfig && !hasGroupConfig) {
                    isTarget = true;
                } else {
                    // 学年チェック
                    if (hasGradConfig && child.graduation_year) {
                        if (eventRaw.target_grad_years?.includes(child.graduation_year)) isTarget = true;
                    }
                    // グループチェック (学年でNGでもグループでOKなら対象)
                    if (!isTarget && hasGroupConfig && child.group_members) {
                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                        const childGroupIds = child.group_members.map((gm: any) => gm.group_id) || [];
                        if (childGroupIds.some((gid: string) => eventRaw.target_group_ids?.includes(gid))) isTarget = true;
                    }
                }
            }
            
            // isTargetプロパティを追加して返す
            return { ...child, isTarget };
        });
    }

    return (
        <div className="max-w-3xl mx-auto space-y-8 pb-24 p-4 md:p-8 text-left">
            <MarkEventRead eventId={id} />

            <Card className="border-0 shadow-soft rounded-[2rem] overflow-hidden bg-white">
                <CardContent className="p-6 md:p-8 space-y-6">
                    <div className="flex flex-col md:flex-row justify-between items-start gap-4">
                        <div className="min-w-0 w-full">
                            <div className="flex flex-wrap items-center gap-2 mb-3">
                                <Badge variant="outline" className="bg-primary/5 text-primary border-primary/10 font-bold">{teamData.name}</Badge>
                                {isScheduled && <Badge variant="outline" className="text-orange-600 border-orange-200 bg-orange-50 font-bold">予約中</Badge>}
                                {eventRaw.target_grad_years && eventRaw.target_grad_years.length > 0 && (
                                    <Badge variant="secondary" className="text-[10px]">対象限定</Badge>
                                )}
                            </div>
                            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-800 leading-tight break-words">{eventRaw.title}</h1>
                        </div>
                        <div className="flex gap-2 shrink-0 self-end md:self-auto">
                            <AddToCalendarButton event={eventRaw} />
                            {canManageEvent && (
                                <EditEventDialog
                                    event={eventRaw as any} // eslint-disable-line @typescript-eslint/no-explicit-any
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
                                <p className="font-bold text-slate-800">{formatJst(eventRaw.start_at, "yyyy年M月d日 (E)")}</p>
                                {!hideTime && (
                                    <p className="text-slate-500 font-medium">
                                        {formatJst(eventRaw.start_at, "HH:mm")} {eventRaw.end_at && `〜 ${formatJst(eventRaw.end_at, "HH:mm")}`}
                                    </p>
                                )}
                            </div>
                        </div>

                        {eventRaw.location && (
                            <div className="flex items-start gap-4">
                                <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center text-orange-600 shrink-0"><MapPin className="w-5 h-5" /></div>
                                <div className="flex-1 min-w-0">
                                    <p className="font-bold text-slate-800">{eventRaw.location}</p>
                                    {eventRaw.location_address && <p className="text-xs text-slate-500">{eventRaw.location_address}</p>}
                                    {eventRaw.location_url && !eventRaw.location_latitude && <a href={eventRaw.location_url} target="_blank" className="text-xs text-primary font-bold hover:underline">地図を見る</a>}
                                    <LocationMapPreview
                                        value={{
                                            name: eventRaw.location ?? "",
                                            latitude: eventRaw.location_latitude ?? null,
                                            longitude: eventRaw.location_longitude ?? null,
                                            url: eventRaw.location_url ?? "",
                                        }}
                                        className="mt-3"
                                    />
                                </div>
                            </div>
                        )}

                        {deadline && (
                            <div className="flex items-center gap-4">
                                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shrink-0", isDeadlineExpired ? "bg-red-50 text-red-600" : "bg-slate-50 text-slate-500")}>
                                    <CalendarClock className="w-5 h-5" />
                                </div>
                                <div>
                                    <p className={cn("font-bold text-xs", isDeadlineExpired ? "text-red-600" : "text-slate-500")}>回答期限</p>
                                    <p className={cn("font-bold", isDeadlineExpired ? "text-red-700" : "text-slate-800")}>
                                        {format(deadline, "M月d日 (E) HH:mm", { locale: ja })}
                                        {isDeadlineExpired && <span className="ml-2 text-xs text-red-500 font-normal">(終了)</span>}
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>

                    {eventRaw.description && (
                        <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100">
                            <LinkifiedText content={eventRaw.description} />
                        </div>
                    )}

                    <AttachmentList files={attachments} />
                </CardContent>
            </Card>

            {myChildren.length > 0 && (
                <Card className={cn("rounded-[2rem] shadow-none", isDeadlineExpired && !canAnswer ? "border-slate-200 bg-slate-50" : "border-primary/20 bg-primary/5")}>
                    <CardHeader className="pb-2 px-6 pt-6">
                        <CardTitle className={cn("text-lg flex items-center gap-2 font-bold", isDeadlineExpired && !canAnswer ? "text-slate-500" : "text-primary")}>
                            {isDeadlineExpired && !canAnswer ? <AlertCircle className="w-5 h-5" /> : <Smile className="w-5 h-5" />}
                            出欠回答
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4 p-6">
                        {myChildren.map(child => {
                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                            const att = attendances.data?.find((a: any) => a.member_id === child.id);
                            return (
                                <div key={child.id} className={cn("space-y-2", !child.isTarget && "opacity-60 grayscale")}>
                                    <div className="flex items-center gap-2 px-1 font-bold text-slate-600 text-sm">
                                        <Avatar className="w-5 h-5"><AvatarImage src={child.avatar_url || ""} /><AvatarFallback>{child.name[0]}</AvatarFallback></Avatar>
                                        {child.name}
                                        {child.role && child.role !== 'general' && <Badge variant="secondary" className="text-[9px] h-4">Staff</Badge>}
                                        {!child.isTarget && (
                                            <Badge variant="outline" className="text-[10px] h-4 bg-slate-100 text-slate-500 border-slate-200 ml-auto">
                                                対象外
                                            </Badge>
                                        )}
                                    </div>
                                    <AttendanceToggle
                                        eventId={id}
                                        memberId={child.id}
                                        initialStatus={att?.status || "undecided"}
                                        initialNote={att?.note || ""}
                                        disabled={!canAnswer || !child.isTarget}
                                        disabledMessage={
                                            !child.isTarget 
                                                ? "このイベントの対象ではありません" 
                                                : (!canAnswer ? deadlineMessage : undefined)
                                        }
                                    />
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
                readMemberIds={readMemberIds}
                responseDeadline={eventRaw.response_deadline}
                eventTitle={eventRaw.title}
                eventDate={eventRaw.start_at}
            />
        </div>
    );
}