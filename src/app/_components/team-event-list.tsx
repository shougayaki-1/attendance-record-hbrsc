import Link from "next/link";
import { createClient } from "@/utils/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CalendarDays, Clock } from "lucide-react";
import { formatJst, shouldHideTime } from "@/lib/date-utils";
import { Role, hasRole } from "@/lib/permissions";
import { EventWithTeam } from "@/types/app";

type Props = {
    teamId: string;
    teamName: string;
    logoUrl: string | null;
    userRole: Role;
};

export async function TeamEventList({ teamId, teamName, logoUrl, userRole }: Props) {
    const supabase = await createClient();
    const now = new Date();

    const { data: rawEvents } = await supabase
        .from("events")
        .select("id, title, start_at, end_at, location, scheduled_at, attendances(status)") // end_at追加
        .eq("team_id", teamId)
        .gte("start_at", new Date().toISOString())
        .order("start_at", { ascending: true })
        .limit(20);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const events: EventWithTeam[] = (rawEvents || []).map((e: any) => ({
        ...e,
        teams: { name: teamName, logo_url: logoUrl },
        attendances: e.attendances || []
    })).filter((e) => {
        if (hasRole(userRole, 'manager')) return true;
        if (!e.scheduled_at) return true;
        return new Date(e.scheduled_at) <= now;
    }).slice(0, 10);

    return (
        <Card className="lg:col-span-2 border-0 shadow-soft rounded-3xl overflow-hidden bg-white">
            <CardHeader className="border-b bg-slate-50/50 px-5 py-4">
                <CardTitle className="text-lg font-bold flex items-center gap-2">
                    <CalendarDays className="h-5 w-5 text-primary" /> 次の予定
                </CardTitle>
            </CardHeader>
            <CardContent className="p-4 md:p-6">
                {events.length > 0 ? (
                    <div className="space-y-4">
                        {events.map((event) => {
                            // ★追加: 時間非表示判定
                            const hideTime = shouldHideTime(event.start_at, event.end_at);

                            return (
                                <Link href={`/events/${event.id}`} key={event.id} className="flex gap-3 p-3 border-b bg-white hover:bg-slate-50">
                                    <div className="w-14 h-14 bg-primary-light rounded-xl flex flex-col items-center justify-center text-primary flex-shrink-0 border border-blue-100">
                                        <span className="text-sm font-bold leading-none">{formatJst(event.start_at, "M/d")}</span>
                                        <span className="text-[10px] font-bold opacity-70">{formatJst(event.start_at, "E")}</span>
                                    </div>
                                    <div className="flex-1 min-w-0 flex flex-col justify-center">
                                        <div className="flex items-center gap-2 mb-1">
                                            <h3 className="font-bold text-slate-800 truncate">{event.title}</h3>
                                            {event.scheduled_at && new Date(event.scheduled_at) > now && (
                                                <Badge variant="outline" className="text-[8px] h-4 bg-orange-50 text-orange-600 border-orange-200">予約済</Badge>
                                            )}
                                        </div>
                                        <div className="text-xs text-slate-400 flex items-center gap-2">
                                            {/* ★修正: 時間表示制御 */}
                                            {!hideTime && (
                                                <span className="flex items-center gap-1 font-bold text-slate-500">
                                                    <Clock size={12} />{formatJst(event.start_at, "HH:mm")}
                                                </span>
                                            )}
                                            {event.location && <span className="truncate">📍 {event.location}</span>}
                                        </div>
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                ) : (
                    <div className="p-20 text-center text-slate-400 font-bold border-2 border-dashed rounded-[2rem]">
                        予定はありません
                    </div>
                )}
            </CardContent>
        </Card>
    );
}