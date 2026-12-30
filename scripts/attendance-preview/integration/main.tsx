import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { RosterWorkspace } from '@/features/attendance-roster/roster-workspace';
import type { RosterState } from '@/features/attendance-roster/model';
import { OccurrenceEditor } from '@/features/attendance-preview/events/occurrence-editor';
import { EventAnswerRow } from '@/features/attendance-preview/events/answer-row';
import { makeDraft, publishDraft, saveAnswer, counts, type EventRecord, type PlanOccurrence } from '@/features/attendance-preview/events/model';
import { projectDatedRoster } from '@/features/attendance-preview/events/fixtures';
import type { ParticipantLink } from '@/lib/attendance-web/contracts';
import { initialS01Links, readS01, S01Counts } from '@/features/attendance-integration/s01';

const NOW = '2026-12-30T00:00:00Z';
type Phase = 'roster' | 'link' | 'event' | 'answer' | 'review';
/** Isolated test shell only; every mutation calls the existing feature's pure model. */
function App() {
  const [phase,setPhase]=useState<Phase>('roster');
  const [roster,setRoster]=useState<RosterState>();
  const [link,setLink]=useState<ParticipantLink[]>([]);
  const [event,setEvent]=useState<EventRecord>();
  const [draft,setDraft]=useState<PlanOccurrence>();
  const [readback,setReadback]=useState<Awaited<ReturnType<typeof readS01>>>();
  const [error,setError]=useState('');
  useEffect(()=>{
    if(!roster||phase!=='review') return;
    let active=true;
    readS01(roster,link,event).then(value=>{if(active)setReadback(value);},()=>{if(active)setError('合成取得に失敗しました。');});
    return ()=>{active=false;};
  },[roster,link,event,phase]);
  const name=roster?.participants[0]?.name??'';
  const personId=roster?.participants[0]?.id;
  return <main style={{maxWidth:960,margin:'auto',padding:16,fontFamily:'system-ui,sans-serif',lineHeight:1.6}}>
    <h1>合成 S01：チーム・家族・予定・回答</h1>
    <p>開発用の架空データ。実ログイン・送信・保存先への接続はありません。</p>
    {error&&<p role="alert">{error}</p>}
    {phase==='roster'&&<>
      <RosterWorkspace initialState={roster} on="2026-12-30" onChange={setRoster} links={link}/>
      {roster?.participants.length===10&&<button onClick={()=>setPhase('link')}>本人を連携する</button>}
    </>}
    {phase==='link'&&roster&&personId&&<section aria-label="合成本人連携">
      <h2>本人の連携</h2><p>{roster.team.name}／{name}</p>
      <button onClick={()=>{
        const next=initialS01Links(roster).filter(row=>row.relationship==='self'&&row.participantId===personId);
        if(next.length!==1){setError('本人候補が見つかりません。');return;}
        setLink(next); setDraft(makeDraft(roster.team,'integrated-S01','2027-01-07T00:00:00Z')); setPhase('event');
      }}>この参加者を連携する</button>
    </section>}
    {phase==='event'&&roster&&draft&&<OccurrenceEditor roster={roster} draft={draft} now={NOW}
      onCancel={()=>setPhase('link')} onSave={(edited,dates)=>{
        if(dates.length)return {ok:false,message:'S01は1回の公開を使います。'};
        const r=publishDraft(edited,NOW,projectDatedRoster(roster));
        if(r.ok){setEvent(r.value);setPhase('answer');}return r;
      }}/>}
    {phase==='answer'&&event&&personId&&<section aria-label="本人の回答">
      <h2>{event.occurrence.title}</h2>
      <EventAnswerRow record={event} participantId={personId} participantName={name} now="2026-12-30T00:01:00Z"
        onAnswer={input=>{const r=saveAnswer(event,input,'2026-12-30T00:01:00Z');if(r.ok)setEvent(r.value);return r;}}/>
      {event.currentAnswers.length===1&&<button onClick={()=>setPhase('review')}>運営の確認へ</button>}
    </section>}
    {phase==='review'&&event&&<section aria-label="運営の確認">
      <h2>公開済み：{event.occurrence.title}</h2>
      <p>対象 {counts(event).target}・回答済み {counts(event).answered}・未回答 {counts(event).unanswered}・参加予定 {counts(event).plannedPresent}</p>
      {readback&&<>
        <p role="status">{S01Counts(event,readback)?'一覧・詳細・回答の読戻しが一致':'読戻し不一致'}</p>
        <p>本人の連携：{readback.navigation.teams[0]?.name}</p>
        <ul>{readback.detail?.rows.items.map(row=><li key={row.participant.id}>{row.participant.name}：{row.response?.status==='present'?'出席':'未回答'}</li>)}</ul>
      </>}
    </section>}
  </main>;
}
const root=document.getElementById('root');
if(!root)throw Error('preview root missing');
createRoot(root).render(<App />);
