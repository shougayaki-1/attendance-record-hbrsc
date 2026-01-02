"use client";

import { useState } from "react";
import Link from "next/link";
import { Calendar } from "@/components/ui/calendar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CalendarDays, List, MapPin, Clock, CheckCircle2, AlertCircle } from "lucide-react";
import { formatJst, isSameDayJst, toJstDate } from "@/lib/date-utils";
import { ja } from "date-fns/locale";
import { format as fnsFormat } from "date-fns";
import { EventWithTeam } from "@/types/app";

export type EventWithMyAttendance = EventWithTeam & {
    myAttendance?: {
        required: number;
        completed: number;
    };
};

type Props = {
    events: EventWithMyAttendance[];
    calendarEvents?: Partial<EventWithTeam>[];
    teams: { id: string; name: string }[];
    isTeamContext?: boolean;
};

export function EventsClient({ events, calendarEvents = [], teams, isTeamContext = false }: Props) {
    const [filterTeamId, setFilterTeamId] = useState<string>("all");
    const [viewMode, setViewMode] = useState<"list" | "calendar">("list");
    const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());

    const filteredEvents = events.filter(e => filterTeamId === "all" || e.team_id === filterTeamId);

    const eventDays = (calendarEvents.length > 0 ? calendarEvents : events)
        .filter(e => e.start_at && (filterTeamId === "all" || e.team_id === filterTeamId))
        .map(e => toJstDate(e.start_at!));

    const selectedDayEvents = filteredEvents.filter(e => isSameDayJst(e.start_at, selectedDate));

    const EventCard = ({ event }: { event: EventWithMyAttendance }) => {
        let statusBadge = null;
        if (event.myAttendance && event.myAttendance.required > 0) {
            const { required, completed } = event.myAttendance;
            if (completed >= required) {
                statusBadge = (
                    <Badge className="bg-green-100 text-green-700 hover:bg-green-100 border-green-200 gap-1 pl-1 pr-2 h-5 text-[10px]">
                        <CheckCircle2 className="h-3 w-3" />
                        回答済
                    </Badge>
                );
            } else {
                statusBadge = (
                    <Badge variant="outline" className="bg-white text-red-600 border-red-500 hover:bg-red-50 gap-1 pl-1 pr-2 h-5 text-[10px] font-bold">
                        <AlertCircle className="h-3 w-3" />
                        未回答 ({completed}/{required})
                    </Badge>
                );
            }
        }

        return (
            <Link href={`/events/${event.id}`} className="block w-full">
                <Card className="hover:shadow-md transition active:scale-[0.99] border-slate-100 rounded-xl overflow-hidden">
                    <CardContent className="p-4 flex gap-4 items-center">
                        <div className="flex-shrink-0 flex flex-col items-center justify-center bg-primary-light rounded-lg w-14 h-14 text-primary border border-blue-100">
                            <span className="text-sm font-bold">{formatJst(event.start_at, "M/d")}</span>
                            <span className="text-xs">{formatJst(event.start_at, "E")}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="flex justify-between items-start mb-1">
                                <h3 className="font-bold text-base text-slate-800 truncate">{event.title}</h3>
                                <div className="flex items-center gap-2 ml-2 flex-shrink-0">
                                    {statusBadge}
                                    {!isTeamContext && event.teams && (
                                        <Badge variant="outline" className="text-[10px] whitespace-nowrap">{event.teams.name}</Badge>
                                    )}
                                </div>
                            </div>
                            <div className="text-xs text-slate-500 flex flex-col gap-1">
                                <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{formatJst(event.start_at, "HH:mm")}</span>
                                {event.location && <span className="flex items-center gap-1 truncate"><MapPin className="h-3 w-3" />{event.location}</span>}
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </Link>
        );
    };

    return (
        <div className="space-y-6 pb-20">
            {/* ★修正: flex-wrapを追加し、レスポンシブに対応 */}
            <div className="flex flex-wrap justify-between items-center gap-4 bg-white p-4 rounded-2xl border shadow-soft sticky top-0 z-10">
                {!isTeamContext && (
                    <Select value={filterTeamId} onValueChange={setFilterTeamId}>
                        <SelectTrigger className="w-full sm:w-[200px] rounded-xl"><SelectValue placeholder="全てのチーム" /></SelectTrigger>
                        <SelectContent><SelectItem value="all">全てのチーム</SelectItem>{teams.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
                    </Select>
                )}
                {/* チームコンテキストの場合はスペーサーとして機能させるか、左寄せにする */}
                {isTeamContext && <div />}

                <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as "list" | "calendar")} className="w-full sm:w-auto">
                    <TabsList className="grid grid-cols-2 w-full"><TabsTrigger value="list"><List size={16} className="mr-2" />リスト</TabsTrigger><TabsTrigger value="calendar"><CalendarDays size={16} className="mr-2" />カレンダー</TabsTrigger></TabsList>
                </Tabs>
            </div>

            {viewMode === "list" ? (
                <div className="space-y-3">{filteredEvents.length > 0 ? filteredEvents.map(e => <EventCard key={e.id} event={e} />) : <div className="text-center py-10 text-slate-400">予定はありません</div>}</div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <Calendar mode="single" selected={selectedDate} onSelect={setSelectedDate} locale={ja} className="bg-white p-4 rounded-2xl border w-full" modifiers={{ hasEvent: eventDays }} modifiersClassNames={{ hasEvent: "bg-primary-light text-primary font-bold rounded-full" }} />
                    <div className="space-y-4">
                        <h3 className="font-bold text-lg border-b pb-2">{selectedDate ? fnsFormat(selectedDate, "M月d日 (E)", { locale: ja }) : "日付を選択"}</h3>
                        <div className="space-y-3">{selectedDayEvents.map(e => <EventCard key={e.id} event={e} />)}</div>
                    </div>
                </div>
            )}
        </div>
    );
}