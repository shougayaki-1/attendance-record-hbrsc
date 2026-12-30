'use client';
import { useEffect,useRef,useState } from 'react';
import { CheckCircle2,XCircle,Clock,LogOut,Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ATTENDANCE_LABELS,ATTENDANCE_STATUS } from '@/lib/constants';
import type { AnswerRead,AnswerSaveResult } from '@/lib/attendance-next/data-port';
import { confirmAnswerDisplay,projectConfirmedAnswer } from './confirmed-answer-display';
import { answerDisplayMessage,normalizeAnswer,requiresExplicitSave,sameAnswer,type AnswerDisplayValue,type AnswerPhase } from './answer-display';

const choices=[
  {value:ATTENDANCE_STATUS.PRESENT,icon:CheckCircle2},
  {value:ATTENDANCE_STATUS.ABSENT,icon:XCircle},
  {value:ATTENDANCE_STATUS.LATE,icon:Clock},
  {value:ATTENDANCE_STATUS.EARLY_LEAVE,icon:LogOut},
];
export interface AnswerControlProps {
  initialStatus:string;
  initialNote:string;
  disabled?:boolean;
  disabledMessage?:string;
  /** Existing void action or a future separately bound confirmed-value caller. */
  onSave:(value:AnswerDisplayValue)=>Promise<void|AnswerSaveResult>;
  /** Not supplied by existing product calls; must be bound as a complete future feature. */
  initialRead?:AnswerRead;
  onConfirmedRead?:(read:AnswerRead)=>void;
  onReadAgain:()=>void;
}
export function AnswerControl({initialStatus,initialNote,disabled=false,disabledMessage,onSave,onReadAgain,initialRead,onConfirmedRead}:AnswerControlProps) {
  const [confirmed,setConfirmed]=useState(()=>initialRead?projectConfirmedAnswer(initialRead):normalizeAnswer(initialStatus,initialNote));
  const [draft,setDraft]=useState(confirmed);
  const [phase,setPhase]=useState<AnswerPhase>('idle');
  const inFlight=useRef(false);
  const [externalChanged,setExternalChanged]=useState(false);
  const latestSeen=useRef(confirmed);
  const requested=useRef<AnswerDisplayValue|null>(null);
  const lastRead=useRef<AnswerRead|undefined>(initialRead);
  const [resultMessage,setResultMessage]=useState('');
  const external=useRef(false);
  const dirty=!sameAnswer(confirmed,draft);
  const blocked=disabled||phase==='saving'||phase==='unknown'||externalChanged;
  useEffect(()=>{
    const latest=initialRead?projectConfirmedAnswer(initialRead):normalizeAnswer(initialStatus,initialNote);
    if(initialRead&&lastRead.current&&initialRead.generation===lastRead.current.generation&&initialRead.revision<lastRead.current.revision)return;
    if(initialRead&&lastRead.current&&(initialRead.occurrenceId!==lastRead.current.occurrenceId||initialRead.participantId!==lastRead.current.participantId||initialRead.generation!==lastRead.current.generation)){
      external.current=true;setExternalChanged(true);return;
    }
    if(initialRead)lastRead.current=initialRead;
    if(sameAnswer(latestSeen.current,latest))return;
    latestSeen.current=latest;
    if(requested.current&&sameAnswer(requested.current,latest)) {
      // An incoming ordinary page refresh confirms exactly the requested values.
      setConfirmed(latest);setDraft(latest);
      if(!inFlight.current)setPhase('saved');
      return;
    }
    if(inFlight.current||phase==='unknown'||dirty){external.current=true;setExternalChanged(true);return;}
    setConfirmed(latest);setDraft(latest);setPhase('idle');requested.current=null;
  },[initialStatus,initialNote,initialRead,phase,dirty]);
  async function save(value:AnswerDisplayValue) {
    if(isBusy||inFlight.current||sameAnswer(confirmed,value))return;
    inFlight.current=true;requested.current=value;setPhase('saving');setResultMessage('');
    const prior=lastRead.current;
    try{
      const result=confirmAnswerDisplay(await onSave(value),prior,value);
      if(result.kind==='confirmed'&&!external.current){
        lastRead.current=result.read;latestSeen.current=result.display;requested.current=null;
        setConfirmed(result.display);setDraft(result.display);setPhase('saved');onConfirmedRead?.(result.read);return;
      }
      if(result.kind==='readback'||result.kind==='confirmed'){setResultMessage(result.kind==='readback'?result.message:'保存済みの状態を確認してください。');setPhase('unknown');return;}
      // Existing action resolves void. Acknowledge request completion and retain the
      // incoming confirmed value until the existing route refresh reads back.
      // If save did not change the projected value, the next explicit read still governs truth.
      setDraft(value);setPhase(sameAnswer(latestSeen.current,value)?'saved':'readback');
    }catch{
      setPhase('unknown');
    }finally{inFlight.current=false;}
  }
  function choose(status:string){
    if(isBusy||inFlight.current)return;
    const next={...draft,status};setDraft(next);
    if(!requiresExplicitSave(confirmed,next))void save(next);
  }
  const awaitingReadBack=phase==='readback';
  const isBusy=blocked||awaitingReadBack;
  return <div className="w-full min-w-0 space-y-3 bg-white p-1" aria-busy={phase==='saving'||awaitingReadBack}>
    {disabled&&disabledMessage&&<p className="flex items-start gap-2 text-sm text-slate-600"><Lock className="size-4 shrink-0" aria-hidden/>{disabledMessage}</p>}
    <p className="text-sm font-medium text-slate-700">保存済み：{ATTENDANCE_LABELS[confirmed.status]??'未回答'}</p>
    <div className="grid grid-cols-2 gap-2 min-w-0 sm:grid-cols-4" role="group" aria-label="出欠回答">
      {choices.map(({value,icon:Icon})=><Button key={value} variant="outline" type="button" aria-pressed={draft.status===value}
        disabled={isBusy||Boolean(initialRead&&(value===ATTENDANCE_STATUS.LATE||value===ATTENDANCE_STATUS.EARLY_LEAVE))} onClick={()=>choose(value)} className="h-auto min-h-11 min-w-0 gap-1.5 rounded-md px-2 py-2 text-sm whitespace-normal aria-pressed:border-primary aria-pressed:bg-primary-light aria-pressed:text-primary">
        <span className="inline-flex items-center gap-1.5"><Icon className="size-4 shrink-0" aria-hidden/>{ATTENDANCE_LABELS[value]}</span>
      </Button>)}
    </div>
    {(draft.status!==ATTENDANCE_STATUS.UNDECIDED||confirmed.status!==ATTENDANCE_STATUS.UNDECIDED)&&!disabled&&!initialRead&&
      <button type="button" className="min-h-11 px-2 text-sm text-primary" disabled={isBusy} onClick={()=>setDraft(old=>({...old,status:ATTENDANCE_STATUS.UNDECIDED}))}>未回答に戻す</button>}
    {initialRead&&<p className="text-sm text-slate-600">遅刻・早退の時刻指定と回答取消は、この表示契約では操作できません。</p>}
    <label className="grid min-w-0 gap-1.5 text-sm font-medium">備考（任意）
      <Textarea value={draft.note} disabled={isBusy} onChange={e=>setDraft(old=>({...old,note:e.target.value}))}
        placeholder="遅刻・早退の時間や理由など" className="min-h-16 resize-y bg-slate-50 text-base"/>
    </label>
    {dirty&&!isBusy&&(!initialRead||draft.status===ATTENDANCE_STATUS.PRESENT||draft.status===ATTENDANCE_STATUS.ABSENT)&&<div className="flex flex-wrap items-center gap-2">
      <Button type="button" className="min-h-11" onClick={()=>save(draft)}>回答を保存</Button>
      <Button variant="outline" type="button" className="min-h-11" onClick={()=>{setDraft(confirmed);setPhase('idle');}}>変更を取り消す</Button>
    </div>}
    {(phase==='unknown'||externalChanged)&&<p className="text-sm text-slate-700" role="alert">{externalChanged?'保存済みの回答が更新されています。読み直して確認してください。':resultMessage||answerDisplayMessage(phase,dirty)}</p>}
    {phase!=='unknown'&&!externalChanged&&!!answerDisplayMessage(phase,dirty)&&<p className="text-sm text-slate-700" role="status">{awaitingReadBack?'保存処理が完了しました。表示を確認中…':answerDisplayMessage(phase,dirty)}</p>}
    {(phase==='unknown'||externalChanged||awaitingReadBack)&&<Button variant="outline" className="min-h-11" type="button" onClick={onReadAgain}>保存済みの状態を読み直す</Button>}
  </div>;
}
