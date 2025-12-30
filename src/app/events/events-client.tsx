"use client";

import { useState } from "react";
import Link from "next/link"; // ★追加
import { format, isSameDay, parseISO } from "date-fns";
import { ja } from "date-fns/locale";
import { Calendar } from "@/components/ui/calendar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CalendarDays, List, MapPin, Clock } from "lucide-react";

type EventType = {
    id: string;
    title: string;
    start_at: string;
    location: string | null;
    description: string | null;
    team_id: string;
    teams: { name: string };
};

type Props = {
    events: EventType[];
    teams: { id: string; name: string }[];
};

export function EventsClient({ events, teams }: Props) {
    const [filterTeamId, setFilterTeamId] = useState<string>("all");
    const [viewMode, setViewMode] = useState<"list" | "calendar">("list");
    const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());

    // 1. チームでフィルタリング
    const filteredEvents = events.filter((event) => {
        if (filterTeamId === "all") return true;
        return event.team_id === filterTeamId;
    });

    // 2. カレンダー表示用に「イベントがある日」の配列を作成
    const eventDays = filteredEvents.map((e) => parseISO(e.start_at));

    // 3. カレンダーで選択された日のイベント
    const selectedDayEvents = filteredEvents.filter((event) => {
        if (!selectedDate) return false;
        return isSameDay(parseISO(event.start_at), selectedDate);
    });

    // イベントカード部品 (Linkでラップして直接遷移)
    const EventCard = ({ event }: { event: EventType }) => (
        <Link href={`/events/${event.id}`} className="block">
            <Card className="hover:shadow-md transition active:scale-[0.99] duration-200">
                <CardContent className="p-4 flex gap-4 items-center">
                    <div className="flex-shrink-0 flex flex-col items-center justify-center bg-slate-100 rounded-md w-14 h-14 text-slate-600">
                        <span className="text-sm font-bold">{format(parseISO(event.start_at), "M/d")}</span>
                        <span className="text-xs">{format(parseISO(event.start_at), "E", { locale: ja })}</span>
                    </div>

                    <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-start mb-1">
                            <h3 className="font-bold text-base text-gray-800 truncate">{event.title}</h3>
                            <Badge variant="outline" className="text-[10px] font-normal flex-shrink-0 ml-2">
                                {event.teams.name}
                            </Badge>
                        </div>
                        <div className="text-xs text-gray-500 flex items-center gap-3">
                            <span className="flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {format(parseISO(event.start_at), "HH:mm")}
                            </span>
                            {event.location && (
                                <span className="flex items-center gap-1 truncate">
                                    <MapPin className="h-3 w-3" /> {event.location}
                                </span>
                            )}
                        </div>
                    </div>
                </CardContent>
            </Card>
        </Link>
    );

    return (
        <div className="space-y-6 pb-20">
            {/* コントロールバー */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 rounded-lg border shadow-sm sticky top-0 z-10">
                <div className="w-full sm:w-[200px]">
                    <Select value={filterTeamId} onValueChange={setFilterTeamId}>
                        <SelectTrigger>
                            <SelectValue placeholder="全てのチーム" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">全てのチーム</SelectItem>
                            {teams.map((team) => (
                                <SelectItem key={team.id} value={team.id}>
                                    {team.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>

                <Tabs value={viewMode} onValueChange={(v: string) => setViewMode(v as "list" | "calendar")}>
                    <TabsList>
                        <TabsTrigger value="list" className="flex items-center gap-2">
                            <List className="h-4 w-4" /> <span className="hidden sm:inline">リスト</span>
                        </TabsTrigger>
                        <TabsTrigger value="calendar" className="flex items-center gap-2">
                            <CalendarDays className="h-4 w-4" /> <span className="hidden sm:inline">カレンダー</span>
                        </TabsTrigger>
                    </TabsList>
                </Tabs>
            </div>

            {/* メインコンテンツ */}
            {viewMode === "list" ? (
                <div className="space-y-3">
                    {filteredEvents.length > 0 ? (
                        filteredEvents.map((event) => (
                            <EventCard key={event.id} event={event} />
                        ))
                    ) : (
                        <div className="text-center py-10 text-gray-400 border border-dashed rounded-lg">
                            イベントはありません
                        </div>
                    )}
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="bg-white p-4 rounded-lg border shadow-sm flex justify-center h-fit">
                        <Calendar
                            mode="single"
                            selected={selectedDate}
                            onSelect={setSelectedDate}
                            locale={ja}
                            className="rounded-md border"
                            modifiers={{ hasEvent: eventDays }}
                            modifiersClassNames={{
                                hasEvent: "font-bold text-blue-600 underline decoration-blue-400 underline-offset-4"
                            }}
                        />
                    </div>

                    <div className="space-y-4">
                        <h3 className="font-bold text-lg border-b pb-2 text-gray-700">
                            {selectedDate ? format(selectedDate, "M月d日 (E)", { locale: ja }) : "日付を選択"} の予定
                        </h3>
                        {selectedDayEvents.length > 0 ? (
                            <div className="space-y-3">
                                {selectedDayEvents.map((event) => (
                                    <EventCard key={event.id} event={event} />
                                ))}
                            </div>
                        ) : (
                            <p className="text-gray-400 text-sm py-4">
                                この日の予定はありません。
                            </p>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}