import { createClient } from "@/utils/supabase/server";
import { notFound, redirect } from "next/navigation";
import { format } from "date-fns";
import { ja } from "date-fns/locale";
import { MapPin, Clock, AlignLeft, Shield, Trash2, Edit, Smile } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AttendanceList } from "./attendance-list";
import { deleteEvent } from "../actions";
import { EditEventDialog } from "./edit-event-dialog";
import { AddToCalendarButton } from "@/components/add-to-calendar";
import { MarkdownText } from "@/components/markdown-text"; // Markdown廃止ならLinkifiedTextに変更
import { LinkifiedText } from "@/components/linkified-text";
import { AttendanceToggle } from "@/app/family/attendance-toggle";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"; // ★追加

export default async function EventDetailPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    const { data: event } = await supabase
        .from("events")
        .select("*, teams(id, name, category, event_type_config)")
        .eq("id", id)
        .single();

    if (!event) notFound();

    const { data: adminRole } = await supabase
        .from("team_admins")
        .select("role")
        .eq("team_id", event.team_id)
        .eq("user_id", user.id)
        .single();
    const isManager = !!adminRole;

    let locTemplates: any[] = [];
    let descTemplates: any[] = [];
    if (isManager) {
        const [lt, dt] = await Promise.all([
            supabase.from("location_templates").select("*").eq("team_id", event.team_id),
            supabase.from("description_templates").select("*").eq("team_id", event.team_id),
        ]);
        locTemplates = lt.data || [];
        descTemplates = dt.data || [];
    }

    // ★修正: avatar_url を取得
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
        avatar_url: m.avatar_url, // ★追加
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
            // ★修正: avatar_url を取得
            .select("id, name, avatar_url")
            .eq("family_id", familyUser.family_id)
            .eq("team_id", event.team_id);
        myChildren = children || [];
    }

    return (
        <div className="max-w-3xl mx-auto space-y-8 pb-20">

            <Card>
                <CardContent className="p-6 space-y-6">
                    <div className="flex justify-between items-start">
                        <div>
                            <Badge variant="outline" className="mb-2">{(event.teams as any).name}</Badge>
                            <h1 className="text-2xl font-bold text-gray-900">{event.title}</h1>
                        </div>

                        <div className="flex gap-2 items-start">
                            <AddToCalendarButton event={event} />
                            {isManager && (
                                <>
                                    <form action={async () => {
                                        "use server";
                                        await deleteEvent(id);
                                    }}>
                                        <Button variant="ghost" size="icon" className="text-red-500 hover:text-red-600 hover:bg-red-50">
                                            <Trash2 className="h-5 w-5" />
                                        </Button>
                                    </form>
                                    <EditEventDialog
                                        event={event}
                                        teamConfig={(event.teams as any).event_type_config}
                                        locationTemplates={locTemplates}
                                        descriptionTemplates={descTemplates}
                                    />
                                </>
                            )}
                        </div>
                    </div>

                    <div className="space-y-4 text-sm">
                        <div className="flex items-center gap-3">
                            <Clock className="h-5 w-5 text-blue-600" />
                            <div>
                                <span className="font-bold text-base mr-2">
                                    {format(new Date(event.start_at), "M月d日 (E)", { locale: ja })}
                                </span>
                                <span className="text-gray-600">
                                    {format(new Date(event.start_at), "HH:mm")}
                                    {event.end_at && ` 〜 ${format(new Date(event.end_at), "HH:mm")}`}
                                </span>
                            </div>
                        </div>

                        {event.location && (
                            <div className="flex items-center gap-3">
                                <MapPin className="h-5 w-5 text-orange-600" />
                                <div className="flex items-center gap-2">
                                    <span>{event.location}</span>
                                    {event.location_url && (
                                        <a href={event.location_url} target="_blank" rel="noopener noreferrer" className="text-blue-500 underline text-xs">
                                            地図を開く
                                        </a>
                                    )}
                                </div>
                            </div>
                        )}

                        {event.description && (
                            <div className="flex items-start gap-3">
                                <AlignLeft className="h-5 w-5 text-slate-600 mt-0.5" />
                                <div className="text-gray-700 flex-1">
                                    <LinkifiedText content={event.description} />
                                </div>
                            </div>
                        )}
                    </div>
                </CardContent>
            </Card>

            {myChildren.length > 0 && (
                <Card className="border-blue-200 bg-blue-50/30">
                    <CardHeader className="pb-3">
                        <CardTitle className="text-lg flex items-center gap-2 text-blue-800">
                            <Smile className="h-5 w-5" />
                            出欠を回答する
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {myChildren.map(child => {
                            const myAtt = attendances?.find(a => a.member_id === child.id);
                            return (
                                <div key={child.id} className="space-y-2">
                                    {/* ★修正: 子供のアバター表示 */}
                                    <div className="flex items-center gap-2 font-bold text-sm text-gray-700">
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
                isManager={isManager}
            />

        </div>
    );
}