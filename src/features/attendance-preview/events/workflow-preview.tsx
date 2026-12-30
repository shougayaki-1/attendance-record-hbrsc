"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { RosterState } from "@/features/attendance-roster/model";
import { confirmed } from "@/features/attendance-roster/fixtures";
import type { ResponseStatus } from "@/lib/attendance-web/contracts";
import { describeAudience, amendEvent, cancelEvent, correctAnswer, counts, duplicateEvent, makeDraft, publishDraft,
  refreshTargets, resolveTargets, saveAnswer, seriesDrafts, viewForPerspective, type AnswerInput, type EventRecord,
  type PlanOccurrence, type Result } from "./model";
import { BASIC_ROSTER, PERSPECTIVES, SCHOOL_ROSTER, SAMPLE_NOW, SAMPLE_START, projectDatedRoster, seedPublished } from "./fixtures";
import { OccurrenceEditor } from "./occurrence-editor";
import { fromJstInput } from "./dates";
import { EventAnswerRow, RESPONSE_LABELS } from "./answer-row";

function jpTime(instant?: string) {
  if(!instant)return "—";
  return new Intl.DateTimeFormat("ja-JP",{timeZone:"Asia/Tokyo",month:"numeric",day:"numeric",weekday:"short",hour:"2-digit",minute:"2-digit"}).format(new Date(instant));
}
type Perspective = keyof typeof PERSPECTIVES;
const ROLE_NAMES:Record<Perspective,string>={manager:"運営も担当する利用者",self:"本人",shared:"共有している参加者の保護者",viewer:"閲覧対象の別参加者"};
const STATUS_TEXT={draft:"下書き",published:"公開中",cancelled:"中止",finalized:"開催済"} as const;

/** Client-only fixture: standard components and actual pure business transitions, not a production session. */
export function EventWorkflowPreview() {
  const [roster,setRoster]=useState<RosterState>(BASIC_ROSTER);
  const [events,setEvents]=useState<EventRecord[]>([]);
  const [drafts,setDrafts]=useState<PlanOccurrence[]>([]);
  const [now,setNow]=useState(SAMPLE_NOW);
  const [perspectiveKey,setPerspectiveKey]=useState<Perspective>("manager");
  const [selectedId,setSelectedId]=useState<string>();
  const [editor,setEditor]=useState<PlanOccurrence>();
  const [editorId,setEditorId]=useState<string>();
  const [notice,setNotice]=useState("");
  const [problem,setProblem]=useState("");
  const [testDetails,setTestDetails]=useState(false);
  const [cancelConfirm,setCancelConfirm]=useState(false);
  const [correction,setCorrection]=useState("");
  const [correctedId,setCorrectedId]=useState("");
  const [correctedStatus,setCorrectedStatus]=useState<ResponseStatus>("present");
  const perspective=PERSPECTIVES[perspectiveKey];
  const project=useMemo(()=>projectDatedRoster(roster),[roster]);
  const selected=events.find(e=>e.occurrence.id===selectedId);
  const bodyEligibleNow=(r:EventRecord)=>{
    // Past body visibility may follow present qualifications; this is independent of the frozen response targets.
    if(r.occurrence.status!=="finalized")return r.slots.some(s=>s.state==="active"&&perspective.participantIds.includes(s.participantId));
    const projection=project(r.occurrence.teamId,now,now);
    if(r.occurrence.targetPlan.mode==="fixed") {
      return projection.candidates.some(p=>perspective.participantIds.includes(p.id)&&r.occurrence.targetPlan.mode==="fixed"&&r.occurrence.targetPlan.participantIds.includes(p.id));
    }
    const plan = r.occurrence.targetPlan.mode==="conditions" ? {...r.occurrence.targetPlan,
      explicitParticipantIds:r.occurrence.targetPlan.explicitParticipantIds.filter(id=>projection.candidates.some(p=>p.id===id))} : r.occurrence.targetPlan;
    const current=resolveTargets(plan,projection);
    return current.ok&&current.value.some(p=>perspective.participantIds.includes(p.id));
  };
  const summaries=events.map(record=>({record,view:viewForPerspective(record,perspective,bodyEligibleNow(record))}));
  const visible=summaries.filter(x=>x.view.bodyVisible);
  const unfinished=visible.reduce((sum,x)=>sum+x.view.unfinishedIds.length,0);
  const selectedView=selected?viewForPerspective(selected,perspective,bodyEligibleNow(selected)):undefined;
  const name=(id:string)=>roster.participants.find(p=>p.id===id)?.name??id;
  const nextEvent=visible.filter(x=>x.record.occurrence.status==="published"&&Date.parse(x.record.occurrence.startsAt)>Date.parse(now)).sort((a,b)=>a.record.occurrence.startsAt.localeCompare(b.record.occurrence.startsAt))[0]?.record;
  function reset(school:boolean) {
    const r=school?SCHOOL_ROSTER:BASIC_ROSTER;
    setRoster(r);setEvents(school?seedPublished(r):[]);setDrafts([]);setNow(SAMPLE_NOW);setSelectedId(undefined);setEditor(undefined);
    setEditorId(undefined);setNotice("");setProblem("");setCorrection("");setCancelConfirm(false);setPerspectiveKey("manager");
  }
  const fail=(message:string):Result<never>=>({ok:false,message});
  function apply(result:Result<EventRecord>, message:string):Result<EventRecord> {
    if(!result.ok){setProblem(result.message);return result;}
    setEvents(previous=>previous.map(e=>e.occurrence.id===result.value.occurrence.id?result.value:e));
    setNotice(message);setProblem("");return result;
  }
  function save(draft:PlanOccurrence, dates:string[], excluded:string[], locations:Record<string,string>, mode:"keep"|"request-again"):Result<unknown> {
    if(editorId&&selected){
      const outcome=apply(amendEvent(selected,draft,mode,now,project),"変更を保存しました。");
      if(outcome.ok){setEditor(undefined);setEditorId(undefined);}
      return outcome;
    }
    const normalizedLocations=Object.fromEntries(Object.entries(locations).filter(([,v])=>v.trim()));
    const drafts=dates.length?seriesDrafts(draft,draft.id,dates,excluded,normalizedLocations):{ok:true as const,value:[draft]};
    if(!drafts.ok)return drafts;
    if(drafts.value.length===0)return fail("開催日を選んでください。");
    if(drafts.value.some(d=>events.some(e=>e.occurrence.id===d.id)))return fail("同じ公開操作は処理済みです。");
    const records:EventRecord[]=[];
    for(const d of drafts.value){
      const result=publishDraft(d,now,project);
      if(!result.ok)return result;
      records.push(result.value);
    }
    setDrafts(prev=>prev.filter(d=>d.id!==draft.id));setEvents(prev=>[...prev,...records]);setSelectedId(records[0]?.occurrence.id);setEditor(undefined);setEditorId(undefined);
    setNotice(`${records.length}件公開しました。`);setProblem("");return {ok:true,value:records};
  }
  function startNew() {
    const start = Date.parse(now)<Date.parse(SAMPLE_START)?SAMPLE_START:new Date(Date.parse(now)+7*86400000).toISOString();
    setEditor(makeDraft(roster.team,`synthetic-${events.length+drafts.length+1}-${Date.parse(now)}`,start));
    setEditorId(undefined);setCancelConfirm(false);setProblem("");
  }
  function setTime(nextNow:string, nextRoster=roster){
    if(Date.parse(nextNow)<Date.parse(now)){setProblem("確認時刻は前へ進めてください。初期化すると戻せます。");return;}
    const projection=projectDatedRoster(nextRoster);const refreshed:EventRecord[]=[];
    for(const record of events){const result=refreshTargets(record,nextNow,projection);
      if(!result.ok){setProblem(result.message);return;} refreshed.push(result.value);}
    setRoster(nextRoster);setEvents(refreshed);setNow(nextNow);setProblem("");setNotice("対象と開催状態を更新しました。確定済み履歴はそのままです。");
  }
  function addParticipant(){
    const n=roster.participants.length+1; const changes=roster.team.gradeEnabled?{name:`追加選手 ${n}`,manualGrade:{baseYear:2026,grade:4}}:{name:`参加者 ${n}`};
    try{ const updated=confirmed(roster,`sample-add-${n}`,[{kind:"participant-add",id:`P${n}`,input:changes,
      from:new Date(Date.parse(now)+9*3600000).toISOString().slice(0,10)}]); setTime(now,updated); }
    catch(e){setProblem(e instanceof Error?e.message:"名簿の更新に失敗しました。");}
  }
  return <main className="max-w-6xl mx-auto p-4 md:p-6 space-y-5 bg-background min-h-screen">
    <div className="border-b pb-3 flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="text-xl font-semibold">予定</h1><p className="text-sm text-muted-foreground mt-1">{roster.team.name} · 合成プレビュー</p></div>
      {perspective.operating&&!editor&&<Button onClick={startNew}>予定を作成</Button>}
    </div>
    <p className="text-sm" role="note">この画面は架空の名簿とメモリ内の記録だけを使います。実サービスへの登録や送信はありません。</p>
    <details className="border rounded-md p-3" open={testDetails} onToggle={e=>setTestDetails(e.currentTarget.open)}>
      <summary className="cursor-pointer font-medium min-h-9">合成シナリオの設定</summary>
      <div className="space-y-3 pt-3">
        <fieldset className="flex flex-wrap gap-2"><legend className="text-sm mb-2">合成名簿</legend>
          <Button size="sm" variant="outline" onClick={()=>reset(false)}>氏名のみ 10人で開始</Button>
          <Button size="sm" variant="outline" onClick={()=>reset(true)}>学年・グループ 8人で開始</Button>
          <Button size="sm" variant="outline" onClick={addParticipant}>参加者を追加</Button>
        </fieldset>
        <fieldset><legend className="text-sm mb-2">確認する利用者（試験用のみ）</legend>
          <div className="flex flex-wrap gap-2">{(Object.keys(PERSPECTIVES) as Perspective[]).map(k=><Button type="button" key={k} size="sm"
            variant={k===perspectiveKey?"secondary":"outline"} aria-pressed={k===perspectiveKey}
            onClick={()=>{setPerspectiveKey(k);setEditor(undefined);setEditorId(undefined);setProblem("");}}>{ROLE_NAMES[k]}</Button>)}</div>
        </fieldset>
        <div className="grid sm:grid-cols-2 items-end gap-2 max-w-[34rem]">
          <div className="space-y-1"><Label htmlFor="sample-now">合成時刻 日本時間</Label><Input id="sample-now" type="datetime-local"
            value={new Date(Date.parse(now)+9*3600000).toISOString().slice(0,16)}
            onChange={e=>{const n=fromJstInput(e.target.value);if(n)setTime(n);}}/></div>
          {selected&&<Button variant="outline" disabled={Date.parse(now)>=Date.parse(selected.occurrence.startsAt)} onClick={()=>setTime(selected.occurrence.startsAt)}>選択中の予定を開始・確定</Button>}
        </div>
        <p className="text-xs text-muted-foreground">上の選択は合成確認専用で、製品利用時の役職切替機能ではありません。</p>
      </div>
    </details>
    {notice&&<p role="status" className="text-sm bg-muted rounded-md p-2">{notice}</p>}
    {problem&&<p role="alert" className="text-sm text-destructive">{problem}</p>}
    {!editor&&<section className="border rounded-md p-4 flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="font-semibold">{unfinished? `未回答 ${unfinished}件`:"次の予定"}</h2>
        <p className="text-sm text-muted-foreground mt-1">{unfinished?"自分が回答する参加者のみ":nextEvent?`${jpTime(nextEvent.occurrence.meetingAt||nextEvent.occurrence.startsAt)} · ${nextEvent.occurrence.title}`:"予定がありません"}</p></div>
      {visible.some(x=>x.view.unfinishedIds.length>0)&&<Button onClick={()=>setSelectedId(visible.find(x=>x.view.unfinishedIds.length>0)?.record.occurrence.id)}>回答する</Button>}
      {!unfinished&&nextEvent&&<Button variant="outline" onClick={()=>setSelectedId(nextEvent.occurrence.id)}>予定を確認</Button>}
    </section>}
    {editor&&perspective.operating?<OccurrenceEditor roster={roster} draft={editor} now={now} onSave={save}
      key={editor.id+`:${editorId??"new"}`} editing={Boolean(editorId)} onSaveDraft={!editorId?(draft)=>{
        setDrafts(previous=>[...previous.filter(d=>d.id!==draft.id),draft]);setEditor(undefined);
        setNotice("下書きを保存しました。");setProblem("");
      }:undefined} onCancel={()=>{setEditor(undefined);setEditorId(undefined);}}/>:
    <div className="grid md:grid-cols-[minmax(16rem,1fr)_minmax(0,2fr)] gap-4">
      <section className="border rounded-md min-w-0 bg-card" aria-label="予定一覧">
        <h2 className="font-semibold border-b px-4 py-3">予定一覧</h2>
        {!visible.length&&<p className="text-sm text-muted-foreground p-4">{perspective.operating?"予定を作成してください。":"閲覧できる予定はありません。"}</p>}
        {perspective.operating&&drafts.length>0&&<ul className="border-b">
          {drafts.map(draft=><li key={draft.id} className="p-3 flex items-center justify-between gap-2">
            <span className="text-sm">{draft.title||"名称未入力"} · 下書き</span>
            <Button variant="outline" size="sm" onClick={()=>{setEditor(draft);setEditorId(undefined);}}>再開する</Button>
          </li>)}
        </ul>}
        <ul>{visible.sort((a,b)=>a.record.occurrence.startsAt.localeCompare(b.record.occurrence.startsAt)).map(({record,view})=>
          <li key={record.occurrence.id} className="border-b last:border-b-0">
            <button type="button" onClick={()=>{setSelectedId(record.occurrence.id);setCancelConfirm(false);setCorrection("");setProblem("");}}
              className={`w-full text-left px-4 py-3 hover:bg-muted focus-visible:outline focus-visible:outline-2 ${selectedId===record.occurrence.id?"bg-muted":""}`} aria-current={selectedId===record.occurrence.id?"true":undefined}>
              <p className="text-xs text-muted-foreground mb-1">{jpTime(record.occurrence.startsAt)} · {STATUS_TEXT[record.occurrence.status]}</p>
              <p className="font-medium">{record.occurrence.title}</p>
              <p className="text-sm mt-1">{record.occurrence.location??"場所未設定"}{view.unfinishedIds.length>0?` · 未回答 ${view.unfinishedIds.length}`:""}{perspective.operating?` · 回答 ${counts(record).answered}/${counts(record).target}`:""}</p>
            </button>
          </li>)}</ul>
      </section>
      {selected&&selectedView?.bodyVisible?<article className="border rounded-md p-4 md:p-5 space-y-4 min-w-0 bg-card">
        <div className="flex flex-wrap items-start justify-between gap-2"><div>
          <p className="text-sm text-muted-foreground">{STATUS_TEXT[selected.occurrence.status]}</p>
          <h2 className="text-xl font-semibold mt-1">{selected.occurrence.title}</h2></div>
          <Button variant="ghost" onClick={()=>setSelectedId(undefined)}>一覧に戻る</Button></div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt>集合</dt><dd>{jpTime(selected.occurrence.meetingAt)}</dd>
          <dt>開始</dt><dd>{jpTime(selected.occurrence.startsAt)}</dd>
          <dt>終了</dt><dd>{jpTime(selected.occurrence.endsAt)}</dd>
          <dt>場所</dt><dd>{selected.occurrence.location||"未設定"}</dd>
          <dt>回答締切</dt><dd>{jpTime(selected.occurrence.deadlineAt)}</dd>
        </dl>
        {selectedView.responseIds.length>0&&<section className="space-y-3 border-t pt-3">
          <h3 className="font-semibold">出欠回答</h3>
          {selectedView.responseIds.map(id=><EventAnswerRow key={`${selected.occurrence.id}:${id}`}
            record={selected} participantId={id} participantName={selected.slots.find(s=>s.participantId===id)?.participantName??name(id)} now={now}
            onAnswer={(input:AnswerInput)=>apply(saveAnswer(selected,input,now),"回答を保存しました。")}/>)}
        </section>}
        {perspective.operating&&<section className="space-y-3 border-t pt-3">
          <h3 className="font-semibold">回答の状況</h3>
          <dl className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm">
            {[["対象",counts(selected).target],["回答済",counts(selected).answered],["未回答",counts(selected).unanswered],["参加予定",counts(selected).plannedPresent]].map(([label,count])=>
              <div key={label} className="border rounded-md p-2"><dt>{label}</dt><dd className="text-xl font-semibold">{count}</dd></div>)}
          </dl>
          <p className="text-sm">閲覧：{describeAudience(selected.occurrence.audience)} · {selected.occurrence.targetMode==="fixed"?"対象固定":"対象自動更新"}</p>
          <details><summary className="cursor-pointer text-sm min-h-9">対象・回答を確認</summary>
            <ul className="divide-y text-sm">{selected.slots.filter(s=>s.state==="active").map(s=>{
              const answer=selected.currentAnswers.find(a=>a.participantId===s.participantId);
              return <li className="py-2 flex justify-between gap-2" key={s.participantId}><span>{s.participantName}</span><span>{selected.requiresAnswerAgain.includes(s.participantId)?"再回答待ち":answer?RESPONSE_LABELS[answer.status]:"未回答"}</span></li>;
            })}</ul>
          </details>
          <div className="flex flex-wrap gap-2">
            {selected.occurrence.status==="published"&&<><Button variant="outline" onClick={()=>{setEditor(selected.occurrence);setEditorId(selected.occurrence.id);}}>変更する</Button>
              <Button variant="outline" onClick={()=>setCancelConfirm(true)}>中止する</Button></>}
            <Button variant="outline" onClick={()=>{const at=new Date(Math.max(Date.parse(now)+7*86400000,Date.parse(selected.occurrence.startsAt)+7*86400000)).toISOString();
              setEditor(duplicateEvent(selected,`copy-${events.length+1}-${Date.parse(now)}`,at));setEditorId(undefined);}}>複製</Button>
          </div>
          {cancelConfirm&&<div className="rounded-md border p-3 space-y-2"><p className="text-sm">この回だけ中止します。確定済みの回答・履歴は残ります。</p>
            <div className="flex gap-2"><Button variant="outline" onClick={()=>setCancelConfirm(false)}>戻る</Button>
              <Button variant="destructive" onClick={()=>{apply(cancelEvent(selected,now),"中止しました。");setCancelConfirm(false);}}>この回を中止</Button></div>
          </div>}
          {selected.occurrence.status==="finalized"&&<details className="border rounded-md p-3"><summary className="cursor-pointer text-sm min-h-9">開催後の回答訂正</summary>
            <form className="space-y-3" onSubmit={e=>{e.preventDefault(); const result=apply(correctAnswer(selected,{participantId:correctedId,status:correctedStatus},correction,now),"訂正を記録しました。");if(result.ok){setCorrection("");setCorrectedId("");}}}>
              <label className="block text-sm">参加者<select required className="mt-1 h-10 border rounded-md w-full bg-background" value={correctedId} onChange={e=>setCorrectedId(e.target.value)}><option value="">参加者を選択</option>{selected.slots.filter(s=>s.state==="active").map(s=><option key={s.participantId} value={s.participantId}>{s.participantName}</option>)}</select></label>
              <label className="block text-sm">訂正内容<select className="mt-1 h-10 rounded-md border w-full bg-background" value={correctedStatus} onChange={e=>setCorrectedStatus(e.target.value as ResponseStatus)}><option value="present">出席</option><option value="absent">欠席</option></select></label>
              <label className="block text-sm">訂正理由<Input required value={correction} onChange={e=>setCorrection(e.target.value)}/></label>
              <Button type="submit" disabled={!correctedId||!correction.trim()}>訂正を記録</Button>
            </form>
          </details>}
          <details><summary className="cursor-pointer text-sm min-h-9">変更・訂正の履歴</summary>
            <ul className="space-y-2 text-sm">{selected.audit.map((a,index)=><li key={index}>{jpTime(a.at)} · {a.detail}</li>)}</ul>
            <p className="mt-2 text-xs text-muted-foreground">回答履歴：{selected.answerHistory.length}件。対象から外れた回答も保持。</p>
          </details>
        </section>}
      </article>:<div className="border rounded-md p-4 text-sm text-muted-foreground">一覧から予定を選んでください。</div>}
    </div>}
  </main>;
}
