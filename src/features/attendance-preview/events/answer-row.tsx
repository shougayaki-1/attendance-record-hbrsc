"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ResponseStatus } from "@/lib/attendance-web/contracts";
import { type AnswerInput, type EventRecord, type Result, responseAvailability } from "./model";
import { fromJstInput } from "./occurrence-editor";

export const RESPONSE_LABELS: Record<ResponseStatus,string> = {present:"出席",absent:"欠席",late:"遅刻","early-leave":"早退"};
export interface EventAnswerRowProps {
  record: EventRecord;
  participantId: string;
  participantName: string;
  now: string;
  onAnswer: (answer: AnswerInput) => Result<unknown>;
  onDirtyChange?: (dirty:boolean) => void;
}
function formatInput(t?:string) { return t ? new Date(Date.parse(t)+9*60*60*1000).toISOString().slice(0,16):""; }
export function EventAnswerRow({record,participantId,participantName,now,onAnswer,onDirtyChange}:EventAnswerRowProps) {
  const answer=record.currentAnswers.find(a=>a.participantId===participantId);
  const requiresAgain=record.requiresAnswerAgain.includes(participantId);
  const closed=responseAvailability(record,participantId,now);
  const [editing,setEditing]=useState(false);
  const [status,setStatus]=useState<ResponseStatus>(answer?.status??"present");
  const [note,setNote]=useState(answer?.sharedNote??"");
  const [arrival,setArrival]=useState(formatInput(answer?.arrivalAt));
  const [departure,setDeparture]=useState(formatInput(answer?.departureAt));
  const [expected,setExpected]=useState(answer?.revision??0);
  const [error,setError]=useState("");
  const open=(s:ResponseStatus=answer?.status??"present")=>{
    setStatus(s);setNote(answer?.sharedNote??"");setArrival(formatInput(answer?.arrivalAt));setDeparture(formatInput(answer?.departureAt));
    setExpected(answer?.revision??0);setError("");setEditing(true);onDirtyChange?.(true);
  };
  function submit(input:AnswerInput) {
    const result=onAnswer(input);
    if(result.ok){setError("");setEditing(false);onDirtyChange?.(false);}else setError(result.message);
  }
  return <article className="border rounded-md p-3 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{participantName}</h3>
      <p aria-live="polite" className="text-sm">{requiresAgain?"再回答が必要":answer?RESPONSE_LABELS[answer.status]:"未回答"}</p>
    </div>
    {answer?.sharedNote&&<p className="text-sm whitespace-pre-wrap break-words">{answer.sharedNote}</p>}
    {closed?<p className="text-sm text-muted-foreground">{closed}</p>:!editing&&(
      !answer||requiresAgain ? <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {(["present","absent","late","early-leave"] as const).map(s=><Button key={s} type="button" variant="outline" className="min-h-11"
          onClick={()=>s==="present"||s==="absent"?submit({participantId,status:s,expectedRevision:answer?.revision??0}):open(s)}>{RESPONSE_LABELS[s]}</Button>)}
      </div>:<Button variant="outline" type="button" onClick={()=>open()}>回答を変更</Button>)}
    {editing&&!closed&&<form className="space-y-3" onSubmit={e=>{e.preventDefault();submit({participantId,status,sharedNote:note,
      arrivalAt:fromJstInput(arrival),departureAt:fromJstInput(departure),expectedRevision:expected});}}>
      <fieldset className="grid grid-cols-2 sm:grid-cols-4 gap-2"><legend className="sr-only">回答</legend>
        {(["present","absent","late","early-leave"] as const).map(s=><label key={s} className="text-sm flex items-center gap-2 min-h-11">
          <input type="radio" name={`answer-${participantId}`} checked={status===s} onChange={()=>setStatus(s)}/>{RESPONSE_LABELS[s]}
        </label>)}
      </fieldset>
      {status==="late"&&<div className="space-y-1"><Label htmlFor={`arrival-${participantId}`}>到着予定・日本時間</Label>
        <Input required type="datetime-local" id={`arrival-${participantId}`} value={arrival} onChange={e=>setArrival(e.target.value)}/></div>}
      {status==="early-leave"&&<div className="space-y-1"><Label htmlFor={`departure-${participantId}`}>早退予定・日本時間</Label>
        <Input required type="datetime-local" id={`departure-${participantId}`} value={departure} onChange={e=>setDeparture(e.target.value)}/></div>}
      <div className="space-y-1"><Label htmlFor={`note-${participantId}`}>共有備考（任意）</Label>
        <textarea id={`note-${participantId}`} value={note} maxLength={500} onChange={e=>setNote(e.target.value)} rows={2} className="w-full rounded-md border bg-background px-3 py-2 text-sm"/></div>
      <div className="flex gap-2 justify-end"><Button type="button" variant="outline" onClick={()=>{setEditing(false);onDirtyChange?.(false);}}>キャンセル</Button><Button type="submit">回答を保存</Button></div>
    </form>}
    {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
  </article>;
}
