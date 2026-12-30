"use client";

import { useMemo,useState } from "react";
import type { ResponseStatus } from "@/lib/attendance-web/contracts";
import { correctFinalOccurrence, summarizeFinalMembers, type FinalCorrection, type FinalOccurrence, type CorrectionResult } from "./history";

const button="rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700";
const field="rounded-md border border-slate-300 p-2 text-base";
const responseLabels:Record<ResponseStatus,string>={present:"出席",absent:"欠席",late:"遅刻","early-leave":"早退"};
const percent=(n:number|null)=>n===null?"対象なし":(n*100).toFixed(1)+"%";
type Edit={id:string;response:string;actual:string;reason:string;recheck:boolean};
export interface HistoryWorkspaceProps {
  initialSnapshot:FinalOccurrence;
  initialCorrections?:FinalCorrection[];
  now:string;
  /** The integrating event owner can supply its correction implementation; no duplicate live write path. */
  onCorrect?:(...args:Parameters<typeof correctFinalOccurrence>)=>CorrectionResult;
  onChange?:(snapshot:FinalOccurrence,corrections:FinalCorrection[])=>void;
}

export function HistoryWorkspace({initialSnapshot,initialCorrections=[],now,onCorrect,onChange}:HistoryWorkspaceProps){
  const [snapshot,setSnapshot]=useState(initialSnapshot);
  const [corrections,setCorrections]=useState(initialCorrections);
  const [edit,setEdit]=useState<Edit>();
  const [error,setError]=useState("");
  const [message,setMessage]=useState("");
  const counts=useMemo(()=>summarizeFinalMembers(snapshot.members),[snapshot]);
  const update=(patch:Partial<Edit>)=>setEdit(prev=>prev?{...prev,...patch}:undefined);
  return <section className="mx-auto max-w-4xl space-y-4 p-4" aria-label="確定履歴と集計">
    <h1 className="text-xl font-semibold">確定履歴</h1>
    <h2 className="font-semibold">{snapshot.title}</h2>
    <p className="text-sm text-slate-600">開催日時：{new Date(snapshot.startsAt).toLocaleString("ja-JP",{timeZone:"Asia/Tokyo"})}</p>
    <dl className="grid grid-cols-2 gap-3 rounded-md border p-3 sm:grid-cols-3">
      <div><dt className="text-sm">対象者</dt><dd className="text-lg font-semibold">{counts.target}人</dd></div>
      <div><dt className="text-sm">回答率</dt><dd className="text-lg font-semibold">{percent(counts.responseRate)}</dd></div>
      <div><dt className="text-sm">参加予定</dt><dd className="text-lg font-semibold">{counts.plannedPresent}人</dd></div>
      <div><dt className="text-sm">回答済</dt><dd>{counts.answered}人</dd></div>
      <div><dt className="text-sm">未回答</dt><dd>{counts.unanswered}人</dd></div>
      <div><dt className="text-sm">再確認待ち</dt><dd>{counts.recheck}人</dd></div>
      <div><dt className="text-sm">実績（出席確認）</dt><dd>{counts.actualPresent}人</dd></div>
      <div><dt className="text-sm">実績（欠席確認）</dt><dd>{counts.actualAbsent}人</dd></div>
    </dl>
    <p className="text-sm">確定した開催回の記録を表示しています。参加予定と実績は別です。</p>
    {error&&<p role="alert" className="text-red-800">{error}</p>}{message&&<p role="status">{message}</p>}
    <ul className="divide-y rounded-md border">{snapshot.members.map(member=><li key={member.participantId} className="flex flex-wrap items-center justify-between gap-3 p-3">
      <span><span className="font-medium">{member.name}</span><span className="ml-2 text-sm">{member.needsConfirmation?"再確認待ち":member.response?responseLabels[member.response]:"未回答"}</span>{member.actual&&<span className="block text-sm">実績：{member.actual==="present"?"出席":"欠席"}</span>}</span>
      <button className={button} onClick={()=>{setError("");setMessage("");setEdit({id:member.participantId,response:member.response??"",actual:member.actual??"",reason:"",recheck:!!member.needsConfirmation});}}>訂正する</button>
    </li>)}</ul>
    {edit&&<form onSubmit={e=>{e.preventDefault();const result=(onCorrect??correctFinalOccurrence)(snapshot,snapshot.revision,{participantId:edit.id,
      reason:edit.reason,actorLabel:"合成運営者",at:now,response:edit.response?edit.response as ResponseStatus:null,
      actual:edit.actual?edit.actual as "present"|"absent":null,needsConfirmation:edit.recheck});
      if(result.state==="confirmed"){const next=[...corrections,result.correction];setSnapshot(result.snapshot);setCorrections(next);onChange?.(result.snapshot,next);setEdit(undefined);setMessage("訂正を記録しました");setError("");}
      else if(result.state==="unchanged"){setEdit(undefined);setMessage("変更はありません");setError("");}
      else{setError(result.message);}}}
      className="grid gap-3 rounded-md border p-4">
      <h3 className="font-semibold">開催後の訂正：{snapshot.members.find(p=>p.participantId===edit.id)?.name}</h3>
      <label className="grid gap-1">回答<select className={field} value={edit.response} onChange={e=>update({response:e.target.value})}><option value="">未回答</option>{Object.entries(responseLabels).map(([id,label])=><option value={id} key={id}>{label}</option>)}</select></label>
      <label className="grid gap-1">実績<select className={field} value={edit.actual} onChange={e=>update({actual:e.target.value})}><option value="">未確認</option><option value="present">出席</option><option value="absent">欠席</option></select></label>
      <label><input type="checkbox" checked={edit.recheck} onChange={e=>update({recheck:e.target.checked})}/> 再確認が必要</label>
      <label className="grid gap-1">訂正理由<textarea className={field} required value={edit.reason} onChange={e=>update({reason:e.target.value})}/></label>
      <p className="text-sm">訂正前の回答は履歴に保持します。</p>
      <div className="flex gap-2"><button className={button+" bg-blue-700 text-white hover:bg-blue-800"}>訂正を記録</button><button type="button" className={button} onClick={()=>setEdit(undefined)}>キャンセル</button></div>
    </form>}
    <h2 className="font-semibold">訂正の履歴</h2>
    <ul className="space-y-2">{corrections.map(c=><li className="rounded-md border p-3 text-sm" key={c.revision}>{c.before.name}：{c.before.response?responseLabels[c.before.response]:"未回答"}→{c.after.response?responseLabels[c.after.response]:"未回答"}<br/>{c.reason}<br/>{c.actorLabel}・{new Date(c.at).toLocaleString("ja-JP",{timeZone:"Asia/Tokyo"})}</li>)}
      {!corrections.length&&<li>訂正はありません。</li>}</ul>
  </section>;
}
