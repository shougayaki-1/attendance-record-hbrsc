"use client";

import { useState, useEffect, useMemo, memo } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
const Calendar = dynamic(()=>import("@/components/ui/calendar").then(m=>m.Calendar),{loading:()=> <div role="status" className="min-h-48 border rounded-lg p-4 text-sm">カレンダーを準備中…</div>});
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CalendarDays, List, ChevronRight } from "lucide-react";
import { formatJst, shouldHideTime } from "@/lib/date-utils";
import { ja } from "date-fns/locale";
import { format as fnsFormat, parseISO } from "date-fns";
import { useListState } from "@/features/attendance-navigation/use-list-state";
import { mergeDisplayRows,dateKeys,calendarDateKey } from "@/features/attendance-navigation/presentation";
import { detailHref } from "@/features/attendance-navigation/navigation";
import type { ReadResult,ScheduleRead,ScheduleReadRequest } from "@/lib/attendance-next/data-port";
import { useNextPages, type NextPageLoader } from "@/features/attendance-navigation/next-pages";
import { nextScheduleRows } from "@/features/attendance-navigation/next-schedule-display";
import type { EventWithMyAttendance } from "@/types/app";
import { projectScheduleRows, type ProductScheduleRow, type ProductCalendarMarker } from "@/features/attendance-integration/product-schedule-display";

type Props = {
    events: ProductScheduleRow[];
    calendarEvents?: ProductCalendarMarker[];
    teams: { id: string; name: string }[];
    isTeamContext?: boolean;
    /** Future source must be selected and supplied by the ordinary server boundary. */
    nextSchedule?:ReadResult<ScheduleRead>;
    nextSchedulePages?: Pick<ScheduleReadRequest, "from" | "until"> & {loadMore: NextPageLoader<ScheduleRead>};
};

const EventCard=memo(function EventCard({event,isTeamContext,href}:{event:ProductScheduleRow;isTeamContext:boolean;href?:string}) {
        const isOptimistic=event.id.startsWith('temp-');
        const hideTime=shouldHideTime(event.start_at,event.end_at);
        const status=event.myAttendance ? (event.myAttendance.required>0?(event.myAttendance.completed>=event.myAttendance.required?'回答済み':`未回答 ${event.myAttendance.required-event.myAttendance.completed}人`):'回答対象なし') : null;
        const displayStatus=event.responseSummary?`回答 ${event.responseSummary.answered}/${event.responseSummary.target}人`:status;
        const content=<><div className="min-w-0 space-y-1"><div className="text-sm text-slate-600">{formatJst(event.start_at,'M/d(E)')}{!hideTime && ` ${formatJst(event.start_at,'HH:mm')}`}{!isTeamContext&&event.teams&&` · ${event.teams.name}`}</div><div className="break-words font-medium">{event.title}</div>{event.location&&<div className="break-words text-sm text-slate-600">{event.location}</div>}</div><div className="flex shrink-0 items-center gap-2 text-sm text-slate-700">{isOptimistic?'作成中':displayStatus}{href&&<ChevronRight className="size-4" aria-hidden/>}</div></>;
        const cls="flex min-h-14 flex-wrap items-center justify-between gap-2 rounded-md px-3 py-3 border-b last:border-b-0"+(href?" hover:bg-slate-50":"");
        return isOptimistic||!href?<div className={cls}>{content}</div>:<Link className={cls} href={href} prefetch={false}>{content}</Link>;
});

export function EventsClient({ events, calendarEvents = [], teams, isTeamContext = false,nextSchedule: firstSchedule, nextSchedulePages }: Props) {
    const {pathname,state,query,update}=useListState(teams.map(t=>t.id));
    const filterTeamId = state.team;
    const viewMode = state.view;
    const selectedDate = parseISO(state.date);
    const pages = useNextPages(firstSchedule, nextSchedulePages?.loadMore, filterTeamId, nextSchedulePages);
    const nextSchedule = pages.result;

    const [optimisticEvents, setOptimisticEvents] = useState<ProductScheduleRow[]>([]);

    useEffect(() => {
        const handleAdd = (e: CustomEvent<EventWithMyAttendance>) => {
            setOptimisticEvents((prev) => [...projectScheduleRows([e.detail]), ...prev]);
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

    const supplied=useMemo(()=>nextSchedule?nextScheduleRows(nextSchedule):events,[events,nextSchedule]);
    const mergedEvents = useMemo(() => {
        return nextSchedule?(supplied??[]):mergeDisplayRows(optimisticEvents,supplied??[]);
    }, [supplied, optimisticEvents,nextSchedule]);

    const filteredEvents = useMemo(()=>mergedEvents.filter(e => filterTeamId === "all" || e.team_id === filterTeamId),[mergedEvents,filterTeamId]);

    const calendarMarkers=useMemo(()=>dateKeys((!nextSchedule&&calendarEvents.length>0?calendarEvents:mergedEvents)
      .filter(e=>filterTeamId==="all"||e.team_id===filterTeamId).map(e=>e.start_at)),[calendarEvents,mergedEvents,filterTeamId,nextSchedule]);
    const eventDays=useMemo(()=>Array.from(calendarMarkers).map(key=>parseISO(key)),[calendarMarkers]);
    const selectedDayEvents=useMemo(()=>filteredEvents.filter(e=>calendarDateKey(e.start_at)===state.date),[filteredEvents,state.date]);
    const calendarHasUnloaded=calendarMarkers.has(state.date)&&selectedDayEvents.length===0;
    if(nextSchedule&&nextSchedule.state!=='ready')return <p role="status" className="p-4 text-sm">予定の取得を確認できません。</p>;
    const suppliedTeam = nextSchedule && teams.find(team => team.id === nextSchedule.value.teamId);
    const otherTeam = nextSchedule && ((teams.length > 0 && !suppliedTeam) ||
        (filterTeamId !== "all" && nextSchedule.value.teamId !== filterTeamId));
    const cursor = nextSchedule?.value.nextCursor;
    const renderEvent = (event: ProductScheduleRow) => <EventCard key={event.id} event={event} isTeamContext={isTeamContext}
        href={nextSchedule ? undefined : detailHref(event.id,'/events',pathname,query)}/>;
    return (
        <div className="space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-2 py-2">
                {!isTeamContext && teams.length>1 && (
                    <Select value={filterTeamId} onValueChange={team=>update({team})}>
                        <SelectTrigger aria-label="表示するチーム" className="w-full sm:w-[200px] rounded-md min-h-11"><SelectValue placeholder="全てのチーム" /></SelectTrigger>
                        <SelectContent><SelectItem value="all">全てのチーム</SelectItem>{teams.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
                    </Select>
                )}
                {isTeamContext && <div />}

                <Tabs value={viewMode} onValueChange={(v) => update({view:v as "list" | "calendar"})} className="w-full sm:w-auto">
                    <TabsList className="grid grid-cols-2 w-full"><TabsTrigger value="list"><List size={16} className="mr-2" />一覧</TabsTrigger><TabsTrigger value="calendar"><CalendarDays size={16} className="mr-2" />カレンダー</TabsTrigger></TabsList>
                </Tabs>
            </div>

            {suppliedTeam && filterTeamId === "all" && teams.length > 1 &&
                <p className="text-sm text-slate-600">{suppliedTeam.name}の予定のみ表示しています。</p>}
            {otherTeam ? <p role="status">このチームの予定はまだ取得できていません。</p> : viewMode === "list" ? (
                <div className="overflow-hidden rounded-lg border bg-white">{filteredEvents.length > 0 ? filteredEvents.map(renderEvent) : <div className="text-center p-4 text-sm text-slate-600">現在の一覧ページに該当する予定はありません</div>}</div>
            ) : (
                <div className="grid min-w-0 grid-cols-1 lg:grid-cols-2 gap-4">
                    <Calendar mode="single" selected={selectedDate} onSelect={date=>date&&update({date:fnsFormat(date,"yyyy-MM-dd")})} month={selectedDate} onMonthChange={date=>update({date:fnsFormat(date,"yyyy-MM-dd")})} locale={ja} className="bg-white p-2 rounded-lg border w-full min-w-0" modifiers={{ hasEvent: eventDays }} modifiersClassNames={{ hasEvent: "bg-primary-light text-primary font-bold rounded-full" }} />
                    <div className="space-y-4">
                        <h3 className="font-bold text-lg border-b pb-2">{selectedDate ? fnsFormat(selectedDate, "M月d日 (E)", { locale: ja }) : "日付を選択"}</h3>
                        <div className="overflow-hidden rounded-lg border bg-white">{selectedDayEvents.length?selectedDayEvents.map(renderEvent):<p className="p-4 text-sm text-slate-600">{cursor?"この日の予定はまだすべて確認できていません。":calendarHasUnloaded?"この日には予定があります。現在の一覧ページでは詳細を読み込んでいません。前後のページをご確認ください。":"現在の表示範囲に、この日の予定はありません。"}</p>}</div>
                    </div>
                </div>
            )}
            {!otherTeam && cursor && <div className="flex flex-wrap items-center gap-2 text-sm">
                {pages.failed ? <p role="alert">予定の続きを確認できませんでした。取得済みの範囲を表示しています。</p> :
                    <p role="status" className="text-slate-600">続きがあります。取得済みの範囲を表示しています。</p>}
                {pages.onLoadMore && <button type="button" className="min-h-11 rounded border px-3 py-2" disabled={pages.loading}
                    onClick={()=>pages.onLoadMore?.(cursor)}>{pages.loading?"読み込み中…":pages.failed?"再試行":"次を表示"}</button>}
            </div>}
        </div>
    );
}
