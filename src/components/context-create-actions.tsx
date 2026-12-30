'use client';
import { useState } from 'react';
import dynamic from 'next/dynamic';
import { usePathname, useSearchParams } from 'next/navigation';
import type { GlobalData } from '@/types/app';
import { isCreateRole, teamIdFromPath } from '@/features/attendance-navigation/navigation';
const EventDialog=dynamic(()=>import('./global-create-event-dialog').then(x=>x.GlobalCreateEventDialog),{ssr:false,loading:()=> <span role="status">準備中…</span>});
const InfoDialog=dynamic(()=>import('./global-create-info-dialog').then(x=>x.GlobalCreateInfoDialog),{ssr:false,loading:()=> <span role="status">準備中…</span>});
export function ContextCreateActions({data}:{data:GlobalData}) {
  const path=usePathname(); const search=useSearchParams();
  const kind=path==='/information'?'information':path==='/events'||/^\/teams\/[^/]+\/schedule$/.test(path)?'events':null;
  const contextualId=teamIdFromPath(path) || search.get('team');
  const candidates=data.teams.filter(t=>isCreateRole(data.userRolesMap[t.id]) && (!contextualId||contextualId==='all'||t.id===contextualId));
  const [chosen, setChosen]=useState('');
  const [show,setShow]=useState(false);
  if(!kind || !candidates.length) return null;
  // Where there is more than one team the user selects the team before any form is loaded.
  const selected=candidates.length===1?candidates[0]:candidates.find(t=>t.id===chosen);
  return <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-end gap-2 px-4 pt-4 md:px-8">
    {candidates.length>1&&<label className="flex flex-wrap items-center gap-2 text-sm">作成先<select value={chosen} disabled={show} onChange={e=>{setChosen(e.target.value);setShow(false);}} className="min-h-11 max-w-full rounded-md border px-2"><option value="">チームを選択</option>{candidates.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>}
    {selected && <div key={`${kind}/${selected.id}`} className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
      {!show ? <button type="button" className="min-h-11 rounded-md bg-primary px-4 text-sm text-white" onClick={()=>setShow(true)}>{selected.name}で{kind==='events'?'予定を作成':'お知らせを作成'}</button>:
        kind==='events'?<EventDialog teams={[selected]} autoOpen onClosed={()=>setShow(false)}/>:<InfoDialog teams={[selected]} autoOpen onClosed={()=>setShow(false)}/>}
    </div>}
  </div>;
}
