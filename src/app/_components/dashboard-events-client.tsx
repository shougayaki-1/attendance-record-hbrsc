'use client';
import { memo,useEffect,useMemo,useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { answerKey, olderAnswer, type NextAnswerBinding } from '@/features/attendance-navigation/next-answer-form';
import type { AnswerRead } from '@/lib/attendance-next/data-port';
import { projectNextHome, type HomeConfirmation } from '@/features/attendance-navigation/next-schedule-display';
import type { EventWithMyAttendance } from '@/types/app';
import { homeEventKey, projectHomeEvent,splitHomeRows,type HomeEventRow } from '@/features/attendance-navigation/home-display';
const AttendanceToggle=dynamic(()=>import('@/components/attendance-toggle').then(m=>m.AttendanceToggle),{
  loading:()=> <p className="min-h-11 text-sm text-slate-600" role="status">回答欄を準備中…</p>,
});

const HomeEventCard=memo(function HomeEventCard({event,bindings,onConfirmed}:{
  event: HomeEventRow;
  bindings?: ReadonlyMap<string, NextAnswerBinding | null>;
  onConfirmed?: (binding: NextAnswerBinding, read: AnswerRead) => void;
}) {
  const title=<div className="min-w-0"><p className="text-sm text-slate-600">{event.dateLabel}{event.teamName&&` · ${event.teamName}`}</p>
    <strong className="font-medium break-words">{event.title}{event.creating&&'（作成中）'}</strong>
    {event.location&&<p className="text-sm text-slate-600 break-words">{event.location}</p>}</div>;
  return <article className="border-b last:border-0 p-3 space-y-3">
    {event.creating || bindings ? title : <Link href={`/events/${encodeURIComponent(event.id)}`} className="block min-h-11" prefetch={false}>{title}</Link>}
    <div className="space-y-3">
      {!event.creating && event.rows.map(row => {
        const binding = bindings?.get(answerKey({teamId:event.teamId, occurrenceId:event.id, participantId:row.id}));
        return <div key={row.id} className="space-y-1 border-t pt-2">
          <p className="font-medium text-sm">{row.name}の出欠</p>
          {bindings && !binding ? <p role="status" className="text-sm">回答の取得を確認できません。</p>
            : <AttendanceToggle eventId={event.id} memberId={row.id} initialStatus={row.status} initialNote={row.note}
                nextAnswer={binding ?? undefined} disabled={!!binding && !(row.responseOpen ?? event.responseOpen)} disabledMessage="回答受付外"
                onNextConfirmed={binding ? read => onConfirmed?.(binding, read) : undefined}/>}
        </div>;
      })}
      {!event.creating&&!event.rows.length&&<p className="text-sm text-slate-600">回答対象なし</p>}
    </div>
  </article>;
});

export function DashboardEventsClient({rows,nextAnswers}:{rows:HomeEventRow[];nextAnswers?:readonly NextAnswerBinding[]}) {
  if (nextAnswers) return <SuppliedHome rows={rows} answers={nextAnswers}/>;
  return <CurrentHome rows={rows}/>;
}

function SuppliedHome({rows, answers}: {rows: HomeEventRow[]; answers: readonly NextAnswerBinding[]}) {
  const [limit, setLimit] = useState(5);
  const [confirmed, setConfirmed] = useState(() => new Map<string, HomeConfirmation>());
  const {bindings, events} = useMemo(() => projectNextHome(rows, answers, confirmed), [rows, answers, confirmed]);
  const {pending, upcoming, pendingCount} = useMemo(() => splitHomeRows(events), [events]);
  const unknown = pending.reduce((n, row) => n + (row.responseCount.unconfirmed ?? 0), 0);
  function remember(binding: NextAnswerBinding, read: AnswerRead) {
    const id = answerKey(binding.key);
    const source = answers.find(item => answerKey(item.key) === id);
    if (!source) return;
    setConfirmed(previous => {
      const old = previous.get(id);
      if (old && olderAnswer(read, old.read)) return previous;
      return new Map(previous).set(id, {initial: source.initial, read});
    });
  }
  const card = (event: HomeEventRow) => <HomeEventCard key={homeEventKey(event)} event={event}
    bindings={bindings} onConfirmed={remember}/>;
  if (!events.length) return <p>読み込んだ範囲に表示する予定はありません。</p>;
  const visible = (event: HomeEventRow, index: number) => index < limit || event.rows.some(person =>
    confirmed.has(answerKey({teamId:event.teamId, occurrenceId:event.id, participantId:person.id})));
  const pendingCards = pending.filter(visible), upcomingCards = upcoming.filter(visible);
  // Keep keyed cards in one list when moving between headings. An unfinished
  // sibling draft must survive another participant's confirmed answer.
  const items = [
    <h3 key="pending" className="font-semibold">回答が必要 <span className="text-sm font-normal">
      {unknown ? '（確認できた未回答 ' + pendingCount + '件・未確認 ' + unknown + '件）' : '（読み込み範囲内 ' + pendingCount + '件）'}
    </span></h3>,
    ...pendingCards.map(card),
    !pending.length && <p key="empty" className="text-sm text-slate-600">読み込んだ範囲に未回答はありません。</p>,
    !!upcoming.length && <h3 key="upcoming" className="pt-4 font-semibold">次の予定</h3>,
    ...upcomingCards.map(card),
  ];
  return <section aria-label="出欠と次の予定" className="space-y-3 rounded-lg border bg-white p-3">
    {items}
    {(pending.length > pendingCards.length || upcoming.length > upcomingCards.length) &&
      <button type="button" className="min-h-11 px-2 text-sm font-medium text-primary" onClick={() => setLimit(n => n + 5)}>さらに表示</button>}
  </section>;
}

function CurrentHome({rows}: {rows: HomeEventRow[]}) {
  const [transient,setTransient]=useState<HomeEventRow[]>([]);
  const [limit,setLimit]=useState(5);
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
  useEffect(()=>setTransient([]),[rows]);
  const {events,pending,upcoming,pendingCount}=useMemo(()=>splitHomeRows(rows,transient),[rows,transient]);
  if(!events.length)return <p className="rounded-lg border bg-white p-4 text-sm text-slate-600">読み込んだ範囲に表示する予定はありません。</p>;
  return <div className="space-y-5">
    <section aria-label="回答が必要な予定">
      <h3 className="mb-2 font-semibold">回答が必要 <span className="text-sm font-normal">（読み込み範囲内 {pendingCount}件）</span></h3>
      {pending.length?<div className="rounded-lg border bg-white">{pending.slice(0,limit).map(event=><HomeEventCard key={event.id} event={event}/>)}</div>:
        <p className="text-sm text-slate-600">読み込んだ範囲に未回答はありません。</p>}
      {pending.length>limit&&<button type="button" className="min-h-11 px-2 text-sm font-medium text-primary" onClick={()=>setLimit(old=>old+5)}>さらに表示（{pending.length-limit}件）</button>}
    </section>
    {!!upcoming.length&&<section aria-label="次の予定"><h3 className="mb-2 font-semibold">次の予定</h3><div className="rounded-lg border bg-white">{upcoming.slice(0,5).map(event=><HomeEventCard key={event.id} event={event}/>)}</div></section>}
    <p className="text-sm text-slate-600"><Link href="/events" className="text-primary underline-offset-4 hover:underline">すべての予定で確認</Link></p>
  </div>;
}
