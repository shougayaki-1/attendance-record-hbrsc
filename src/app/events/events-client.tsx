"use client";

import { useState } from "react";
import Link from "next/link";
import { format, isSameDay, parseISO } from "date-fns";
import { ja } from "date-fns/locale";
import { Calendar } from "@/components/ui/calendar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CalendarDays, List, MapPin, Clock, Users } from "lucide-react";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";

// 型定義
type EventType = {
    id: string;
    title: string;
    start_at: string;
    location: string | null;
    description: string | null;
    team_id: string;
    teams: { name: string; logo_url?: string | null };
    attendances: { status: string }[];
};

type Props = {
    events: EventType[];
    calendarEvents?: { id: string; start_at: string; team_id: string }[]; // ★追加: マーカー用軽量データ
    teams: { id: string; name: string }[];
    isTeamContext?: boolean;
};

export function EventsClient({ events, calendarEvents = [], teams, isTeamContext = false }: Props) {
    const [filterTeamId, setFilterTeamId] = useState<string>("all");
    const [viewMode, setViewMode] = useState<"list" | "calendar">("list");
    const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());

    // リスト表示用（ページネーションされたデータ）
    const filteredEvents = events.filter((event) => {
        if (filterTeamId === "all") return true;
        return event.team_id === filterTeamId;
    });

    // ★修正: カレンダーのドット表示用（全期間データを使用）
    // リスト表示用のeventsではなく、calendarEventsを使ってドットを計算する
    const markerEvents = (calendarEvents.length > 0 ? calendarEvents : events).filter((event) => {
        if (filterTeamId === "all") return true;
        return event.team_id === filterTeamId;
    });

    const eventDays = markerEvents.map((e) => parseISO(e.start_at));

    // 選択された日のイベント（ここだけは詳細データが必要なので filteredEvents から探す）
    // ※注意: filteredEventsはページネーションされているため、選択日がページ外だと表示されない制限はある。
    // カレンダーモードで完璧にするには、月変更時にAPIを叩く等の大規模改修が必要だが、
    // まずは「ドットが出る」ことで予定の有無がわかるようにするのが最優先。
    const selectedDayEvents = filteredEvents.filter((event) => {
        if (!selectedDate) return false;
        return isSameDay(parseISO(event.start_at), selectedDate);
    });

    const EventCard = ({ event }: { event: EventType }) => {
        // anyキャストで対応
        const presentCount = event.attendances ? event.attendances.filter((a: any) => a.status === 'present').length : 0;

        return (
            <Link href={`/events/${event.id}`} className="block w-full">
                <Card className="hover:shadow-md transition active:scale-[0.99] duration-200 border-slate-100 shadow-sm rounded-xl overflow-hidden">
                    <CardContent className="p-4 flex gap-4 items-center">
                        <div className="flex-shrink-0 flex flex-col items-center justify-center bg-primary-light rounded-lg w-14 h-14 text-primary border border-blue-100">
                            <span className="text-sm font-bold">{format(parseISO(event.start_at), "M/d")}</span>
                            <span className="text-xs">{format(parseISO(event.start_at), "E", { locale: ja })}</span>
                        </div>

                        <div className="flex-1 min-w-0">
                            <div className="flex justify-between items-start mb-1 gap-2">
                                <h3 className="font-bold text-base text-slate-800 truncate">{event.title}</h3>
                                {!isTeamContext && (
                                    <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                                        <Avatar className="h-5 w-5 border border-slate-100">
                                            <AvatarImage src={event.teams.logo_url || ""} />
                                            <AvatarFallback className="text-[8px] bg-slate-200">{event.teams.name[0]}</AvatarFallback>
                                        </Avatar>
                                        <Badge variant="outline" className="text-[10px] font-normal bg-white whitespace-nowrap">
                                            {event.teams.name}
                                        </Badge>
                                    </div>
                                )}
                            </div>
                            <div className="flex justify-between items-end">
                                <div className="text-xs text-slate-500 flex flex-col gap-1 min-w-0 flex-1">
                                    <span className="flex items-center gap-1">
                                        <Clock className="h-3 w-3 flex-shrink-0" />
                                        {format(parseISO(event.start_at), "HH:mm")}
                                    </span>
                                    {event.location && (
                                        <span className="flex items-center gap-1 truncate max-w-full">
                                            <MapPin className="h-3 w-3 flex-shrink-0" />
                                            <span className="truncate">{event.location}</span>
                                        </span>
                                    )}
                                </div>
                                <div className="flex items-center gap-1 text-xs text-slate-500 bg-slate-50 px-2 py-1 rounded-md ml-2 flex-shrink-0">
                                    <Users className="h-3 w-3" />
                                    <span>{presentCount}</span>
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </Link>
        );
    };

    return (
        <div className="space-y-6 pb-20">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 rounded-2xl border border-slate-100 shadow-soft sticky top-0 z-10 w-full">
                {!isTeamContext ? (
                    <div className="w-full sm:w-[200px]">
                        <Select value={filterTeamId} onValueChange={setFilterTeamId}>
                            <SelectTrigger className="rounded-xl border-slate-200 w-full"><SelectValue placeholder="全てのチーム" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">全てのチーム</SelectItem>
                                {teams.map((team) => (<SelectItem key={team.id} value={team.id}>{team.name}</SelectItem>))}
                            </SelectContent>
                        </Select>
                    </div>
                ) : (
                    <div className="text-lg font-bold text-slate-700 font-poppins">SCHEDULE</div>
                )}

                <Tabs value={viewMode} onValueChange={(v: string) => setViewMode(v as "list" | "calendar")} className="w-full sm:w-auto">
                    <TabsList className="bg-slate-100 rounded-xl w-full sm:w-auto grid grid-cols-2 sm:flex">
                        <TabsTrigger value="list" className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm flex items-center gap-2 justify-center"><List className="h-4 w-4" /> <span className="">リスト</span></TabsTrigger>
                        <TabsTrigger value="calendar" className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm flex items-center gap-2 justify-center"><CalendarDays className="h-4 w-4" /> <span className="">カレンダー</span></TabsTrigger>
                    </TabsList>
                </Tabs>
            </div>

            {viewMode === "list" ? (
                <div className="space-y-3">
                    {filteredEvents.length > 0 ? (
                        filteredEvents.map((event) => <EventCard key={event.id} event={event} />)
                    ) : (
                        <div className="text-center py-10 text-gray-400 border border-dashed rounded-xl bg-slate-50">イベントはありません</div>
                    )}
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full">
                    <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-soft flex justify-center h-fit w-full overflow-hidden">
                        <Calendar
                            mode="single"
                            selected={selectedDate}
                            onSelect={setSelectedDate}
                            locale={ja}
                            className="rounded-xl w-full"
                            modifiers={{ hasEvent: eventDays }}
                            modifiersClassNames={{ hasEvent: "bg-primary-light text-primary font-bold rounded-full" }}
                        />
                    </div>
                    <div className="space-y-4">
                        <h3 className="font-bold text-lg border-b pb-2 text-slate-700">
                            {selectedDate ? format(selectedDate, "M月d日 (E)", { locale: ja }) : "日付を選択"} の予定
                        </h3>
                        {selectedDayEvents.length > 0 ? (
                            <div className="space-y-3">
                                {selectedDayEvents.map((event) => <EventCard key={event.id} event={event} />)}
                            </div>
                        ) : (
                            <p className="text-slate-400 text-sm py-4">この日の予定はありません（またはリストのページ外です）。</p>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}