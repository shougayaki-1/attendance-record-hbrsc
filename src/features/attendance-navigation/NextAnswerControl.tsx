'use client';
import React, { useRef,useState } from 'react';
import {Button} from '@/components/ui/button';
import {Textarea} from '@/components/ui/textarea';
import {formatJst} from '@/lib/date-utils';
import type {AnswerRead} from '@/lib/attendance-next/data-port';
import type {PlannedStatus} from '@/lib/attendance-next/event-record-values';
import {draftFromRead,nextAnswerCommand,sameReadKey,verifiedNextAnswer,type NextAnswerBinding,type NextAnswerDraft} from './next-answer-form';
const labels:Record<PlannedStatus,string>={present:'出席',absent:'欠席',late:'遅刻','early-leave':'早退'};

export function NextAnswerControl({binding,disabled=false,disabledMessage,onConfirmed}:{binding:NextAnswerBinding;disabled?:boolean;disabledMessage?:string;onConfirmed?:(read:AnswerRead)=>void}) {
  const initial=binding.initial.state==='ready'&&sameReadKey(binding.initial.value,binding.key)?binding.initial.value:null;
  const [read,setRead]=useState(initial);
  const [draft,setDraft]=useState<NextAnswerDraft>(initial?draftFromRead(initial):{status:null,note:'',arrivalLocal:'',departureLocal:''});
  const [phase,setPhase]=useState<'idle'|'saving'|'reading'|'confirmed'|'unknown'>(initial?'idle':'unknown');
  const [editing,setEditing]=useState(false);
  const flight=useRef(false);
  const unavailable=disabled||!read||phase==='unknown'||phase==='saving'||phase==='reading';
  function change(status:PlannedStatus) {
    if(unavailable)return;
    const next={...draft,status};
    setDraft(next);setEditing(true);setPhase('idle');
    if(!read?.value&&!read?.awaitingNewAnswer&&(status==='present'||status==='absent')&&!next.note)void save(next);
  }
  async function save(value=draft) {
    if(unavailable||flight.current||!read)return;
    const command=nextAnswerCommand(binding.key,read,value);
    if(!command)return;
    flight.current=true;setPhase('saving');
    try{
      const confirmed=verifiedNextAnswer(await binding.save(command),read,command);
      if(!confirmed){setPhase('unknown');return;}
      setRead(confirmed);setDraft(draftFromRead(confirmed));setEditing(false);setPhase('confirmed');onConfirmed?.(confirmed);
    }catch{setPhase('unknown');}finally{flight.current=false;}
  }
  async function reload() {
    if(flight.current)return;
    flight.current=true;setPhase('reading');
    try{
      const result=await binding.read(binding.key);
      if(result.state!=='ready'||!sameReadKey(result.value,binding.key)){setPhase('unknown');return;}
      setRead(result.value);setDraft(draftFromRead(result.value));setEditing(false);setPhase('idle');onConfirmed?.(result.value);
    }catch{setPhase('unknown');}finally{flight.current=false;}
  }
  const current=read?.awaitingNewAnswer?'再回答が必要':read?.value?labels[read.value.status]:read?'未回答':'取得未確認';
  const timing=read?.value?.status==='late'?read.value.arrivalAt:read?.value?.status==='early-leave'?read.value.departureAt:undefined;
  return <article className="min-w-0 space-y-3" aria-busy={phase==='saving'||phase==='reading'}>
    <p className="text-sm font-medium">{read?`保存済み：${current}`:current}</p>
    {!!timing&&<p className="text-sm text-slate-600">{read?.value?.status==='late'?'到着予定':'早退予定'}：{formatJst(timing,'M/d HH:mm')}</p>}
    {!!read?.value?.sharedNote&&!editing&&<p className="text-sm whitespace-pre-wrap break-words">{read.value.sharedNote}</p>}
    {disabled&&disabledMessage&&<p className="text-sm">{disabledMessage}</p>}
    <div className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="出欠回答">
      {(Object.keys(labels) as PlannedStatus[]).map(status=><Button key={status} variant="outline" type="button" disabled={unavailable}
        aria-pressed={draft.status===status} onClick={()=>change(status)} className="min-h-11 min-w-0 whitespace-normal">{labels[status]}</Button>)}
    </div>
    {editing&&<div className="space-y-3 border-t pt-3">
      {draft.status==='late'&&<label className="grid gap-1 text-sm">到着予定・日本時間<input className="min-h-11 rounded-md border p-2" type="datetime-local" value={draft.arrivalLocal} disabled={unavailable} onChange={e=>setDraft(old=>({...old,arrivalLocal:e.target.value}))}/></label>}
      {draft.status==='early-leave'&&<label className="grid gap-1 text-sm">早退予定・日本時間<input className="min-h-11 rounded-md border p-2" type="datetime-local" value={draft.departureLocal} disabled={unavailable} onChange={e=>setDraft(old=>({...old,departureLocal:e.target.value}))}/></label>}
      <label className="grid gap-1 text-sm">備考（任意）<Textarea value={draft.note} disabled={unavailable} onChange={e=>setDraft(old=>({...old,note:e.target.value}))}/></label>
      <div className="flex flex-wrap gap-2">
        <Button type="button" className="min-h-11" disabled={unavailable||!read||!nextAnswerCommand(binding.key,read,draft)} onClick={()=>save()}>回答を保存</Button>
        <Button type="button" variant="outline" disabled={unavailable} className="min-h-11" onClick={()=>{if(read)setDraft(draftFromRead(read));setEditing(false);}}>変更を取り消す</Button>
      </div>
      <p className="text-xs text-slate-600">保存済み回答自体の取消は、このデータ契約では未対応です。</p>
    </div>}
    {phase==='saving'&&<p role="status">保存を確認中…</p>}
    {phase==='reading'&&<p role="status">保存済みの状態を読込中…</p>}
    {phase==='confirmed'&&<p role="status">保存済みの回答を確認しました。</p>}
    {phase==='unknown'&&<p role="alert">保存済みの状態を確認できません。読み直してください。</p>}
    {(phase==='unknown'||!read)&&<Button type="button" variant="outline" onClick={reload} className="min-h-11">保存済みの状態を読み直す</Button>}
  </article>;
}
