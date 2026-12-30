"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { formatJst, shouldHideTime } from "@/lib/date-utils";
import { AttendanceToggle } from "@/components/attendance-toggle";
import { EventWithTeam, EventWithMyAttendance } from "@/types/app";

type Props = {
    events: EventWithTeam[];
    currentUserId: string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    familyMembers: any[];
};

export function DashboardEventsClient({ events: initialEvents, currentUserId: _currentUserId, familyMembers }: Props) {
    const [optimisticEvents, setOptimisticEvents] = useState<EventWithTeam[]>([]);

    useEffect(() => {
        const handleAdd = (e: CustomEvent<EventWithMyAttendance>) => {
            const now = new Date();
            now.setHours(0, 0, 0, 0);
            if (new Date(e.detail.start_at) >= now) {
                setOptimisticEvents((prev) => [e.detail, ...prev]);
            }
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
        setOptimisticEvents([]);
    }, [initialEvents]);

    const now = new Date();
    const targetRows = (event:EventWithTeam) => familyMembers.filter(child=>{
        if(child.team_id!==event.team_id) return false;
        if(!event.target_grad_years?.length && !event.target_group_ids?.length) return true;
        return Boolean(event.target_grad_years?.includes(child.graduation_year||0) || child.group_members?.some((gm:{group_id:string})=>event.target_group_ids?.includes(gm.group_id)));
    });
    const canAnswer = (event:EventWithTeam) => (!event.response_deadline || new Date(event.response_deadline)>=now || event.allow_late_answer) && (!event.scheduled_at || new Date(event.scheduled_at)<=now);
    const pendingRows=(event:EventWithTeam)=>event.id.startsWith('temp-') || !canAnswer(event)?[]:targetRows(event).filter(child=>!event.attendances?.some(a=>a.member_id===child.id&&a.status&&a.status!=='undecided'));
    const displayEvents=[...optimisticEvents,...initialEvents].sort((a,b)=>new Date(a.start_at).valueOf()-new Date(b.start_at).valueOf());
    const pending=displayEvents.filter(e=>pendingRows(e).length>0);
    const upcoming=displayEvents.filter(e=>pendingRows(e).length===0);
    if (!displayEvents.length) return <p className="rounded-lg border bg-white p-4 text-sm text-slate-600">表示する予定はありません。</p>;
    const row=(event:EventWithTeam, includeAnswer:boolean)=>{
        const optimistic=event.id.startsWith('temp-');
        const summary=<div className="min-w-0"><p className="text-sm text-slate-600">{formatJst(event.start_at,'M/d(E)')}{!shouldHideTime(event.start_at,event.end_at)&&` ${formatJst(event.start_at,'HH:mm')}`}{event.teams?.name&&` · ${event.teams.name}`}</p><p className="font-medium break-words">{event.title}{optimistic&&'（作成中）'}</p>{event.location&&<p className="text-sm text-slate-600 break-words">{event.location}</p>}</div>;
        return <article key={event.id} className="border-b last:border-b-0 p-3 space-y-3">{optimistic?summary:<Link href={`/events/${event.id}`} className="block min-h-11">{summary}</Link>}
          {!optimistic&&includeAnswer&&pendingRows(event).map(child=>{
              const att=event.attendances?.find(a=>a.member_id===child.id);
              return <div key={child.id} className="space-y-1 border-t pt-2"><p className="font-medium text-sm">{child.name}</p><AttendanceToggle eventId={event.id} memberId={child.id} initialStatus={att?.status||'undecided'} initialNote={att?.note||''}/></div>;
          })}
          {!includeAnswer && targetRows(event).map(child=>{
              const status=event.attendances?.find(a=>a.member_id===child.id)?.status;
              return <p key={child.id} className="text-sm text-slate-600">{child.name}：{status==='present'?'出席':status==='absent'?'欠席':status==='late'?'遅刻':status==='early_leave'?'早退':!canAnswer(event)?'回答受付外':'未回答'}</p>;
          })}
        </article>;
    };
    return <div className="space-y-5">
      {!!pending.length&&<section aria-label="回答が必要な予定"><h3 className="mb-2 font-semibold">回答が必要</h3><div className="rounded-lg border bg-white">{pending.slice(0,5).map(e=>row(e,true))}</div></section>}
      {!!upcoming.length&&<section aria-label="次の予定"><h3 className="mb-2 font-semibold">次の予定</h3><div className="rounded-lg border bg-white">{upcoming.slice(0,5).map(e=>row(e,false))}</div></section>}
      <p className="text-sm text-slate-600"><Link href="/events" className="text-primary underline-offset-4 hover:underline">すべての予定で確認</Link></p>
    </div>;
}
