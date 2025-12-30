import { createClient } from "@/utils/supabase/server";
import { notFound, redirect } from "next/navigation";
import { format } from "date-fns";
import { ja } from "date-fns/locale";
import { MapPin, Clock, AlignLeft, Shield, Trash2, Edit } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AttendanceList } from "./attendance-list";
import { deleteEvent } from "../actions";
import { EditEventDialog } from "./edit-event-dialog";

export default async function EventDetailPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    // 1. イベント詳細取得
    const { data: event } = await supabase
        .from("events")
        .select("*, teams(id, name, category, event_type_config)")
        .eq("id", id)
        .single();

    if (!event) notFound();

    // 2. 権限チェック
    const { data: adminRole } = await supabase
        .from("team_admins")
        .select("role")
        .eq("team_id", event.team_id)
        .eq("user_id", user.id)
        .single();

    const isManager = !!adminRole;

    // ★追加: 編集用にテンプレート情報を取得 (管理者のみ)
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

    // 3. メンバー一覧取得
    const { data: rawMembers } = await supabase
        .from("members")
        .select("id, name, graduation_year, teams(category)")
        .eq("team_id", event.team_id)
        .order("graduation_year", { ascending: false })
        .order("name", { ascending: true });

    const members = (rawMembers || []).map((m: any) => ({
        id: m.id,
        name: m.name,
        graduation_year: m.graduation_year,
        teams: Array.isArray(m.teams) ? m.teams[0] : m.teams
    }));

    // 4. 出欠状況取得
    const { data: attendances } = await supabase
        .from("attendances")
        .select("*")
        .eq("event_id", id);

    return (
        <div className="max-w-3xl mx-auto space-y-8 pb-20">

            {/* イベント情報カード */}
            <Card>
                <CardContent className="p-6 space-y-6">
                    <div className="flex justify-between items-start">
                        <div>
                            <Badge variant="outline" className="mb-2">{(event.teams as any).name}</Badge>
                            <h1 className="text-2xl font-bold text-gray-900">{event.title}</h1>
                        </div>
                        {/* 管理者用メニュー */}
                        {isManager && (
                            <div className="flex gap-2">
                                <form action={async () => {
                                    "use server";
                                    await deleteEvent(id);
                                }}>
                                    <Button variant="ghost" size="icon" className="text-red-500 hover:text-red-600 hover:bg-red-50">
                                        <Trash2 className="h-5 w-5" />
                                    </Button>
                                </form>

                                {/* ★修正: 編集ダイアログに必要なPropsを渡す */}
                                <EditEventDialog
                                    event={event}
                                    teamConfig={(event.teams as any).event_type_config}
                                    locationTemplates={locTemplates}
                                    descriptionTemplates={descTemplates}
                                />
                            </div>
                        )}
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
                                <p className="whitespace-pre-wrap leading-relaxed text-gray-700">
                                    {event.description}
                                </p>
                            </div>
                        )}
                    </div>
                </CardContent>
            </Card>

            <AttendanceList
                eventId={id}
                members={members}
                attendances={attendances || []}
                isManager={isManager}
            />

        </div>
    );
}