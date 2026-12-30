"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { Calendar } from "@/components/ui/calendar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CalendarDays, List, ChevronRight } from "lucide-react";
import { formatJst, isSameDayJst, toJstDate, shouldHideTime } from "@/lib/date-utils";
import { ja } from "date-fns/locale";
import { format as fnsFormat, parseISO } from "date-fns";
import { useListState } from "@/features/attendance-navigation/use-list-state";
import { detailHref } from "@/features/attendance-navigation/navigation";
import { EventWithTeam, EventWithMyAttendance } from "@/types/app";

type Props = {
    events: EventWithMyAttendance[];
    calendarEvents?: Partial<EventWithTeam>[];
    teams: { id: string; name: string }[];
    isTeamContext?: boolean;
};

export function EventsClient({ events, calendarEvents = [], teams, isTeamContext = false }: Props) {
    const {pathname,state,query,update}=useListState(teams.map(t=>t.id));
    const filterTeamId = state.team;
    const viewMode = state.view;
    const selectedDate = parseISO(state.date);

    const [optimisticEvents, setOptimisticEvents] = useState<EventWithMyAttendance[]>([]);

    useEffect(() => {
        const handleAdd = (e: CustomEvent<EventWithMyAttendance>) => {
            setOptimisticEvents((prev) => [e.detail, ...prev]);
        };
        const handleRemove = (e: CustomEvent<string>) => {
            setOptimisticEvents((prev) => prev.filter(item => item.id !== e.detail));
        };

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        window.addEventListener('OPTIMISTIC_EVENT_ADD' as any, handleAdd as any);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        window.addEventListener('OPTIMISTIC_EVENT_REMOVE' as any, handleRemove as any);

        return () => {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            window.removeEventListener('OPTIMISTIC_EVENT_ADD' as any, handleAdd as any);
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            window.removeEventListener('OPTIMISTIC_EVENT_REMOVE' as any, handleRemove as any);
        };
    }, []);

    useEffect(() => {
        setOptimisticEvents((prev) => {
            if (prev.length === 0) return prev;
            return [];
        });
    }, [events]);

    const mergedEvents = useMemo(() => {
        return [...optimisticEvents, ...events];
    }, [events, optimisticEvents]);

    const filteredEvents = mergedEvents.filter(e => filterTeamId === "all" || e.team_id === filterTeamId);

    const eventDays = (calendarEvents.length > 0 ? calendarEvents : mergedEvents)
        .filter(e => e.start_at && (filterTeamId === "all" || e.team_id === filterTeamId))
        .map(e => toJstDate(e.start_at!));

    const selectedDayEvents = filteredEvents.filter(e => isSameDayJst(e.start_at, selectedDate));

    const EventCard = ({event}:{event:EventWithMyAttendance}) => {
        const isOptimistic=event.id.startsWith('temp-');
        const hideTime=shouldHideTime(event.start_at,event.end_at);
        const status=event.myAttendance && event.myAttendance.required>0 ? (event.myAttendance.completed>=event.myAttendance.required?'回答済み':`未回答 ${event.myAttendance.required-event.myAttendance.completed}人`) : null;
        const content=<><div className="min-w-0 space-y-1"><div className="text-sm text-slate-600">{formatJst(event.start_at,'M/d(E)')}{!hideTime && ` ${formatJst(event.start_at,'HH:mm')}`}{!isTeamContext&&event.teams&&` · ${event.teams.name}`}</div><div className="break-words font-medium">{event.title}</div>{event.location&&<div className="break-words text-sm text-slate-600">{event.location}</div>}</div><div className="flex shrink-0 items-center gap-2 text-sm text-slate-700">{isOptimistic?'作成中':status}<ChevronRight className="size-4" aria-hidden/></div></>;
        const cls="flex min-h-14 flex-wrap items-center justify-between gap-2 rounded-md px-3 py-3 hover:bg-slate-50 border-b last:border-b-0";
        return isOptimistic?<div className={cls}>{content}</div>:<Link className={cls} href={detailHref(event.id,'/events',pathname,query)}>{content}</Link>;
    };

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-2 py-2">
                {!isTeamContext && teams.length>1 && (
                    <Select value={filterTeamId} onValueChange={team=>update({team})}>
                        <SelectTrigger className="w-full sm:w-[200px] rounded-xl"><SelectValue placeholder="全てのチーム" /></SelectTrigger>
                        <SelectContent><SelectItem value="all">全てのチーム</SelectItem>{teams.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
                    </Select>
                )}
                {isTeamContext && <div />}

                <Tabs value={viewMode} onValueChange={(v) => update({view:v as "list" | "calendar"})} className="w-full sm:w-auto">
                    <TabsList className="grid grid-cols-2 w-full"><TabsTrigger value="list"><List size={16} className="mr-2" />一覧</TabsTrigger><TabsTrigger value="calendar"><CalendarDays size={16} className="mr-2" />カレンダー</TabsTrigger></TabsList>
                </Tabs>
            </div>

            {viewMode === "list" ? (
                <div className="overflow-hidden rounded-lg border bg-white">{filteredEvents.length > 0 ? filteredEvents.map(e => <EventCard key={e.id} event={e} />) : <div className="text-center py-10 text-slate-400">予定はありません</div>}</div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <Calendar mode="single" selected={selectedDate} onSelect={date=>date&&update({date:fnsFormat(date,"yyyy-MM-dd")})} month={selectedDate} onMonthChange={date=>update({date:fnsFormat(date,"yyyy-MM-dd")})} locale={ja} className="bg-white p-4 rounded-2xl border w-full" modifiers={{ hasEvent: eventDays }} modifiersClassNames={{ hasEvent: "bg-primary-light text-primary font-bold rounded-full" }} />
                    <div className="space-y-4">
                        <h3 className="font-bold text-lg border-b pb-2">{selectedDate ? fnsFormat(selectedDate, "M月d日 (E)", { locale: ja }) : "日付を選択"}</h3>
                        <div className="overflow-hidden rounded-lg border bg-white">{selectedDayEvents.map(e => <EventCard key={e.id} event={e} />)}</div>
                    </div>
                </div>
            )}
        </div>
    );
}