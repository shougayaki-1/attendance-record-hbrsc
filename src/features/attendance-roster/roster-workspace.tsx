"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { DateKey, Team, ParticipantLink } from "@/lib/attendance-web/contracts";
import { academicYear, gradeLabel, gradeAt } from "./grade";
import { activeGroups, changeRoster, newRoster, previewYear, queryRoster, type ParticipantInput, type RosterCommand, type RosterCommitRequest, type RosterResult, type RosterState } from "./model";
import type { CsvPreview } from "./csv";
import { SAMPLE_DAY } from "./fixtures";

const button = "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-50";
const primary = button+" border-blue-700 bg-blue-700 text-white hover:bg-blue-800";
const input = "w-full min-w-0 rounded-md border border-slate-300 px-3 py-2 text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-700";
const label = "grid min-w-0 gap-1.5 text-sm font-medium";
const gradeChoices = Array.from({length:16},(_,i)=>i+1);
function identify(prefix:string) { return prefix+":"+crypto.randomUUID(); }
export interface RosterWorkspaceProps {
  initialState?: RosterState;
  controlledState?: RosterState | null;
  onCommit?: (request: RosterCommitRequest) => RosterResult;
  onDirtyChange?: (dirty:boolean) => void;
  initialPanel?: Panel;
  on?: DateKey;
  onChange?: (state: RosterState) => void;
  links?: readonly ParticipantLink[];
}
export type Panel = "roster" | "group" | "settings" | "year" | "csv";
type PersonForm = {id?:string; name:string; birthday:string; manual:string; baseYear:string; groups:string[]; mode:"auto"|"manual"; date:DateKey; continuous:boolean;groupsEdited:boolean};
const emptyPerson=(on:DateKey):PersonForm=>({name:"",birthday:"",manual:"",baseYear:String(academicYear(on)),groups:[],mode:"auto",date:on,continuous:false,groupsEdited:false});

function commitChange(request:RosterCommitRequest,state:RosterState|undefined,controlled:boolean,onCommit:RosterWorkspaceProps["onCommit"]):RosterResult {
  if(onCommit)return onCommit(request);
  if(controlled)return {state:"rejected",message:"共通の保存先を接続してください"};
  if(request.kind==="create")return {state:"confirmed",value:newRoster(request.id,request.name),writes:1};
  if(!state)return {state:"rejected",message:"チームを作成してください"};
  return changeRoster(state,request.operationId,request.expectedRevision,request.commands);
}
function dirtyForm(input:{person:unknown;period:unknown;groupName:string;category:string;settings:Team|undefined;
  team?:Team;name:string;panel:Panel;csv:CsvPreview|undefined;csvText:string}):boolean {
  if(input.person||input.period||input.groupName.trim()||input.category.trim())return true;
  if(input.panel==="settings"&&input.team&&input.settings)return JSON.stringify(input.team)!==JSON.stringify(input.settings);
  if(input.panel==="csv")return !!input.csv||input.csvText!=="氏名\n";
  return !input.team&&Boolean(input.name.trim());
}
export function RosterWorkspace({initialState,controlledState,onCommit,onDirtyChange,initialPanel="roster",on=SAMPLE_DAY,onChange,links}:RosterWorkspaceProps) {
  const [localState,setState]=useState<RosterState|undefined>(initialState);
  const state=controlledState===undefined?localState:controlledState??undefined;
  const setConfirmed=(next:RosterState)=>{if(controlledState===undefined)setState(next);onChange?.(next);};
  const [teamName,setTeamName]=useState(initialState?.team.name??"");
  const [panel,setPanel]=useState<Panel>(initialPanel);
  const [search,setSearch]=useState("");
  const [grade,setGrade]=useState<number|"unknown"|undefined>();
  const [linkStatus,setLinkStatus]=useState<"linked"|"unlinked"|undefined>();
  const [group,setGroup]=useState<string|undefined>();
  const [status,setStatus]=useState<"active"|"inactive"|"all">("active");
  const [cursor,setCursor]=useState<string|null>(null);
  const [cursorHistory,setCursorHistory]=useState<(string|null)[]>([]);
  const [notice,setNotice]=useState("");
  const [error,setError]=useState("");
  const [person,setPerson]=useState<PersonForm|undefined>();
  const [groupEdit,setGroupEdit]=useState<{id?:string;name:string;categoryId:string}>({name:"",categoryId:""});
  const [category,setCategory]=useState("");
  const [showCategory,setShowCategory]=useState(false);
  const [teamSettings,setTeamSettings]=useState<Team|undefined>();
  const [yearDate,setYearDate]=useState(String(academicYear(on)+1)+"-04-01");
  const [csvText,setCsvText]=useState("氏名\n");
  const [csv,setCsv]=useState<CsvPreview>();
  const [busy,setBusy]=useState(false);
  const [period,setPeriod]=useState<{id:string;action:"leave"|"enroll";date:DateKey}>();
  const dirty=dirtyForm({person,period,groupName:groupEdit.name,category,settings:teamSettings,
    team:state?.team,name:teamName,panel,csv,csvText});
  useEffect(()=>{onDirtyChange?.(dirty);},[onDirtyChange,dirty]);
  const page=useMemo(()=>state?queryRoster(state,{on,search,grade,group,status,cursor,links,linkStatus}):undefined,[state,on,search,grade,group,status,cursor,links,linkStatus]);
  const year=useMemo(()=> {try {return state?previewYear(state,on,yearDate):undefined;} catch {return undefined;}},[state,on,yearDate]);

  function apply(commands:RosterCommand[],success:string) {
    if(!state)return false;
    const operationId=identify("operation");
    const next=commitChange({kind:"change",operationId,expectedRevision:state.revision,commands},state,controlledState!==undefined,onCommit);
    if(next.state==="conflict"||next.state==="rejected"){setError(next.message);setNotice("");return false;}
    setConfirmed(next.value);setError("");setNotice(next.state==="unchanged"?"変更はありません":success);return true;
  }
  function resetPage(){setCursor(null);setCursorHistory([]);}
  function teamCreate(e:FormEvent){
    e.preventDefault();
    try {
      const id=identify("team");
      const next=commitChange({kind:"create",operationId:identify("operation"),id,name:teamName},state,controlledState!==undefined,onCommit);
      if(next.state==="rejected"||next.state==="conflict"){setError(next.message);setNotice("");return;}
      setConfirmed(next.value);setNotice("チームを作成しました");setError("");
    }catch(err){setError(err instanceof Error?err.message:"作成できませんでした");}
  }
  function edit(id:string){if(!state)return;const p=state.participants.find(p=>p.id===id);if(!p)return;
    setPerson({...emptyPerson(on),id:p.id,name:p.name,birthday:p.dateOfBirth??"",manual:p.manualGrade?String(p.manualGrade.grade):"",baseYear:p.manualGrade?String(p.manualGrade.baseYear):String(academicYear(on)),mode:p.manualGrade?"manual":"auto",groups:activeGroups(state,id,on)});
  }
  function changePerson(changes:Partial<PersonForm>){setPerson(prev=>prev?{...prev,...changes}:prev);}
  function submitPerson(e:FormEvent){e.preventDefault();if(!person||!state)return;
    const data:ParticipantInput={name:person.name,
      ...(state.team.gradeEnabled&&person.birthday?{dateOfBirth:person.birthday}:{}),
      ...(state.team.gradeEnabled&&person.mode==="manual"&&person.manual?{manualGrade:{grade:Number(person.manual),baseYear:Number(person.baseYear)}}:{})};
    if(!state.team.gradeEnabled && person.id){const old=state.participants.find(p=>p.id===person.id);
      if(old?.dateOfBirth)data.dateOfBirth=old.dateOfBirth;if(old?.manualGrade)data.manualGrade=old.manualGrade;}
    const id=person.id??identify("participant");
    const commands:RosterCommand[]=person.id?[{kind:"participant-edit",id,input:data}]:
      [{kind:"participant-add",id,input:data,from:person.date,groupIds:person.groups}];
    if(person.id&&person.groupsEdited&&activeGroups(state,person.id,person.date).join("|")!==[...person.groups].sort().join("|"))
      commands.push({kind:"membership",id,groupIds:person.groups,effective:person.date});
    if(apply(commands,person.id?"変更を保存しました":"参加者を追加しました")){
      setPerson(!person.id&&person.continuous?{...emptyPerson(on),continuous:true}:undefined); resetPage();
    }
  }
  function openSettings(){if(!state)return;setTeamSettings({...state.team});setPanel("settings");}
  async function inspect(){if(!state)return;setBusy(true);setError("");setCsv(undefined);try{const mod=await import("./csv");setCsv(await mod.inspectCsv(state,csvText,on,identify("import")));}catch{setError("CSVを確認できませんでした");}finally{setBusy(false);}}
  async function saveCsv(){if(!state||!csv)return;setBusy(true);try{const mod=await import("./csv");
    const checked=mod.applyCsv(state,csv);
    const result=checked.state==="rejected"||checked.state==="conflict"?checked:
      commitChange({kind:"change",operationId:csv.operationId,expectedRevision:csv.revision,commands:csv.rows.flatMap(row=>row.command??[])},state,controlledState!==undefined,onCommit);
    if(result.state==="confirmed"||result.state==="unchanged"){setConfirmed(result.value);setNotice(result.state==="unchanged"?"変更はありません":"CSVの登録を完了しました");setError("");setCsv(undefined);setCsvText("氏名\n");resetPage();}else{setError(result.message);}
  }catch{setError("結果を確認できませんでした");}finally{setBusy(false);}}
  async function exportCsv(){if(!state)return;try{const mod=await import("./csv");const url=URL.createObjectURL(new Blob([mod.exportRosterCsv(state,on)],{type:"text/csv;charset=utf-8"}));const anchor=document.createElement("a");anchor.href=url;anchor.download="attendance-roster.csv";anchor.click();URL.revokeObjectURL(url);}catch{setError("CSVを出力できませんでした");}}

  return <section aria-label="チームと名簿" className="mx-auto max-w-5xl space-y-5 px-4 py-5 text-slate-900">
    {error&&<p role="alert" className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</p>}
    {notice&&<p role="status" className="text-sm text-slate-700">{notice}</p>}
    {!state?<form onSubmit={teamCreate} className="mx-auto grid max-w-md gap-4">
      <h1 className="text-xl font-semibold">チームを作成</h1>
      <label className={label}>チーム名<input required autoFocus className={input} value={teamName} onChange={e=>setTeamName(e.target.value)}/></label>
      <button className={primary}>作成する</button>
    </form>:<>
      <header className="space-y-3">
        <h1 className="text-xl font-semibold">{state.team.name}</h1>
        <nav aria-label="名簿の管理" className="flex flex-wrap gap-1 border-b pb-2">
          {([["roster","名簿"],["group","グループ"],["settings","チーム設定"],["year","年度"],["csv","CSV"]] as const).map(([k,text])=>
            <button key={k} type="button" aria-current={panel===k?"page":undefined} onClick={()=>{if(k==="settings") openSettings(); else setPanel(k);setError("");}} className={panel===k?primary:button}>{text}</button>)}
        </nav>
      </header>
      {panel==="roster"&&<>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">メンバー</h2>
          <button className={primary} onClick={()=>setPerson(emptyPerson(on))}>追加</button>
        </div>
        {state.participants.length===0&&<div className="space-y-2 rounded-md border border-slate-200 p-4">
          <p>最初のメンバーを追加しましょう。</p>
          <div className="flex flex-wrap gap-2">{!state.team.gradeEnabled&&<button className={button} onClick={openSettings}>学年で管理する</button>}
            {!state.groups.length&&<button className={button} onClick={()=>setPanel("group")}>グループを作る</button>}</div>
        </div>}
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <label className={label}>氏名検索<input className={input} value={search} onChange={e=>{setSearch(e.target.value);resetPage();}} placeholder="名前から探す"/></label>
          <label className={label}>在籍状況<select className={input} value={status} onChange={e=>{setStatus(e.target.value as typeof status);resetPage();}}><option value="active">在籍中</option><option value="inactive">在籍終了</option><option value="all">全員</option></select></label>
          {state.team.gradeEnabled&&<label className={label}>学年<select className={input} value={grade??""} onChange={e=>{setGrade(e.target.value==="unknown"?"unknown":e.target.value?Number(e.target.value):undefined);resetPage();}}><option value="">すべて</option>{gradeChoices.map(n=><option key={n} value={n}>{gradeLabel(n)}</option>)}<option value="unknown">未設定</option></select></label>}
          {links&&<label className={label}>連携状況<select className={input} value={linkStatus??""} onChange={e=>{setLinkStatus(e.target.value?e.target.value as "linked"|"unlinked":undefined);resetPage();}}><option value="">すべて</option><option value="linked">連携済み</option><option value="unlinked">未連携</option></select></label>}
          {state.groups.length>0&&<label className={label}>グループ<select className={input} value={group??""} onChange={e=>{setGroup(e.target.value||undefined);resetPage();}}><option value="">すべて</option>{state.groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label>}
        </div>
        {person&&<form onSubmit={submitPerson} className="space-y-4 rounded-md border border-slate-300 p-4">
          <div className="flex items-center justify-between"><h3 className="font-semibold">{person.id?"メンバー編集":"メンバー追加"}</h3><button type="button" className={button} onClick={()=>setPerson(undefined)}>閉じる</button></div>
          <label className={label}>氏名<input required autoFocus className={input} value={person.name} onChange={e=>changePerson({name:e.target.value})}/></label>
          {state.team.gradeEnabled&&<>
            {person.mode==="auto"?<>
              <label className={label}>生年月日（任意）<input className={input} type="date" value={person.birthday} onChange={e=>changePerson({birthday:e.target.value})}/></label>
              <p className="text-sm">学年：{gradeLabel(gradeAt({id:"preview",teamId:state.team.id,name:person.name,dateOfBirth:person.birthday||undefined},on))}</p>
              <button type="button" className={button} onClick={()=>changePerson({mode:"manual"})}>生年月日がわからない・学年を修正する</button>
            </>:<>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className={label}>学年<select className={input} value={person.manual} onChange={e=>changePerson({manual:e.target.value})}><option value="">未設定</option>{gradeChoices.map(n=><option key={n} value={n}>{gradeLabel(n)}</option>)}</select></label>
                <label className={label}>基準年度<input className={input} type="number" min="1900" max="9999" value={person.baseYear} onChange={e=>changePerson({baseYear:e.target.value})}/></label>
              </div><button type="button" className={button} onClick={()=>changePerson({mode:"auto"})}>生年月日で計算する</button>
            </>}
          </>}
          {state.groups.length>0&&<fieldset className="grid gap-2"><legend className="mb-2 font-medium">所属グループ（任意）</legend>
            {state.groups.map(g=><label className="flex items-center gap-2 text-sm" key={g.id}><input type="checkbox" checked={person.groups.includes(g.id)} onChange={e=>changePerson({groupsEdited:true,groups:e.target.checked?[...person.groups,g.id]:person.groups.filter(x=>x!==g.id)})}/>{g.name}</label>)}
          </fieldset>}
          {!person.id&&<label className="flex items-center gap-2"><input type="checkbox" checked={person.continuous} onChange={e=>changePerson({continuous:e.target.checked})}/>連続して追加する</label>}
          {(state.groups.length>0||!person.id)&&<details><summary className="cursor-pointer text-sm">適用日の変更</summary>
            <label className={label}>{person.id?"グループ変更日":"在籍開始日"}<input type="date" required className={input} value={person.date} onChange={e=>changePerson({date:e.target.value,...(person.id?{groups:activeGroups(state,person.id,e.target.value),groupsEdited:false}:{})})}/></label></details>}
          <button className={primary}>{person.id?"保存する":person.continuous?"保存して次を追加":"追加する"}</button>
        </form>}
        <p className="text-sm text-slate-600">{page?.total??0}人</p>
        <ul className="divide-y rounded-md border border-slate-200">
          {page?.items.map(row=><li key={row.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
            <button className="min-w-0 grow text-left font-medium hover:underline" onClick={()=>edit(row.id)}>{row.name}<span className="ml-2 text-xs text-slate-500">{state.team.gradeEnabled?gradeLabel(row.grade):""}{!row.active?"　退団":""}{row.linked===undefined?"":row.linked?"　連携済み":"　未連携"}</span>
            {row.groupIds.length>0&&<span className="block text-xs font-normal text-slate-600">{row.groupIds.map(id=>state.groups.find(g=>g.id===id)?.name).filter(Boolean).join("、")}</span>}</button>
            <button className={button} onClick={()=>setPeriod({id:row.id,action:row.active?"leave":"enroll",date:on})}>{row.active?"在籍終了":"再入団"}</button>
          </li>)}
          {!page?.items.length&&<li className="p-3 text-sm text-slate-600">該当する参加者はいません。</li>}
        </ul>
        <div className="flex justify-end gap-2"><button className={button} disabled={cursorHistory.length===0} onClick={()=>{setCursor(cursorHistory.at(-1)??null);setCursorHistory(v=>v.slice(0,-1));}}>前へ</button>
          <button className={button} disabled={!page?.nextCursor} onClick={()=>{setCursorHistory(v=>[...v,cursor]);setCursor(page?.nextCursor??null);}}>次へ</button></div>
        {period&&<form className="space-y-3 rounded-md border p-3" onSubmit={e=>{e.preventDefault();if(apply([period.action==="leave"?{kind:"participant-leave",id:period.id,until:period.date}:{kind:"participant-enroll",id:period.id,from:period.date}],"在籍状況を更新しました")){setPeriod(undefined);resetPage();}}}>
          <h3 className="font-semibold">{period.action==="leave"?"在籍終了":"再入団"}：{state.participants.find(p=>p.id===period.id)?.name}</h3>
          <label className={label}>適用日<input className={input} type="date" required value={period.date} onChange={e=>setPeriod({...period,date:e.target.value})}/></label>
          <p className="text-sm">過去の開催記録は変更しません。</p><button className={primary}>確定</button>{" "}<button type="button" className={button} onClick={()=>setPeriod(undefined)}>キャンセル</button>
        </form>}
      </>}
      {panel==="group"&&<>
        <h2 className="text-lg font-semibold">グループ</h2>
        <ul className="divide-y rounded-md border">
          {state.groups.map(g=><li key={g.id} className="flex justify-between p-3"><span>{g.name}{g.categoryId&&<span className="ml-2 text-sm text-slate-600">{state.categories.find(c=>c.id===g.categoryId)?.name}</span>}</span>
            <button className={button} onClick={()=>setGroupEdit({id:g.id,name:g.name,categoryId:g.categoryId??""})}>編集</button></li>)}
          {!state.groups.length&&<li className="p-3">グループはまだありません。</li>}
        </ul>
        <form onSubmit={e=>{e.preventDefault();if(apply([{kind:"group",group:{id:groupEdit.id??identify("group"),name:groupEdit.name,categoryId:groupEdit.categoryId||undefined}}],"グループを保存しました"))setGroupEdit({name:"",categoryId:""});}} className="space-y-3 border p-4 rounded-md">
          <h3 className="font-semibold">{groupEdit.id?"グループを編集":"グループを追加"}</h3>
          <label className={label}>グループ名<input required className={input} value={groupEdit.name} onChange={e=>setGroupEdit({...groupEdit,name:e.target.value})}/></label>
          {state.categories.length>0&&<label className={label}>分類（任意）<select className={input} value={groupEdit.categoryId} onChange={e=>setGroupEdit({...groupEdit,categoryId:e.target.value})}><option value="">なし</option>{state.categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
          <button className={primary}>保存する</button>{" "}{groupEdit.id&&<button type="button" className={button} onClick={()=>setGroupEdit({name:"",categoryId:""})}>取消</button>}
        </form>
        <button className={button} onClick={()=>setShowCategory(v=>!v)}>分類を追加（任意）</button>
        {showCategory&&<form className="flex flex-wrap items-end gap-2" onSubmit={e=>{e.preventDefault();if(apply([{kind:"category",category:{id:identify("category"),name:category}}],"分類を追加しました")){setCategory("");setShowCategory(false);}}}>
          <label className={label}>分類名<input className={input} value={category} required onChange={e=>setCategory(e.target.value)}/></label><button className={primary}>追加</button></form>}
      </>}
      {panel==="settings"&&teamSettings&&<form className="grid max-w-xl gap-4" onSubmit={e=>{e.preventDefault();if(apply([{kind:"team",...teamSettings}],"設定を保存しました")){setGrade(undefined);resetPage();}}}>
        <h2 className="text-lg font-semibold">チーム設定</h2>
        <label className={label}>チーム名<input required className={input} value={teamSettings.name} onChange={e=>setTeamSettings({...teamSettings,name:e.target.value})}/></label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={teamSettings.gradeEnabled} onChange={e=>setTeamSettings({...teamSettings,gradeEnabled:e.target.checked})}/>学年で管理する</label>
        <label className={label}>新しい予定の公開範囲<select className={input} value={teamSettings.defaultAudience} onChange={e=>setTeamSettings({...teamSettings,defaultAudience:e.target.value as Team["defaultAudience"]})}><option value="response-targets">回答対象者のみ</option><option value="team-all">チーム全員</option></select></label>
        <label className={label}>締切後に追加された参加者<select className={input} value={teamSettings.defaultLateNewTarget} onChange={e=>setTeamSettings({...teamSettings,defaultLateNewTarget:e.target.value as Team["defaultLateNewTarget"]})}><option value="first-until-start">開催開始まで初回回答可</option><option value="strict">回答期限を厳守</option></select></label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={teamSettings.shareApprovalRequired} onChange={e=>setTeamSettings({...teamSettings,shareApprovalRequired:e.target.checked})}/>家族招待を運営の承認制にする</label>
        <button className={primary}>保存する</button>
      </form>}
      {panel==="year"&&<div className="space-y-4">
        <h2 className="text-lg font-semibold">年度の変更予定</h2>
        <label className={label}>確認する日付<input className={input} type="date" value={yearDate} onChange={e=>setYearDate(e.target.value)}/></label>
        {year?<><p>{year.currentYear}年度 → {year.futureYear}年度</p>
          <ul className="divide-y border rounded-md">{year.progression.filter(p=>p.before!==p.after).map(p=><li className="flex flex-wrap items-center justify-between gap-2 p-3" key={p.id}><span>{p.name}：{gradeLabel(p.before)} → {gradeLabel(p.after)}{p.graduationCandidate?"（区切り学年・継続確認）":""}</span><button className={button} onClick={()=>{edit(p.id);setPanel("roster");}}>確認・修正</button></li>)}</ul>
          <h3 className="font-medium">在籍の変更</h3><ul>{year.enrollmentChanges.map(p=><li key={p.id}>{p.name}：{p.after?"入団予定":"在籍終了予定"}</li>)}{!year.enrollmentChanges.length&&<li>変更予定なし</li>}</ul>
          <p className="text-sm text-slate-600">通常の進級は自動です。ここで一括更新する必要はありません。</p>
        </>:<p role="status">確認する次年度の日付を選択してください。</p>}
      </div>}
      {panel==="csv"&&<div className="space-y-4">
        <h2 className="text-lg font-semibold">名簿 CSV</h2>
        <button className={button} onClick={exportCsv}>出力する</button>
        <label className={label}>CSVを読み込む<input type="file" accept=".csv,text/csv" className={input} onChange={async e=>{const file=e.target.files?.[0];if(file){if(file.size>2_000_000){setError("2 MB以内のCSVを選択してください");return;}setCsvText(await file.text());setCsv(undefined);}}}/></label>
        <label className={label}>内容<textarea className={input} rows={5} value={csvText} onChange={e=>{setCsvText(e.target.value);setCsv(undefined);}}/></label>
        <p className="text-sm">新規追加は氏名列だけでも可能。既存者の更新は参加者IDを指定してください。</p>
        <button className={button} disabled={busy} onClick={inspect}>差分を確認</button>
        {csv&&<div className="space-y-2"><h3 className="font-semibold">登録前の確認</h3>
          {csv.errors.map(err=><p role="alert" key={err}>{err}</p>)}
          <p>追加 {csv.rows.filter(r=>r.action==="追加").length}件 ・ 更新 {csv.rows.filter(r=>r.action==="更新").length}件 ・ 要確認 {csv.rows.filter(r=>r.action==="要確認").length}件</p>
          <ul className="max-h-72 overflow-auto divide-y border rounded-md">{csv.rows.map(r=><li key={r.line} className="p-2 text-sm">{r.line}行目：{r.name}／{r.action}{r.message&&<span className="block text-xs text-slate-600">{r.message}</span>}</li>)}</ul>
          <button className={primary} disabled={busy||!!csv.errors.length||csv.rows.some(r=>r.action==="要確認")} onClick={saveCsv}>確認した変更を登録する</button>
        </div>}
      </div>}
    </>}
  </section>;
}
