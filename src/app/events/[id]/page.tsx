import { createClient } from "@/utils/supabase/server";
import { notFound, redirect } from "next/navigation";
import { format } from "date-fns";
import { ja } from "date-fns/locale";
import { MapPin, Clock, AlignLeft, Shield, Trash2, Edit, Smile, CalendarClock, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AttendanceList } from "./attendance-list";
import { deleteEvent } from "../actions";
import { EditEventDialog } from "./edit-event-dialog";
import { AddToCalendarButton } from "@/components/add-to-calendar";
import { LinkifiedText } from "@/components/linkified-text";
import { AttendanceToggle } from "@/app/family/attendance-toggle";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Role } from "@/lib/permissions"; // ★追加

export default async function EventDetailPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    // イベント取得 (teams.owner_id も取得して権限判定に使う)
    const { data: event } = await supabase
        .from("events")
        .select("*, teams(id, name, category, event_type_config, owner_id)") // ★owner_id追加
        .eq("id", id)
        .single();

    if (!event) notFound();

    // ★修正: 権限（Role）の正確な判定ロジック
    let userRole: Role = 'general';
    const teamData = event.teams as any;

    if (teamData.owner_id === user.id) {
        userRole = 'owner';
    } else {
        const { data: admin } = await supabase
            .from("team_admins")
            .select("role")
            .eq("team_id", event.team_id)
            .eq("user_id", user.id)
            .single();

        if (admin) {
            userRole = admin.role as Role;
        }
    }

    // 編集・削除ボタン表示用の簡易フラグ (Manager以上)
    const canManageEvent = ['owner', 'admin', 'manager'].includes(userRole);

    // 予約投稿のアクセス制御
    const now = new Date();
    const scheduledDate = event.scheduled_at ? new Date(event.scheduled_at) : new Date(event.created_at);
    const isScheduled = scheduledDate > now;

    // 管理者(Manager以上)でなく、かつ予約時間前の場合は 404
    if (isScheduled && !canManageEvent) {
        notFound();
    }

    // テンプレート取得 (Manager以上の場合のみ)
    let locTemplates: any[] = [];
    let descTemplates: any[] = [];
    if (canManageEvent) {
        const [lt, dt] = await Promise.all([
            supabase.from("location_templates").select("*").eq("team_id", event.team_id),
            supabase.from("description_templates").select("*").eq("team_id", event.team_id),
        ]);
        locTemplates = lt.data || [];
        descTemplates = dt.data || [];
    }

    const { data: rawMembers } = await supabase
        .from("members")
        .select("id, name, graduation_year, avatar_url, teams(category)")
        .eq("team_id", event.team_id)
        .order("graduation_year", { ascending: false })
        .order("name", { ascending: true });

    const members = (rawMembers || []).map((m: any) => ({
        id: m.id,
        name: m.name,
        graduation_year: m.graduation_year,
        avatar_url: m.avatar_url,
        teams: Array.isArray(m.teams) ? m.teams[0] : m.teams
    }));

    const { data: attendances } = await supabase
        .from("attendances")
        .select("*")
        .eq("event_id", id);

    const { data: familyUser } = await supabase
        .from("family_users")
        .select("family_id")
        .eq("user_id", user.id)
        .single();

    let myChildren: any[] = [];
    if (familyUser) {
        const { data: children } = await supabase
            .from("members")
            .select("id, name, avatar_url")
            .eq("family_id", familyUser.family_id)
            .eq("team_id", event.team_id);
        myChildren = children || [];
    }

    return (
        <div className="max-w-3xl mx-auto space-y-8 pb-20 p-4 md:p-8">

            <Card className="border-0 shadow-soft rounded-2xl overflow-hidden">
                <CardContent className="p-6 space-y-6">
                    <div className="flex justify-between items-start">
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <Badge variant="outline" className="bg-slate-50 border-slate-200">{teamData.name}</Badge>
                                {isScheduled && (
                                    <Badge variant="outline" className="text-orange-600 border-orange-200 bg-orange-50 gap-1">
                                        <CalendarClock className="h-3 w-3" />
                                        {format(scheduledDate, "M/d HH:mm")} 公開予定
                                    </Badge>
                                )}
                            </div>
                            <h1 className="text-2xl font-bold text-slate-800">{event.title}</h1>
                        </div>

                        <div className="flex gap-2 items-start">
                            <AddToCalendarButton event={event} />
                            {/* ★修正: canManageEvent で判定 */}
                            {canManageEvent && (
                                <>
                                    <form action={async () => {
                                        "use server";
                                        await deleteEvent(id);
                                    }}>
                                        <Button variant="ghost" size="icon" className="text-red-500 hover:text-red-600 hover:bg-red-50 rounded-xl">
                                            <Trash2 className="h-5 w-5" />
                                        </Button>
                                    </form>
                                    <EditEventDialog
                                        event={event}
                                        teamConfig={teamData.event_type_config}
                                        locationTemplates={locTemplates}
                                        descriptionTemplates={descTemplates}
                                    />
                                </>
                            )}
                        </div>
                    </div>

                    <div className="space-y-4 text-sm">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-blue-50 rounded-lg text-blue-600"><Clock className="h-5 w-5" /></div>
                            <div>
                                <span className="font-bold text-base mr-2 text-slate-800">
                                    {format(new Date(event.start_at), "M月d日 (E)", { locale: ja })}
                                </span>
                                <span className="text-slate-500">
                                    {format(new Date(event.start_at), "HH:mm")}
                                    {event.end_at && ` 〜 ${format(new Date(event.end_at), "HH:mm")}`}
                                </span>
                            </div>
                        </div>

                        {event.location && (
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-orange-50 rounded-lg text-orange-600"><MapPin className="h-5 w-5" /></div>
                                <div className="flex items-center gap-2">
                                    <span className="text-slate-700">{event.location}</span>
                                    {event.location_url && (
                                        <a href={event.location_url} target="_blank" rel="noopener noreferrer" className="text-primary underline text-xs">
                                            地図を開く
                                        </a>
                                    )}
                                </div>
                            </div>
                        )}

                        {event.description && (
                            <div className="flex items-start gap-3">
                                <div className="p-2 bg-slate-50 rounded-lg text-slate-500"><AlignLeft className="h-5 w-5" /></div>
                                <div className="text-slate-700 flex-1 pt-1.5">
                                    <LinkifiedText content={event.description} />
                                </div>
                            </div>
                        )}
                    </div>
                </CardContent>
            </Card>

            {myChildren.length > 0 && (
                <Card className="border-primary/20 bg-primary/5 rounded-2xl shadow-none">
                    <CardHeader className="pb-3">
                        <CardTitle className="text-lg flex items-center gap-2 text-primary">
                            <Smile className="h-5 w-5" />
                            出欠を回答する
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {myChildren.map(child => {
                            const myAtt = attendances?.find(a => a.member_id === child.id);
                            return (
                                <div key={child.id} className="space-y-2">
                                    <div className="flex items-center gap-2 font-bold text-sm text-slate-700">
                                        <Avatar className="h-6 w-6">
                                            <AvatarImage src={child.avatar_url || ""} />
                                            <AvatarFallback className="bg-white">{child.name[0]}</AvatarFallback>
                                        </Avatar>
                                        {child.name}
                                    </div>
                                    <AttendanceToggle
                                        eventId={id}
                                        memberId={child.id}
                                        initialStatus={myAtt?.status || "undecided"}
                                        initialNote={myAtt?.note || ""}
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
                attendances={attendances || []}
                // ★修正: userRoleを渡す (isManagerは削除)
                userRole={userRole}
            />

        </div>
    );
}