import { lazy, Suspense, useEffect, useState, useSyncExternalStore } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Home, Settings, Users, Megaphone, ListChecks, UserRound } from 'lucide-react';
import type { WorkspaceStore } from '@/features/attendance-integration/workspace-store';
import { workspaceAttendanceModel } from '@/features/attendance-integration/workspace-model';
import { S01_ACCOUNTS } from '@/features/attendance-integration/s01';
import { applyRosterToStore } from '@/features/attendance-roster/persisted';
import { RosterWorkspace } from '@/features/attendance-roster/roster-workspace';
import { correctPersistedHistory } from '@/features/attendance-roster/persisted-history';
import { type EventRecord, type PlanOccurrence, type Result, japanDate, makeDraft } from '@/features/attendance-preview/events/model';
import { SAMPLE_NOW, SAMPLE_START } from '@/features/attendance-preview/events/fixtures';
import { EventAnswerRow, RESPONSE_LABELS } from '@/features/attendance-preview/events/answer-row';
import { eventWorkspaceCommand, workspaceEventView } from '@/features/attendance-preview/events/persisted';
import { monthDates, moveMonth, moveTo, parseWorkspaceRoute, workspaceHash, type WorkspacePage, type WorkspaceRoute } from './routes';
import styles from './workspace.module.css';

const Family = lazy(() => import('@/features/attendance-preview/family/PersistedFamilyScreen').then(m=>({default:m.PersistedFamilyScreen})));
const EventEditor = lazy(() => import('@/features/attendance-preview/events/occurrence-editor').then(m=>({default:m.OccurrenceEditor})));
const History = lazy(() => import('@/features/attendance-roster/persisted-history-workspace').then(m=>({default:m.PersistedHistoryWorkspace})));
const Staff = lazy(() => import('@/features/attendance-preview/team-staff/TeamStaffEditor').then(m=>({default:m.TeamStaffEditor})));

const navigation = [
  { page: 'home', label: 'ホーム', icon: Home },
  { page: 'schedule', label: '予定', icon: CalendarDays },
  { page: 'notices', label: 'お知らせ', icon: Megaphone },
  { page: 'family', label: '家族', icon: Users },
  { page: 'manage', label: '管理', icon: ListChecks },
] satisfies { page: WorkspacePage; label: string; icon: typeof Home }[];
const prettyTime=(value:string)=>new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',weekday:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(value));
const statusText={draft:'下書き',published:'公開中',cancelled:'中止',finalized:'開催済'} as const;
const fail=(message:string):Result<never>=>({ok:false,message});
const viewPage=(page:WorkspacePage)=>['roster','staff','delivery'].includes(page)?'manage':page==='single'?'family':page;
const storageChanged=(outcome:ReturnType<WorkspaceStore['update']>):Result<unknown>=>outcome.state==='confirmed'||outcome.state==='unchanged'?{ok:true,value:outcome.value}:fail(outcome.message);

type EventView=NonNullable<ReturnType<typeof workspaceEventView>>;

/**
 * Unified, local-only fixture workspace. All changes use WorkspaceStore and the
 * specialized feature commands. This shell never wraps the production router,
 * obtains credentials, or requests a live service.
 */
export function Workspace({store}:{store:WorkspaceStore}) {
  const state=useSyncExternalStore(store.subscribe,store.getSnapshot);
  const [route,setRoute]=useState(()=>parseWorkspaceRoute(location.hash));
  const [problem,setProblem]=useState('');
  const [notice,setNotice]=useState('');
  const [dirty,setDirty]=useState(false);
  const [form,setForm]=useState<PlanOccurrence>();
  const [editingExisting,setEditingExisting]=useState(false);
  const [review,setReview]=useState(false);
  const [cancelConfirm,setCancelConfirm]=useState(false);
  const [clockInput,setClockInput]=useState('');
  const [dirtyAnswers,setDirtyAnswers]=useState<Set<string>>(()=>new Set());
  const [readback,setReadback]=useState<{
    eventId:string; target:number; answered:number; unanswered:number; plannedPresent:number;
    rows:{id:string; name:string; status:string}[];
  }>();
  const currentAccount=S01_ACCOUNTS.find(a=>a.id===route.exampleAccount)??S01_ACCOUNTS[0]!;
  const now=state.simulationNow||SAMPLE_NOW;
  const hasUnsaved=dirty||Boolean(form)||dirtyAnswers.size>0;
  const roster=state.roster;
  const team=roster?.team;
  // These are explicit, fictional perspectives in an isolated development tool.
  const isOperator=Boolean(team&&state.staff.some(row=>row.teamId===team.id&&row.accountId===currentAccount.id));
  const views=state.events.flatMap(record=>{
    const view=workspaceEventView(state,record.occurrence.id,currentAccount.id,isOperator);
    return view?.view.bodyVisible?[view]:[];
  }).sort((a,b)=>a.record.occurrence.startsAt.localeCompare(b.record.occurrence.startsAt));
  const detail=views.find(v=>v.record.occurrence.id===route.detailId);
  const pending=views.filter(v=>v.view.unfinishedIds.length>0);
  const model=useState(()=>workspaceAttendanceModel(store))[0];

  useEffect(()=>{
    const onBack=()=>{
      if(hasUnsaved&&!window.confirm('保存していない入力があります。画面を移動しますか？')){
        history.pushState(null,'',workspaceHash(route));return;
      }
      setRoute(parseWorkspaceRoute(location.hash));setForm(undefined);setDirty(false);setDirtyAnswers(new Set());setReview(false);setEditingExisting(false);setCancelConfirm(false);
    };
    addEventListener('popstate',onBack);
    return ()=>removeEventListener('popstate',onBack);
  },[hasUnsaved,route]);
  useEffect(()=>{
    if(!hasUnsaved)return;
    const onClose=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};
    window.addEventListener('beforeunload',onClose);return ()=>window.removeEventListener('beforeunload',onClose);
  },[hasUnsaved]);
  useEffect(()=>{
    if(!detail||!review||!isOperator){setReadback(undefined);return;}
    let active=true;
    const {teamId,id}=detail.record.occurrence;
    model.responseRoster({teamId,occurrenceId:id}).then(value=>{
      if(!active||!value)return;
      setReadback({
        eventId:id,...value.occurrence.counts,
        rows:value.rows.items.map(row=>({id:row.participant.id,name:row.participant.name,status:row.response?RESPONSE_LABELS[row.response.status]:'未回答'})),
      });
    }).catch(()=>{if(active){setReadback(undefined);setProblem('集計を確認できませんでした。');}});
    return ()=>{active=false;};
  },[state.revision,detail?.record.occurrence.id,review,isOperator,model]); // explicit readback of the persisted snapshot

  function routeTo(next:WorkspaceRoute, force=false) {
    if(!force&&hasUnsaved&&!window.confirm('保存していない入力があります。画面を移動しますか？'))return;
    setDirty(false);setDirtyAnswers(new Set());setForm(undefined);setEditingExisting(false);setReview(false);setCancelConfirm(false);
    setProblem('');setRoute(next);history.pushState(null,'',workspaceHash(next));
  }
  function changePage(page:WorkspacePage) {routeTo(moveTo(route,page));}
  function patchRoute(patch:Partial<WorkspaceRoute>){routeTo({...route,...patch});}
  function open(record:EventRecord) {routeTo(moveTo(route,'schedule',{detailId:record.occurrence.id,date:japanDate(record.occurrence.startsAt)}));}
  function eventCommand(command:Parameters<typeof eventWorkspaceCommand>[2], success?:string) {
    const result=storageChanged(eventWorkspaceCommand(store,state.revision,command));
    if(result.ok){setProblem('');if(success)setNotice(success);}else setProblem(result.message);
    return result;
  }
  function startNew() {
    if(!team)return;
    const firstDate=Date.parse(SAMPLE_START)>Date.parse(now)?SAMPLE_START:new Date(Date.parse(now)+7*86400000).toISOString();
    const start=Date.parse(route.date+'T09:00:00+09:00')>Date.parse(now)?new Date(route.date+'T09:00:00+09:00').toISOString():firstDate;
    const saved=makeDraft(team,'workspace-'+crypto.randomUUID(),start);
    setForm(saved);setEditingExisting(false);setNotice('');
  }
  function saveEvent(draft:PlanOccurrence, dates:string[], excludedDates:string[], locationOverrides:Record<string,string>, responseMode:'keep'|'request-again'){
    const result=eventCommand(editingExisting?{kind:'amend',occurrenceId:draft.id,patch:draft,responseMode}:{kind:'publish',draft,dates,excludedDates,locationOverrides},editingExisting?'予定の変更を保存しました。':'予定を公開しました。');
    if(result.ok){
      const latest=store.getSnapshot();
      const event=latest.events.find(r=>r.occurrence.id===draft.id)??latest.events.find(r=>r.occurrence.seriesId===draft.id);
      routeTo(moveTo(route,'schedule',{detailId:event?.occurrence.id??null,date:japanDate(draft.startsAt)}),true);
    }
    return result;
  }
  const displayName=(id:string)=>roster?.participants.find(p=>p.id===id)?.name??'参加者';
  const linkedNames=team?state.links.filter(l=>l.teamId===team.id&&l.accountId===currentAccount.id&&l.status==='active').map(l=>displayName(l.participantId)):[];
  const scheduleRows=views.filter(v=>japanDate(v.record.occurrence.startsAt)===route.date);
  const activeNav=viewPage(route.page);
  const pageNav=navigation.filter(item=>item.page!=='manage'||isOperator||!team);
  function answerRows(v:EventView, onlyPending=false) {
    const ids=onlyPending?v.view.unfinishedIds:v.view.responseIds;
    return ids.map(id=><EventAnswerRow key={v.record.occurrence.id+':'+id} record={v.record} participantId={id} participantName={displayName(id)} now={now}
      onDirtyChange={value=>setDirtyAnswers(prev=>{const next=new Set(prev);const key=v.record.occurrence.id+':'+id;if(value)next.add(key);else next.delete(key);return next;})} onAnswer={input=>eventCommand({kind:'answer',occurrenceId:v.record.occurrence.id,input},'回答を保存しました。')}/>);
  }
  function row(v:EventView){
    const {record,view,counts}=v;
    return <li key={record.occurrence.id} className={styles.row}>
      <button className={styles.eventLink} onClick={()=>open(record)}><span className={styles.subtle}>{prettyTime(record.occurrence.startsAt)} · {team?.name}</span><strong>{record.occurrence.title}</strong><span className={styles.subtle}>{record.occurrence.location||'場所未設定'} · {statusText[record.occurrence.status]}</span></button>
      <div className={styles.rowMeta}>{view.unfinishedIds.length>0?<span className={styles.pending}>未回答 {view.unfinishedIds.length}</span>:view.responseIds.length?<span>{record.occurrence.status==='published'?'回答済み':'回答記録'}</span>:<span>閲覧のみ</span>}{isOperator&&<span className={styles.subtle}>回答 {counts.answered}/{counts.target}</span>}</div>
    </li>;
  }

  return <div className={styles.shell}>
    <nav className={styles.nav} aria-label="主なナビゲーション">
      <div className={styles.brand}>Attendance</div>
      {pageNav.map(({page,label,icon:Icon})=><button key={page} type="button" onClick={()=>changePage(page)} aria-current={activeNav===page?'page':undefined}><Icon size={20} aria-hidden/><span>{label}</span></button>)}
      <button type="button" className={styles.accountLink} onClick={()=>changePage('account')} aria-current={route.page==='account'?'page':undefined}><UserRound size={20} aria-hidden/><span>自分の設定</span></button>
    </nav>
    <main className={styles.body} id="workspace">
      <header className={styles.header}><span className={styles.context}>{team?.name??'チーム未作成'}</span><button className={styles.mobileAccount} onClick={()=>changePage('account')} aria-label="自分の設定"><UserRound size={20} aria-hidden/></button></header>
      <div className={styles.fixture}>
        <span>ローカル合成データ · 実サービス未接続</span>
        <details><summary>検証設定</summary><label>確認する架空の利用者 <select value={route.exampleAccount} onChange={e=>routeTo(moveTo(route,'home',{exampleAccount:e.target.value}))}>{S01_ACCOUNTS.map(a=><option key={a.id} value={a.id}>{a.displayName}</option>)}</select></label>{isOperator&&<form className={styles.controls} onSubmit={e=>{e.preventDefault();if(clockInput&&!hasUnsaved){eventCommand({kind:'clock',now:new Date(clockInput+':00+09:00').toISOString()},'合成確認時刻を更新しました。');setClockInput('');}}}><label>合成確認時刻（日本時間） <input type="datetime-local" value={clockInput} onChange={e=>setClockInput(e.target.value)}/></label><button disabled={!clockInput||hasUnsaved}>時刻を進める</button></form>}</details>
      </div>
      {problem&&<div className={styles.error} role="alert">{problem} <button onClick={()=>{const result=storageChanged(store.reload());if(result.ok){setProblem('');setNotice('保存済みの状態を確認しました。');}else setProblem(result.message);}}>保存済み状態を確認</button></div>}
      {notice&&<p className={styles.message} role="status">{notice}</p>}
      {!roster&&route.page!=='account'&&route.page!=='roster'&&<section className={styles.panel}><h1>チームを始める</h1><p>名前を決めて、名簿を登録してください。</p><button className={styles.primary} onClick={()=>changePage('roster')}>チームを作成</button></section>}
      {route.page==='roster'&&(!roster||isOperator)&&<><button className={styles.back} onClick={()=>changePage('manage')}><ChevronLeft size={18} aria-hidden/>管理へ戻る</button><RosterWorkspace key={team?.id??'new'} controlledState={roster} on={japanDate(now)} links={state.links} onDirtyChange={setDirty} onCommit={input=>applyRosterToStore(store,input)}/></>}
      {route.page==='home'&&roster&&<>
        <h1>ホーム</h1>
        <section><h2>回答が必要 <span className={styles.count}>{pending.reduce((n,v)=>n+v.view.unfinishedIds.length,0)}</span></h2>
          {pending.length?pending.map(v=><article className={styles.panel} key={v.record.occurrence.id}><button className={styles.eventLink} onClick={()=>open(v.record)}><span className={styles.subtle}>{prettyTime(v.record.occurrence.startsAt)}</span><strong>{v.record.occurrence.title}</strong></button><div className={styles.answers}>{answerRows(v,true)}</div></article>):<p className={styles.empty}>回答が必要な予定はありません。</p>}
          {!linkedNames.length&&<button onClick={()=>changePage('family')}>自分・家族の参加者を連携</button>}
        </section>
        <section><h2>次の予定</h2><ul className={styles.list}>{views.filter(v=>v.view.responseIds.length>0&&!pending.includes(v)&&v.record.occurrence.status==='published').slice(0,5).map(row)}</ul></section>
        {isOperator&&<section><h2>運営の要対応</h2><ul className={styles.list}>{views.filter(v=>v.record.occurrence.status==='published'&&v.counts.unanswered>0).map(row)}</ul><button onClick={()=>changePage('manage')}>管理へ</button></section>}
      </>}
      {route.page==='schedule'&&roster&&<section>
        {form?<><button className={styles.back} onClick={()=>{if(window.confirm('保存していない入力を破棄しますか？')){setForm(undefined);setDirty(false);setEditingExisting(false);}}}><ChevronLeft aria-hidden size={18}/>予定に戻る</button>
          <Suspense fallback={<p>予定の編集を準備中…</p>}><EventEditor key={form.id} roster={roster} draft={form} now={now} editing={editingExisting}
            onCancel={()=>{if(window.confirm('保存していない入力を破棄しますか？')){setForm(undefined);setDirty(false);setEditingExisting(false);}}}
            onDirtyChange={setDirty} onSave={saveEvent} onSaveDraft={editingExisting?undefined:draft=>{const result=eventCommand({kind:'draft-save',draft},'下書きを保存しました。');if(result.ok){setForm(undefined);setDirty(false);}}}/></Suspense></>:
          detail?<><button className={styles.back} onClick={()=>routeTo(moveTo(route,'schedule'))}><ChevronLeft size={18} aria-hidden/>予定に戻る</button>
            <article className={styles.panel}>
              <div className={styles.subtle}>{team?.name} · {statusText[detail.record.occurrence.status]}</div><h1>{detail.record.occurrence.title}</h1>
              <p>{prettyTime(detail.record.occurrence.startsAt)}{detail.record.occurrence.location&&'　'+detail.record.occurrence.location}</p>
              {detail.record.occurrence.meetingAt&&<p>集合 {prettyTime(detail.record.occurrence.meetingAt)}</p>}
              {detail.view.responseIds.length>0?<section><h2>自分・家族の回答</h2>{answerRows(detail)}</section>:<p className={styles.subtle}>回答不要（閲覧のみ）</p>}
              {isOperator&&<section>
                <h2>出欠確認</h2><dl className={styles.metrics}>{([['対象',detail.counts.target],['回答済み',detail.counts.answered],['未回答',detail.counts.unanswered],['参加予定',detail.counts.plannedPresent]] as const).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}人</dd></div>)}</dl>
                <button aria-expanded={review} onClick={()=>setReview(!review)}>{review?'名簿を閉じる':'名簿を見る'}</button>
                {review&&(readback?.eventId===detail.record.occurrence.id?<><p className={styles.subtle}>保存済みの回答を読戻し：{readback.answered}/{readback.target}人</p><ul className={styles.list}>{readback.rows.map(r=><li className={styles.row} key={r.id}><span>{r.name}</span><span>{r.status}</span></li>)}</ul></>:<p>集計を読込中…</p>)}
                {detail.record.occurrence.status==='finalized'&&<Suspense fallback={<p>確定履歴を読込中…</p>}><History event={detail.record} now={now} onCorrect={input=>correctPersistedHistory(store,input)} onDirtyChange={setDirty}/></Suspense>}
                {detail.record.occurrence.status==='published'&&<div className={styles.controls}><button onClick={()=>{setForm(detail.record.occurrence);setEditingExisting(true);}}>予定を変更</button><button onClick={()=>setCancelConfirm(!cancelConfirm)}>開催を中止</button></div>}
                {cancelConfirm&&<div className={styles.confirm}><p>この開催回を中止します。回答履歴は保持します。</p><button className={styles.danger} onClick={()=>{if(eventCommand({kind:'cancel',occurrenceId:detail.record.occurrence.id},'開催回を中止しました。').ok)setCancelConfirm(false);}}>中止を確定</button> <button onClick={()=>setCancelConfirm(false)}>戻る</button></div>}
              </section>}
            </article></>:
          <><div className={styles.heading}><h1>予定</h1>{isOperator&&<button className={styles.primary} onClick={startNew}>予定を作成</button>}</div>
            <div className={styles.controls}><label>日付 <input type="date" value={route.date} onChange={e=>{if(e.target.value)patchRoute({date:e.target.value});}}/></label><div className={styles.segment}><button aria-pressed={route.scheduleView==='list'} onClick={()=>patchRoute({scheduleView:'list'})}>一覧</button><button aria-pressed={route.scheduleView==='calendar'} onClick={()=>patchRoute({scheduleView:'calendar'})}>カレンダー</button></div></div>
            {route.scheduleView==='calendar'&&<div className={styles.panel}><div className={styles.heading}><button aria-label="前の月" onClick={()=>patchRoute({date:moveMonth(route.date,-1)})}><ChevronLeft aria-hidden size={18}/></button><strong>{route.date.slice(0,7).replace('-','年')}月</strong><button aria-label="次の月" onClick={()=>patchRoute({date:moveMonth(route.date,1)})}><ChevronRight aria-hidden size={18}/></button></div><div className={styles.calendar}>{['日','月','火','水','木','金','土'].map(day=><span key={day} className={styles.calendarLabel}>{day}</span>)}{Array.from({length:new Date(route.date.slice(0,7)+'-01T00:00:00Z').getUTCDay()},(_,i)=><span key={'gap'+i}/>)}{monthDates(route.date).map(date=><button key={date} aria-pressed={date===route.date} aria-label={date} onClick={()=>patchRoute({date})}>{Number(date.slice(-2))}{views.some(v=>japanDate(v.record.occurrence.startsAt)===date)&&<span className={styles.dot} aria-label="予定あり"/>}</button>)}</div></div>}
            {isOperator&&state.drafts.length>0&&<section><h2>下書き</h2><ul className={styles.list}>{state.drafts.map(draft=><li className={styles.row} key={draft.id}><span>{draft.title||'名称未入力'}</span><button onClick={()=>{setForm(draft);setEditingExisting(false);}}>再開する</button></li>)}</ul></section>}
            {scheduleRows.length?<ul className={styles.list}>{scheduleRows.map(row)}</ul>:<p className={styles.empty}>この日の予定はありません。</p>}
          </>}
      </section>}
      {route.page==='notices'&&roster&&<section><h1>お知らせ</h1><div className={styles.segment}>{(['all','important','unread'] as const).map(filter=><button key={filter} aria-pressed={route.noticeFilter===filter} onClick={()=>patchRoute({noticeFilter:filter})}>{filter==='all'?'すべて':filter==='important'?'重要':'未読'}</button>)}</div><p className={styles.empty}>この合成シナリオにお知らせはありません。</p></section>}
      {['family','single','delivery'].includes(route.page)&&roster&&<Suspense fallback={<p>表示を準備中…</p>}><Family store={store} embedded panel={route.page==='delivery'?'delivery':route.page==='single'?'single':'family'} accountId={currentAccount.id}/></Suspense>}
      {route.page==='manage'&&roster&&isOperator&&<>
        <h1>管理</h1><ul className={styles.list}>
          <li className={styles.row}><div><strong>名簿・チーム設定</strong><p className={styles.subtle}>{roster.participants.length}人</p></div><button onClick={()=>changePage('roster')}>名簿を開く</button></li>
          <li className={styles.row}><div><strong>予定・出欠確認</strong><p className={styles.subtle}>{state.events.length}件の開催回</p></div><button onClick={()=>changePage('schedule')}>予定を開く</button></li>
          <li className={styles.row}><strong>担当者</strong><button onClick={()=>changePage('staff')}>担当者の設定</button></li>
          <li className={styles.row}><strong>配信の確認</strong><button onClick={()=>changePage('delivery')}>配信管理</button></li>
        </ul>
      </>}
      {route.page==='staff'&&team&&isOperator&&<><button className={styles.back} onClick={()=>changePage('manage')}><ChevronLeft size={18} aria-hidden/>管理へ戻る</button><Suspense fallback={<p>担当者を読込中…</p>}><Staff model={model} teamId={team.id}/></Suspense></>}
      {route.page==='account'&&<section><div className={styles.heading}><h1>自分の設定</h1><Settings size={20} aria-hidden/></div><ul className={styles.list}><li className={styles.row}><div><strong>プロフィール</strong><p>{currentAccount.displayName}</p></div></li><li className={styles.row}><div><strong>自分・家族の参加者</strong><p>{linkedNames.length?linkedNames.join('、'):'未連携'}</p></div>{roster&&<button onClick={()=>changePage('family')}>家族を開く</button>}</li></ul><p className={styles.subtle}>ログイン、メール通知の送信、外部カレンダー、アカウント削除はこの合成画面では実行しません。</p></section>}
      {roster&&!isOperator&&['manage','roster','staff','delivery'].includes(route.page)&&<p className={styles.empty}>この合成シナリオでは、現在の利用者に表示する管理画面がありません。</p>}
    </main>
  </div>;
}
