"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { type ResponseTargetPlan, type TargetCondition } from "@/lib/attendance-web/contracts";
import type { RosterState } from "@/features/attendance-roster/model";
import { gradeLabel } from "@/features/attendance-roster/grade";
import { describeAudience, japanDate, previewTargets, seriesDrafts, type PlanOccurrence, type Result } from "./model";
import { projectDatedRoster } from "./fixtures";

function jstInput(value?: string) {
  return value ? new Date(Date.parse(value) + 9 * 60 * 60 * 1000).toISOString().slice(0, 16) : "";
}
export function fromJstInput(value: string) {
  return value ? new Date(value + ":00+09:00").toISOString() : undefined;
}
function toggle<T>(values: T[], item: T): T[] { return values.includes(item) ? values.filter(value => value !== item) : [...values, item]; }
function planKind(plan: ResponseTargetPlan) {
  return plan.mode === "fixed" ? "individual" : plan.mode;
}
export interface OccurrenceEditorProps {
  roster: RosterState;
  draft: PlanOccurrence;
  now: string;
  onSave: (draft: PlanOccurrence, seriesDates: string[], excluded: string[], locations: Record<string,string>, responseMode: "keep"|"request-again") => Result<unknown>;
  onCancel: () => void;
  onSaveDraft?: (draft: PlanOccurrence) => void;
  editing?: boolean;
  onDirtyChange?: (dirty:boolean) => void;
}
export function OccurrenceEditor({roster, draft, now, onSave, onCancel, onSaveDraft, editing=false, onDirtyChange}: OccurrenceEditorProps) {
  const [form, setForm] = useState(draft);
  const [error, setError] = useState("");
  const [advanced, setAdvanced] = useState(false);
  const [review, setReview] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [days, setDays] = useState(3);
  const [excluded, setExcluded] = useState<string[]>([]);
  const [locations, setLocations] = useState<Record<string,string>>({});
  const [responseMode, setResponseMode] = useState<"keep"|"request-again">("keep");
  const update = (change: Partial<PlanOccurrence>) => {
    setForm(previous=>({...previous,...change}));
    onDirtyChange?.(true);
    setError("");
    setReview(false);
  };
  const projected = projectDatedRoster(roster)(form.teamId,form.startsAt,now);
  const preview=previewTargets(form.targetPlan,projected,form.capacity);
  const kind=planKind(form.targetPlan);
  const rows=form.targetPlan.mode==="conditions" ? form.targetPlan.conditions : [];
  const explicit=form.targetPlan.mode==="conditions" ? form.targetPlan.explicitParticipantIds : form.targetPlan.mode==="fixed"?form.targetPlan.participantIds:[];
  const gradeOptions=projected.knownGrades;
  const dates=repeat?Array.from({length:Math.min(52, Math.max(1,Number.isFinite(days)?days:1))},(_,i)=>
    japanDate(new Date(Date.parse(form.startsAt)+i*7*24*60*60*1000).toISOString())):[];
  const repeated=repeat&&review?seriesDrafts(form,form.id,dates,excluded,locations):undefined;
  const updateRow=(index:number, row:TargetCondition)=>update({targetPlan:{mode:"conditions",conditions:rows.map((r,i)=>i===index?row:r),explicitParticipantIds:explicit}});
  function prepare() {
    if (!form.title.trim()) {setError("予定名を入力してください。");return;}
    if (!preview.ok) {setError(preview.message);return;}
    if (preview.value.overflow) {setError("定員を超えています。参加対象を確認してください。");return;}
    if (repeat && dates.every(d=>excluded.includes(d))) {setError("開催日を1日以上選んでください。");return;}
    setReview(true);
  }
  function commit() {
    const result=onSave(form,dates,excluded,locations,responseMode);
    if (!result.ok) setError(result.message); else onDirtyChange?.(false);
  }
  return <section className="rounded-md border bg-card p-4 md:p-5 space-y-5">
    <h2 className="text-lg font-semibold">{editing?"予定の変更":"予定を作成"}</h2>
    <form className="space-y-5" onSubmit={e=>{e.preventDefault();if(review)commit();else prepare();}}>
      <div className="space-y-2"><Label htmlFor="event-title">予定名</Label>
        <Input id="event-title" required value={form.title} onChange={e=>update({title:e.target.value})} maxLength={100}/>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {(["meetingAt","startsAt","endsAt"] as const).map((field,i)=><div className="space-y-2" key={field}>
          <Label htmlFor={field}>{["集合（任意）","開始","終了（任意）"][i]}・日本時間</Label>
          <Input id={field} required={field==="startsAt"} type="datetime-local" value={jstInput(form[field])}
            onChange={e=>{if(field==="startsAt"&&!e.target.value)return;update({[field]:fromJstInput(e.target.value)});}}/>
        </div>)}
        <div className="space-y-2"><Label htmlFor="venue">場所</Label>
          <Input id="venue" value={form.location??""} onChange={e=>update({location:e.target.value})} />
        </div>
      </div>
      <fieldset className="space-y-3">
        <legend className="font-semibold">参加対象</legend>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant={kind==="all"?"secondary":"outline"} aria-pressed={kind==="all"}
            onClick={()=>update({targetPlan:{mode:"all"}})}>チーム全員</Button>
          {roster.team.gradeEnabled||roster.groups.length>0 ? <Button type="button" variant={kind==="conditions"?"secondary":"outline"} aria-pressed={kind==="conditions"}
            onClick={()=>update({targetPlan:{mode:"conditions",conditions:[{grades:[],groupIds:[]}],explicitParticipantIds:[]}})}>学年・グループ</Button>:null}
          <Button type="button" variant={kind==="individual"?"secondary":"outline"} aria-pressed={kind==="individual"}
            onClick={()=>update({targetMode:"fixed",targetPlan:{mode:"fixed",participantIds:[]}})}>個別選択</Button>
        </div>
        {kind==="conditions"&&<div className="space-y-3">
          {rows.map((row,index)=><fieldset key={index} className="rounded-md border p-3 space-y-3">
            <legend className="px-1 text-sm">{index===0?"対象":`追加の対象 ${index+1}`}</legend>
            {roster.team.gradeEnabled&&<div><p className="text-sm mb-2">学年</p><div className="flex flex-wrap gap-2 max-h-36 overflow-auto">
              {gradeOptions.map(grade=><label key={grade} className="inline-flex items-center gap-1 min-h-9 text-sm">
                <input type="checkbox" checked={row.grades.includes(grade)} onChange={()=>updateRow(index,{...row,grades:toggle(row.grades,grade)})}/>{gradeLabel(grade)}
              </label>)}
            </div></div>}
            {roster.groups.length>0&&<div><p className="text-sm mb-2">{row.grades.length?"そのうちグループで絞る":"グループ"}</p>
              <div className="flex flex-wrap gap-3">{roster.groups.map(group=><label className="inline-flex items-center gap-2 min-h-9 text-sm" key={group.id}>
                <input type="checkbox" checked={row.groupIds.includes(group.id)} onChange={()=>updateRow(index,{...row,groupIds:toggle(row.groupIds,group.id)})}/>{group.name}
              </label>)}</div></div>}
            <Button type="button" size="sm" variant="ghost" onClick={()=>update({targetPlan:{mode:"conditions",conditions:rows.filter((_,i)=>i!==index),explicitParticipantIds:explicit}})}>この対象を削除</Button>
          </fieldset>)}
          <Button type="button" variant="outline" onClick={()=>update({targetPlan:{mode:"conditions",conditions:[...rows,{grades:[],groupIds:[]}],explicitParticipantIds:explicit}})}>対象を追加</Button>
        </div>}
        {(kind==="conditions"||kind==="individual")&&<details>
          <summary className="cursor-pointer text-sm min-h-9">個別の参加者 {explicit.length?(`${explicit.length}人`):""}</summary>
          <div className="grid grid-cols-2 gap-2 mt-2">{projected.candidates.map(p=><label key={p.id} className="flex items-center gap-2 text-sm min-h-9">
            <input type="checkbox" checked={explicit.includes(p.id)} onChange={()=>update({targetPlan:form.targetPlan.mode==="fixed"?
              {mode:"fixed",participantIds:toggle(explicit,p.id)}:{mode:"conditions",conditions:rows,explicitParticipantIds:toggle(explicit,p.id)}})}/>{p.name}
          </label>)}</div>
        </details>}
        <div aria-live="polite" className="bg-muted/40 rounded-md px-3 py-2">
          {preview.ok ? <><p className="font-semibold">回答対象 {preview.value.count}人</p>
            {preview.value.vacancies!==undefined&&<p className="text-sm">空き {preview.value.vacancies}人・超過 {preview.value.overflow}人</p>}
            <details className="text-sm"><summary className="cursor-pointer mt-1">対象を確認</summary>
              <ul className="mt-2 grid grid-cols-2 gap-1">{preview.value.participants.map(p=><li key={p.id}>{p.name}</li>)}</ul></details>
            {preview.value.count===0&&<p className="text-sm">現在の適格参加者は0人です。明確な次年度予定は先行公開できます。</p>}
          </>:<p className="text-sm">{preview.message}</p>}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <p className="text-sm">閲覧範囲：{describeAudience(form.audience)}</p>
        <Button type="button" variant="ghost" aria-expanded={advanced} onClick={()=>setAdvanced(v=>!v)}>{advanced?"詳細設定を閉じる":"詳細設定"}</Button>
      </div>
      {advanced&&<div className="space-y-4 bg-muted/30 rounded-md p-3">
        <fieldset><legend className="font-medium text-sm mb-2">閲覧できる人</legend>
          <div className="flex flex-wrap gap-4">{(["response-targets","team-all"] as const).map(v=><label key={v} className="flex gap-2 items-center text-sm min-h-9">
            <input type="radio" name="audience" checked={form.audience===v} onChange={()=>update({audience:v})}/>{describeAudience(v)}
          </label>)}</div>
        </fieldset>
        <fieldset><legend className="font-medium text-sm mb-2">参加対象の更新</legend>
          <div className="flex flex-wrap gap-4">{(["dynamic","fixed"] as const).map(v=><label key={v} className="flex gap-2 items-center text-sm min-h-9">
            <input type="radio" name="target-mode" checked={form.targetMode===v}
              disabled={v==="dynamic"&&form.targetPlan.mode==="fixed"} onChange={()=>update({targetMode:v,capacity:v==="dynamic"?undefined:form.capacity})}/>{v==="dynamic"?"入退団・所属に合わせる":"今回の対象を固定"}
          </label>)}</div>
          {form.targetMode==="fixed"&&<div className="space-y-2 max-w-[12rem]"><Label htmlFor="capacity">定員（任意）</Label>
            <Input id="capacity" type="number" min={1} value={form.capacity??""} onChange={e=>update({capacity:e.target.value?Number(e.target.value):undefined})}/></div>}
        </fieldset>
        <div className="space-y-2"><Label htmlFor="deadline">回答締切（任意）・日本時間</Label>
          <Input id="deadline" type="datetime-local" value={jstInput(form.deadlineAt)} onChange={e=>update({deadlineAt:fromJstInput(e.target.value)})}/>
          <label className="flex gap-2 items-start text-sm"><input type="checkbox" checked={form.lateNewTarget==="strict"} onChange={e=>update({lateNewTarget:e.target.checked?"strict":"first-until-start"})}/>新しく対象になった参加者にも締切を適用する</label>
        </div>
      </div>}
      {!editing&&<section className="border-t pt-3 space-y-3">
        <label className="flex items-center gap-2"><input type="checkbox" checked={repeat} onChange={e=>{setRepeat(e.target.checked);setReview(false);onDirtyChange?.(true);}}/>毎週繰り返す</label>
        {repeat&&<><div className="space-y-2 max-w-[12rem]"><Label htmlFor="days">回数（1〜52回）</Label>
          <Input id="days" type="number" min={1} max={52} value={days} onChange={e=>{setDays(Number(e.target.value));setReview(false);onDirtyChange?.(true);}}/></div>
          <ul className="space-y-2">{dates.map(date=><li key={date} className="flex flex-wrap items-center gap-2 rounded-md border p-2">
            <label className="min-h-9 flex items-center gap-2 text-sm"><input type="checkbox" checked={!excluded.includes(date)} onChange={()=>{setExcluded(v=>toggle(v,date));setReview(false);onDirtyChange?.(true);}}/>{date}</label>
            {!excluded.includes(date)&&<Input aria-label={`${date}の会場`} placeholder="会場の変更（任意）" className="flex-1 min-w-32" value={locations[date]??""} onChange={e=>{setLocations(v=>({...v,[date]:e.target.value}));setReview(false);onDirtyChange?.(true);}}/>}
          </li>)}</ul></>}
      </section>}
      {editing&&<fieldset className="space-y-2"><legend className="text-sm font-semibold">現在の回答</legend>
        {(["keep","request-again"] as const).map(v=><label key={v} className="flex items-center gap-2 text-sm min-h-9"><input type="radio" name="change-mode" checked={responseMode===v} onChange={()=>{setResponseMode(v);setReview(false);onDirtyChange?.(true);}}/>{v==="keep"?"維持する":"再回答を求める"}</label>)}
      </fieldset>}
      {review&&preview.ok&&<div className="rounded-md border p-3" aria-live="polite">
        <p className="font-semibold">{form.title}</p>
        <p className="text-sm mt-1">{repeat?`${dates.filter(d=>!excluded.includes(d)).length}回`:jstInput(form.startsAt).replace("T"," ")}・回答対象 {preview.value.count}人（基準日）・閲覧 {describeAudience(form.audience)}</p>
        {repeated?.ok&&<ul className="mt-2 space-y-1 text-sm">{repeated.value.map(d=>{
          const target=previewTargets(d.targetPlan,projectDatedRoster(roster)(d.teamId,d.startsAt,now),d.capacity);
          return <li key={d.id}>{japanDate(d.startsAt)} · {target.ok?`回答対象 ${target.value.count}人`:target.message}</li>;
        })}</ul>}
        <p className="text-xs mt-2 text-muted-foreground">合成画面内に保存します。実際の通知は送信しません。</p>
      </div>}
      {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={()=>{onCancel();onDirtyChange?.(false);}}>戻る</Button>
        {onSaveDraft&&!repeat&&<Button type="button" variant="outline" onClick={()=>onSaveDraft(form)}>下書き保存</Button>}
        <Button type="submit">{review?(editing?"変更を保存":"公開する"):editing?"変更を確認":"公開前に確認"}</Button>
      </div>
    </form>
  </section>;
}
