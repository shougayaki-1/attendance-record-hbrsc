"use client";
import { useEffect,useState } from "react";
import type { ResponseStatus } from "@/lib/attendance-web/contracts";
import type { EventRecord } from "@/features/attendance-preview/events/model";
import { projectFinalHistory,persistedFinalCounts,type FinalHistoryInput,type FinalHistoryResult } from "./persisted-history";
import { gradeLabel } from "./grade";

const button="rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700";
const field="rounded-md border border-slate-300 p-2 text-base";
const responses:Record<ResponseStatus,string>={present:"出席",absent:"欠席",late:"遅刻","early-leave":"早退"};
const percent=(n:number|null)=>n===null?"対象なし":(n*100).toFixed(1)+"%";
type CorrectionDraft={id:string;status:ResponseStatus;reason:string;arrivalAt:string;departureAt:string;currentResponseRevision:number;sharedNote:string};
export interface PersistedHistoryWorkspaceProps {
  event?:EventRecord;
  now:string;
  onCorrect:(input:FinalHistoryInput)=>FinalHistoryResult;
  onDirtyChange?:(dirty:boolean)=>void;
}
export function PersistedHistoryWorkspace({event,onCorrect,onDirtyChange}:PersistedHistoryWorkspaceProps){
  const [edit,setEdit]=useState<CorrectionDraft>();
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  useEffect(()=>{onDirtyChange?.(!!edit);},[edit,onDirtyChange]);
  const projection=event&&projectFinalHistory(event);
  const counts=event&&persistedFinalCounts(event);
  if(!projection||!counts||!event)return <p className="p-4 text-sm text-slate-600">開催開始時点の確定済み記録を選んでください。</p>;
  const {snapshot,corrections}=projection;
  const patch=(patch:Partial<CorrectionDraft>)=>setEdit(prev=>prev?{...prev,...patch}:undefined);
  const startEdit=(id:string)=>{
    const current=event.currentAnswers.find(row=>row.participantId===id);
    setEdit({id,status:current?.status??"present",reason:"",arrivalAt:current?.arrivalAt??"",departureAt:current?.departureAt??"",
      currentResponseRevision:current?.revision??0,sharedNote:current?.sharedNote??""});setError("");setNotice("");
  };
  return <section aria-label="確定履歴と集計" className="mx-auto max-w-4xl space-y-4 p-4">
    <h1 className="text-xl font-semibold">確定履歴</h1>
    <h2 className="font-semibold">{snapshot.title}</h2>
    <p className="text-sm">{new Date(snapshot.startsAt).toLocaleString("ja-JP",{timeZone:"Asia/Tokyo"})}</p>
    <dl className="grid grid-cols-2 gap-3 rounded-md border p-3 sm:grid-cols-3">
      <div><dt>対象者</dt><dd>{counts.target}人</dd></div><div><dt>回答率</dt><dd>{percent(counts.responseRate)}</dd></div>
      <div><dt>参加予定</dt><dd>{counts.plannedPresent}人</dd></div><div><dt>回答済</dt><dd>{counts.answered}人</dd></div>
      <div><dt>未回答</dt><dd>{counts.unanswered}人</dd></div><div><dt>再確認待ち</dt><dd>{counts.recheck}人</dd></div>
    </dl>
    <p className="text-sm" role="note">参加予定と実際の出席は別の記録です。実績は未集計です。</p>
    {error&&<p role="alert" className="text-red-800">{error}</p>}
    {notice&&<p role="status">{notice}</p>}
    <ul className="divide-y rounded-md border">{snapshot.members.map(member=><li key={member.participantId} className="flex flex-wrap items-center justify-between gap-3 p-3">
      <span><span className="font-medium">{member.name}</span>
      {member.grade!==undefined&&<span className="ml-2 text-sm">{gradeLabel(member.grade)}</span>}
      <span className="block text-sm">{member.needsConfirmation?"再確認待ち":member.response?responses[member.response]:"未回答"}</span></span>
      <button className={button} onClick={()=>startEdit(member.participantId)}>訂正する</button>
    </li>)}</ul>
    {edit&&<form className="grid gap-3 rounded-md border p-4" onSubmit={e=>{
      e.preventDefault();
      const result=onCorrect({occurrenceId:snapshot.occurrenceId,reason:edit.reason,input:{participantId:edit.id,
        status:edit.status,sharedNote:edit.sharedNote,expectedRevision:edit.currentResponseRevision,
        ...(edit.status==="late"?{arrivalAt:edit.arrivalAt}:{}),
        ...(edit.status==="early-leave"?{departureAt:edit.departureAt}:{})}});
      if(result.state==="confirmed"||result.state==="unchanged"){
        setEdit(undefined);setNotice(result.state==="confirmed"?"訂正を記録しました":"変更はありません");setError("");
      }else{setNotice("");setError(result.message);}
    }}>
      <h3 className="font-semibold">開催後の訂正：{snapshot.members.find(m=>m.participantId===edit.id)?.name}</h3>
      <label className="grid gap-1">回答<select className={field} value={edit.status} onChange={e=>patch({status:e.target.value as ResponseStatus})}>{Object.entries(responses).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      {edit.status==="late"&&<label className="grid gap-1">到着予定日時（タイムゾーン付き）<input className={field} required value={edit.arrivalAt} onChange={e=>patch({arrivalAt:e.target.value})}/></label>}
      {edit.status==="early-leave"&&<label className="grid gap-1">早退予定日時（タイムゾーン付き）<input className={field} required value={edit.departureAt} onChange={e=>patch({departureAt:e.target.value})}/></label>}
      <label className="grid gap-1">訂正理由<textarea required className={field} value={edit.reason} onChange={e=>patch({reason:e.target.value})}/></label>
      <p className="text-sm">訂正前の回答を開催回の履歴に保持します。</p>
      <div className="flex gap-2"><button className={button+" bg-blue-700 text-white"}>訂正を記録</button><button type="button" className={button} onClick={()=>setEdit(undefined)}>キャンセル</button></div>
    </form>}
    <h2 className="font-semibold">訂正の履歴</h2>
    <ul className="space-y-2">{corrections.map(c=><li className="rounded-md border p-3 text-sm" key={c.revision}>
      {c.before.name}：{c.before.response?responses[c.before.response]:"未回答"}→{c.after.response?responses[c.after.response]:"未回答"}<br/>{c.reason}<br/>{c.actorLabel}・{new Date(c.at).toLocaleString("ja-JP",{timeZone:"Asia/Tokyo"})}</li>)}
      {!corrections.length&&<li>訂正はありません。</li>}</ul>
  </section>;
}
