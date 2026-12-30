'use client';
import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { S01_ACCOUNTS } from '@/features/attendance-integration/s01';
import type { WorkspaceStore } from '@/features/attendance-integration/workspace-store';
import { EventAnswerRow, RESPONSE_LABELS } from '@/features/attendance-preview/events/answer-row';
import { eventWorkspaceCommand } from '@/features/attendance-preview/events/persisted';
import type { AnswerInput, EventRecord } from '@/features/attendance-preview/events/model';
import { sampleMail } from './fixture';
import { defaultFamilyView, deliveryOverview, familyEventOverview, familyWorkspaceCommand, linkedAccounts, managedPeople, pendingEnds, pendingRecipients, sampleAccountName, samplePersonLabel, samplePersonName, type FamilyCommand, type FamilyPanel } from './persisted-family';
import { targetStatusLabel } from './model';
import styles from './family-preview.module.css';

export interface PersistedFamilyScreenProps { store:WorkspaceStore; embedded?:boolean; panel?:FamilyPanel; accountId?:string }
const pages: [FamilyPanel,string][]=[['family','自分・家族'],['events','予定・回答'],['single','単発回答'],['delivery','配信管理']];
const dateLabel=(value:string)=>new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'long',day:'numeric',weekday:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(value));
function Action({children,onClick,secondary=false,disabled=false}:{children:ReactNode;onClick:()=>void;secondary?:boolean;disabled?:boolean}) {return <button type="button" className={secondary?styles.secondary:styles.action} onClick={onClick} disabled={disabled}>{children}</button>}
function Heading({children,right}:{children:ReactNode;right?:ReactNode}){return <div className={styles.heading}><h2>{children}</h2>{right}</div>}

/** Isolated shared workspace UI. The account selector is a fixed fictional sample perspective, not authentication. */
export function PersistedFamilyScreen({store,embedded=false,panel,accountId}:PersistedFamilyScreenProps){
  const state=useSyncExternalStore(store.subscribe,store.getSnapshot,store.getSnapshot);
  const view={...defaultFamilyView,...state.family.view};
  const page=panel??view.page;
  const account=accountId??view.accountId;
  const people=managedPeople(state,account);
  const detail=people.find(p=>p.id===view.participantId)??people[0];
  const [chosen,setChosen]=useState<string[]>([]);
  const [recipient,setRecipient]=useState('s01-co-parent');
  const [inviteOpen,setInviteOpen]=useState(false);
  const [notifyOpen,setNotifyOpen]=useState(false);
  const [mailbox,setMailbox]=useState<typeof sampleMail[number]>(sampleMail[0]);
  const [expanded,setExpanded]=useState<string|null>(null);
  const [notice,setNotice]=useState('');
  const [confirm,setConfirm]=useState<{title:string;text:string;action:FamilyCommand;label:string}|null>(null);
  const events=familyEventOverview(state,account);
  const deliveryEvents=state.events.filter(e=>e.occurrence.status!=='draft');
  const deliveryEvent=deliveryEvents.find(e=>e.occurrence.id===view.occurrenceId)??deliveryEvents[0];
  const delivery=deliveryEvent?deliveryOverview(state,deliveryEvent.occurrence.id):null;
  // Fixed one-off sample: first published occurrence and first applicable participant in the fictional roster.
  // No token, URL generation, or separate answer record is involved.
  const oneOffEvent=state.events.find(e=>e.occurrence.status==='published'&&e.slots.some(s=>s.state==='active'));
  const oneOffParticipant=oneOffEvent?.slots.find(s=>s.state==='active');
  function run(command:FamilyCommand){
    const outcome=familyWorkspaceCommand(store,store.getSnapshot().revision,command);
    if(outcome.state==='confirmed'||outcome.state==='unchanged'){setNotice(outcome.state==='unchanged'?'変更はありません。':'合成ワークスペースに保存しました。');return true;}
    setNotice('状態を確認してください。変更は確定していません。');return false;
  }
  function answer(record:EventRecord,input:AnswerInput){
    const result=eventWorkspaceCommand(store,store.getSnapshot().revision,{kind:'answer',occurrenceId:record.occurrence.id,input});
    if(result.state==='confirmed'||result.state==='unchanged')return {ok:true as const,value:result.value};
    return {ok:false as const,message:'回答は確定していません。最新の状態を確認してください。'};
  }
  function beginInvite(ids=people.length===1?[people[0]!.id]:[],to=S01_ACCOUNTS.find(a=>a.id!==account)?.id??'s01-co-parent'){
    setChosen(ids);setRecipient(to);setInviteOpen(true);setNotifyOpen(false);
  }
  function switchPerspective(id:string){setInviteOpen(false);setNotifyOpen(false);setConfirm(null);setExpanded(null);run({kind:'view',patch:{accountId:id,participantId:null}});}
  function ask(title:string,text:string,action:FamilyCommand,label:string){setConfirm({title,text,action,label});}

  return <section className={embedded?styles.embedded:styles.root} lang="ja" aria-label="家族・通知の合成UI">
    {!embedded&&<header className={styles.header}><div><span className={styles.eyebrow}>ATTENDANCE · 共有ワークスペース</span><h1>家族と共有</h1><p className={styles.muted}>架空のデータのみ。操作はブラウザ内に保存され、外部へ送信されません。</p></div></header>}
    {accountId===undefined&&<label className={styles.perspective}>合成画面の利用者<select value={account} onChange={e=>switchPerspective(e.target.value)}>{S01_ACCOUNTS.map(a=><option key={a.id} value={a.id}>{a.displayName}</option>)}</select></label>}
    {!panel&&<nav className={styles.navigation} aria-label="家族の画面">{pages.map(([id,label])=><button type="button" key={id} aria-current={id===page?'page':undefined} onClick={()=>run({kind:'view',patch:{page:id}})}>{label}</button>)}</nav>}
    {notice&&<p role="status" className={styles.notice}>{notice}</p>}
    {!state.roster?<p>合成チームを作成し、参加者を登録してください。</p>:<>
    {page==='family'&&<div className={styles.columns}>
      <section className={styles.panel}><Heading right={people.length?<Action onClick={()=>beginInvite()}>家族を招待</Action>:undefined}>自分・家族</Heading>
        {people.length?<ul className={styles.list}>{people.map(p=><li key={p.id}><button type="button" className={styles.personButton} aria-pressed={detail?.id===p.id} onClick={()=>{setNotifyOpen(false);run({kind:'view',patch:{participantId:p.id}});}}><strong>{samplePersonLabel(state,p.id)}</strong><span>{state.links.find(l=>l.participantId===p.id&&l.accountId===account)?.relationship==='self'?'本人':`共有中 · ${linkedAccounts(state,p.id).length}人`}</span></button></li>)}</ul>:<p>連携中の参加者はありません。</p>}
        {(account==='s01-self'||account==='s01-parent')&&<details className={styles.section}><summary>参加者を連携（合成）</summary><p className={styles.muted}>S01であらかじめ用意した本人・保護者の例です。</p>{state.roster.participants.slice(0,2).filter(p=>!people.some(m=>m.id===p.id)).map(p=><div className={styles.row} key={p.id}><span>{samplePersonLabel(state,p.id)}</span><Action secondary onClick={()=>ask('この参加者を連携',`${samplePersonLabel(state,p.id)}の合成連携を作ります。既存の共有には追加しません。`,{kind:account==='s01-self'?'link-sample-self':'link-sample-parent',participantId:p.id},'連携する')}>連携する</Action></div>)}</details>}
      </section>
      {detail&&<section className={styles.panel}><Heading>{samplePersonLabel(state,detail.id)}</Heading><h3>一緒に回答する人</h3>
        <ul className={styles.rows}>{linkedAccounts(state,detail.id).map(link=>{
          const request=state.family.endRequests.find(r=>r.from===account&&r.to===link.accountId&&r.participantId===detail.id&&r.status==='pending');
          return <li className={styles.row} key={link.accountId}><div>{link.accountId===account?'自分':sampleAccountName(link.accountId)}<div className={styles.muted}>{request?'終了確認中':'共有中'}</div></div>{link.accountId!==account&&(request?<Action secondary onClick={()=>run({kind:'finish-end',id:request.id,decision:'cancelled'})}>依頼を取り消す</Action>:<Action secondary onClick={()=>ask('共有終了を依頼',`${sampleAccountName(link.accountId)}さんが承諾するまでは共有を継続します。`,{kind:'end-request',from:account,to:link.accountId,participantId:detail.id},'終了を依頼する')}>共有終了を依頼</Action>)}</li>;
        })}{state.family.invitations.flatMap(i=>i.targets.filter(t=>t.participantId===detail.id&&t.status!=='shared'&&(i.from===account||i.to===account)).map(t=><li className={styles.row} key={i.id}><div>{sampleAccountName(i.to)}<div className={styles.muted}>{targetStatusLabel[t.status]}</div></div>{i.from===account&&['awaiting-recipient','awaiting-team'].includes(t.status)&&<Action secondary onClick={()=>ask('招待を取り消す','この参加者への未受諾招待だけを取り消します。',{kind:'cancel-invite',id:i.id,participantId:t.participantId},'取り消す')}>招待を取り消す</Action>}</li>))}</ul>
        <Action secondary onClick={()=>beginInvite([detail.id])}>家族を招待</Action>
        {S01_ACCOUNTS.filter(a=>a.id!==account&&!linkedAccounts(state,detail.id).some(l=>l.accountId===a.id)&&people.some(p=>p.id!==detail.id&&linkedAccounts(state,p.id).some(l=>l.accountId===a.id))).map(a=><div className={styles.row} key={a.id}><span>以前の共有相手：{a.displayName}</span><Action secondary onClick={()=>beginInvite([detail.id],a.id)}>追加共有</Action></div>)}
        <div className={styles.section}><Heading right={<Action secondary onClick={()=>setNotifyOpen(!notifyOpen)}>追加</Action>}>メール通知</Heading><ul className={styles.rows}>{state.family.notificationPreferences.filter(n=>n.active&&n.participantId===detail.id).map(n=><li className={styles.row} key={n.id}><span>{n.mailbox}</span><Action secondary onClick={()=>ask('通知を停止','この参加者のメール通知先だけを外します。共有は継続します。',{kind:'notification-stop',id:n.id},'通知を停止')}>停止</Action></li>)}</ul>
        {notifyOpen&&<form className={styles.form} onSubmit={e=>{e.preventDefault();if(run({kind:'notification-add',participantId:detail.id,mailbox}))setNotifyOpen(false);}}><label>架空メールアドレス<select value={mailbox} onChange={e=>setMailbox(e.target.value as typeof sampleMail[number])}>{sampleMail.map(addr=><option value={addr} key={addr}>{addr}</option>)}</select></label><p className={styles.muted}>通知先の追加で恒久共有は始まりません。</p><button className={styles.action} type="submit">追加する</button></form>}
        </div><div className={styles.section}><button className={styles.textAction} type="button" onClick={()=>ask('自分の共有を終了',`${samplePersonLabel(state,detail.id)}との共有だけを終了します。他の共有・出欠履歴には影響しません。`,{kind:'end-own',participantId:detail.id,accountId:account},'共有を終了')}>自分の共有を終了</button></div>
      </section>}
      {inviteOpen&&<section className={styles.panel}><Heading right={<Action secondary onClick={()=>setInviteOpen(false)}>閉じる</Action>}>家族を招待</Heading><form className={styles.form} onSubmit={e=>{e.preventDefault();if(run({kind:'prepare-invite',from:account,to:recipient,participantIds:chosen}))setInviteOpen(false);}}><fieldset><legend>共有する参加者</legend>{people.length>1&&<Action secondary onClick={()=>setChosen(people.map(p=>p.id))}>すべて選択</Action>}{people.length===1?<p>{samplePersonLabel(state,people[0]!.id)}</p>:people.map(p=><label className={styles.checkbox} key={p.id}><input type="checkbox" checked={chosen.includes(p.id)} onChange={e=>setChosen(old=>e.target.checked?[...old,p.id]:old.filter(id=>id!==p.id))}/>{samplePersonLabel(state,p.id)}</label>)}</fieldset><label>架空の相手<select value={recipient} onChange={e=>setRecipient(e.target.value)}>{S01_ACCOUNTS.filter(a=>a.id!==account).map(a=><option key={a.id} value={a.id}>{a.displayName}</option>)}</select></label><p className={styles.muted}>選んだ参加者だけを共有。後から登録する選手は自動共有しません。</p><button type="submit" className={styles.action} disabled={!chosen.length}>招待を追加（合成）</button></form></section>}
      {pendingRecipients(state,account).map(i=><section className={styles.panel} key={i.id}><Heading>共有の招待</Heading><ul className={styles.rows}>{i.targets.filter(t=>t.status==='awaiting-recipient').map(t=><li key={t.participantId}>{samplePersonLabel(state,t.participantId)}</li>)}</ul><div className={styles.actions}><Action onClick={()=>run({kind:'review-invite',id:i.id,accept:true})}>共有を開始</Action><Action secondary onClick={()=>run({kind:'review-invite',id:i.id,accept:false})}>見送る</Action></div></section>)}
      {pendingEnds(state,account).map(r=><section className={styles.panel} key={r.id}><Heading>共有終了の確認</Heading><p>{sampleAccountName(r.from)}さんから{samplePersonLabel(state,r.participantId)}の終了依頼が届きました。</p><div className={styles.actions}><Action onClick={()=>run({kind:'finish-end',id:r.id,decision:'accepted'})}>共有を終了</Action><Action secondary onClick={()=>run({kind:'finish-end',id:r.id,decision:'declined'})}>共有を続ける</Action></div></section>)}
    </div>}
    {page==='events'&&<section className={styles.panel}><Heading>予定・回答</Heading><p>回答が必要：{events.reduce((n,e)=>n+e.unfinishedIds.length,0)}件</p>{events.length?<ul className={styles.rows}>{events.map(({record,responseIds})=><li className={styles.event} key={record.occurrence.id}><div className={styles.muted}>{dateLabel(record.occurrence.startsAt)}</div><h3>{record.occurrence.title}</h3>{responseIds.length? <>{responseIds.map(id=><EventAnswerRow key={`${account}-${record.occurrence.id}-${id}`} record={record} participantId={id} participantName={samplePersonLabel(state,id)} now={state.simulationNow} onAnswer={input=>answer(record,input)}/>)}<Action secondary onClick={()=>setExpanded(expanded===record.occurrence.id?null:record.occurrence.id)}>{expanded===record.occurrence.id?'みんなの出欠を閉じる':'みんなの出欠を見る'}</Action>{expanded===record.occurrence.id&&<ul className={styles.rows}>{record.slots.filter(s=>s.state==='active').map(s=>{const ans=record.currentAnswers.find(a=>a.participantId===s.participantId);return <li key={s.participantId}>{s.participantName} · {record.requiresAnswerAgain.includes(s.participantId)?'再回答が必要':ans?RESPONSE_LABELS[ans.status]:'未回答'}{ans?.sharedNote&&` · ${ans.sharedNote}`}</li>})}</ul>}</>:<p>閲覧のみ · 回答不要</p>}</li>)}</ul>:<p>予定はありません。</p>}</section>}
    {page==='single'&&<section className={styles.panel}><Heading>メールからの単発回答（合成）</Heading>{oneOffEvent&&oneOffParticipant?<><h3>{oneOffEvent.occurrence.title}</h3><p>{dateLabel(oneOffEvent.occurrence.startsAt)}</p><EventAnswerRow key={`${oneOffEvent.occurrence.id}-${oneOffParticipant.participantId}`} record={oneOffEvent} participantId={oneOffParticipant.participantId} participantName={oneOffParticipant.participantName} now={state.simulationNow} onAnswer={input=>answer(oneOffEvent,input)}/><p className={styles.muted}>指定された1人の1開催回だけの回答表示例。恒久共有は追加しません。</p></>:<p>まず合成予定を公開してください。</p>}</section>}
    {page==='delivery'&&<div className={styles.columns}><section className={styles.panel}><Heading>通知・配信管理（合成）</Heading>{delivery?<><label className={styles.form}>予定<select aria-label="予定" value={delivery.record.occurrence.id} onChange={e=>run({kind:'view',patch:{occurrenceId:e.target.value}})}>{deliveryEvents.map(e=><option key={e.occurrence.id} value={e.occurrence.id}>{e.occurrence.title}</option>)}</select></label><div className={styles.metrics}><div>回答対象<strong>{delivery.counts.target}</strong></div><div>回答済み<strong>{delivery.counts.answered}</strong></div><div>未回答<strong>{delivery.counts.unanswered}</strong></div></div><h3>未回答の参加者</h3><ul className={styles.rows}>{delivery.unanswered.map(s=><li key={s.participantId}>{s.participantName} · 未回答</li>)}</ul><p className={styles.muted}>通知先なしでも回答対象に残ります。</p><Action secondary onClick={()=>run({kind:'prepare-delivery-example',occurrenceId:delivery.record.occurrence.id})}>合成配送結果を用意</Action><h3>配送結果</h3><div className={styles.metrics}>{(['success','pending','failed'] as const).map(status=><div key={status}>{status==='success'?'成功':status==='pending'?'待機':'失敗'}<strong>{delivery.deliveries.filter(d=>d.status===status).length}</strong></div>)}</div><ul className={styles.rows}>{delivery.deliveries.map(d=><li className={styles.row} key={d.id}><div>{d.recipient}<div className={styles.muted}>{d.participantIds.map(id=>samplePersonName(state,id)).join('・')} · {d.status==='pending'?'待機中':d.status==='success'?'成功':'失敗'} · 試行{d.attempts}回</div></div><div className={styles.actions}>{d.status==='pending'&&<><Action secondary onClick={()=>run({kind:'complete-delivery-example',id:d.id,success:true})}>成功例</Action><Action secondary onClick={()=>run({kind:'complete-delivery-example',id:d.id,success:false})}>失敗例</Action></>}{d.status==='failed'&&<Action secondary onClick={()=>run({kind:'retry-delivery-example',id:d.id})}>再試行（表示例）</Action>}</div></li>)}</ul></>:<p>まず合成予定を公開してください。</p>}</section>
      <section className={styles.panel}><Heading>共有の運営確認待ち</Heading>{state.family.invitations.flatMap(i=>i.targets.filter(t=>t.status==='awaiting-team').map(t=><div className={styles.event} key={`${i.id}-${t.participantId}`}><h3>{samplePersonLabel(state,t.participantId)}</h3><p>{sampleAccountName(i.to)}さんへの共有</p><div className={styles.actions}><Action onClick={()=>run({kind:'review-team',id:i.id,participantId:t.participantId,approve:true})}>確認して承認（合成）</Action><Action secondary onClick={()=>run({kind:'review-team',id:i.id,participantId:t.participantId,approve:false})}>見送る</Action></div></div>))}{!state.family.invitations.some(i=>i.targets.some(t=>t.status==='awaiting-team'))&&<p>確認待ちなし</p>}</section></div>}
    </>}
    {confirm&&<section className={styles.confirm} role="dialog" aria-label={confirm.title}><h2>{confirm.title}</h2><p>{confirm.text}</p><div className={styles.actions}><Action onClick={()=>{if(run(confirm.action))setConfirm(null);}}>{confirm.label}</Action><Action secondary onClick={()=>setConfirm(null)}>キャンセル</Action></div></section>}
  </section>;
}
