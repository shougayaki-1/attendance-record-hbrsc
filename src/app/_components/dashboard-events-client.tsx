'use client';
import { memo,useEffect,useMemo,useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import type { NextAnswerBinding } from '@/features/attendance-navigation/next-answer-form';
import type { AnswerRead } from '@/lib/attendance-next/data-port';
import {updateHomeConfirmedAnswer} from '@/features/attendance-navigation/next-schedule-display';
import type { EventWithMyAttendance } from '@/types/app';
import { projectHomeEvent,splitHomeRows,type HomeEventRow } from '@/features/attendance-navigation/home-display';
const AttendanceToggle=dynamic(()=>import('@/components/attendance-toggle').then(m=>m.AttendanceToggle),{
  loading:()=> <p className="min-h-11 text-sm text-slate-600" role="status">回答欄を準備中…</p>,
});

const HomeEventCard=memo(function HomeEventCard({event,nextAnswers,onConfirmed}:{event:HomeEventRow;nextAnswers?:readonly NextAnswerBinding[];onConfirmed?:(read:AnswerRead)=>void}) {
  const title=<div className="min-w-0"><p className="text-sm text-slate-600">{event.dateLabel}{event.teamName&&` · ${event.teamName}`}</p>
    <strong className="font-medium break-words">{event.title}{event.creating&&'（作成中）'}</strong>
    {event.location&&<p className="text-sm text-slate-600 break-words">{event.location}</p>}</div>;
  return <article className="border-b last:border-0 p-3 space-y-3">
    {event.creating?title:<Link href={`/events/${encodeURIComponent(event.id)}`} className="block min-h-11" prefetch={false}>{title}</Link>}
    <div className="space-y-3">
      {!event.creating&&event.rows.map(row=>{const binding=nextAnswers?.find(binding=>binding.key.occurrenceId===event.id&&binding.key.participantId===row.id);return <div key={row.id} className="space-y-1 border-t pt-2">
        <p className="font-medium text-sm">{row.name}の出欠</p>
        {nextAnswers&&!binding?<p role="status" className="text-sm">回答の取得を確認できません。</p>:<AttendanceToggle eventId={event.id} memberId={row.id} initialStatus={row.status} initialNote={row.note} nextAnswer={binding} onNextConfirmed={onConfirmed}/>}
      </div>;})}
      {!event.creating&&!event.rows.length&&<p className="text-sm text-slate-600">回答対象なし</p>}
    </div>
  </article>;
});

export function DashboardEventsClient({rows,nextAnswers}:{rows:HomeEventRow[];nextAnswers?:readonly NextAnswerBinding[]}) {
  const [transient,setTransient]=useState<HomeEventRow[]>([]);
  const [limit,setLimit]=useState(5);
  const [confirmedRows,setConfirmedRows]=useState(rows);
  useEffect(()=>{
    const add=(e:Event)=>{
      const data=(e as CustomEvent<EventWithMyAttendance>).detail;
      const now=new Date(),dayStart=new Date();dayStart.setHours(0,0,0,0);
      // A transient row displays only its heading; it does not carry personal answer controls.
      if(new Date(data.start_at)>=dayStart)setTransient(previous=>[projectHomeEvent(data,[],now),...previous]);
    };
    const remove=(e:Event)=>setTransient(previous=>previous.filter(row=>row.id!==(e as CustomEvent<string>).detail));
    window.addEventListener('OPTIMISTIC_EVENT_ADD',add);
    window.addEventListener('OPTIMISTIC_EVENT_REMOVE',remove);
    return ()=>{
      window.removeEventListener('OPTIMISTIC_EVENT_ADD',add);window.removeEventListener('OPTIMISTIC_EVENT_REMOVE',remove);
    };
  },[]);
  useEffect(()=>{setTransient([]);setConfirmedRows(rows);},[rows]);
  const {events,pending,upcoming,pendingCount}=useMemo(()=>splitHomeRows(nextAnswers?confirmedRows:rows,nextAnswers?[]:transient),[rows,transient,confirmedRows,nextAnswers]);
  function confirmed(read:AnswerRead){setConfirmedRows(previous=>updateHomeConfirmedAnswer(previous,read));}
  if(!events.length)return <p className="rounded-lg border bg-white p-4 text-sm text-slate-600">読み込んだ範囲に表示する予定はありません。</p>;
  return <div className="space-y-5">
    <section aria-label="回答が必要な予定">
      <h3 className="mb-2 font-semibold">回答が必要 <span className="text-sm font-normal">（読み込み範囲内 {pendingCount}件）</span></h3>
      {pending.length?<div className="rounded-lg border bg-white">{pending.slice(0,limit).map(event=><HomeEventCard key={event.id} event={event} nextAnswers={nextAnswers} onConfirmed={confirmed}/>)}</div>:
        <p className="text-sm text-slate-600">読み込んだ範囲に未回答はありません。</p>}
      {pending.length>limit&&<button type="button" className="min-h-11 px-2 text-sm font-medium text-primary" onClick={()=>setLimit(old=>old+5)}>さらに表示（{pending.length-limit}件）</button>}
    </section>
    {!!upcoming.length&&<section aria-label="次の予定"><h3 className="mb-2 font-semibold">次の予定</h3><div className="rounded-lg border bg-white">{upcoming.slice(0,5).map(event=><HomeEventCard key={event.id} event={event} nextAnswers={nextAnswers} onConfirmed={confirmed}/>)}</div></section>}
    <p className="text-sm text-slate-600"><Link href="/events" className="text-primary underline-offset-4 hover:underline">すべての予定で確認</Link></p>
  </div>;
}
