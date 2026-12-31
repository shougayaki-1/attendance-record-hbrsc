'use client';
import {useRouter} from 'next/navigation';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {createNamedTeam,confirmCreatedTeam,addNamedParticipant,confirmAddedParticipant,type NameWriteResult} from '../data/workspace-actions';
import {rosterHref} from './routes';

// Stored states: absence = send may have begun; notSent only follows an explicit
// server result proving the write was not invoked.
type Draft = {id:string; name:string; notSent?:true};
type Operation = (name:string,id:string)=>Promise<NameWriteResult>;
type Confirmed=Extract<NameWriteResult,{state:'confirmed'}>;
function NameForm({scope,label,submit,write,read,confirmed,matches,cancel}:{scope:string;label:string;submit:string;write:Operation;read:Operation;confirmed:(result:Confirmed)=>void;matches:(result:Confirmed)=>boolean;cancel?:string}) {
  const key='attendance-clean:w1:'+scope;
  const [name,setName]=useState('');
  const [pending,setPending]=useState<Draft|null>(null);
  const [ready,setReady]=useState(false);
  const [clearOutcome,setClearOutcome]=useState<'rejected'|'confirmed'|null>(null);
  const [working,setWorking]=useState(false);
  const [error,setError]=useState('');
  const [status,setStatus]=useState('');
  const lock=useRef(false);
  useEffect(()=>{
    setReady(false);setPending(null);setName('');setError('');setStatus('');setClearOutcome(null);
    try {
      const raw=sessionStorage.getItem(key);
      if(raw!==null) {
        const item:unknown=JSON.parse(raw);
        if(!item || typeof item!=='object'||!('name' in item)||typeof item.name!=='string'||!item.name.trim()||!('id' in item)||typeof item.id!=='string'||!item.id) throw Error();
        const notSent='notSent' in item&&item.notSent===true;
        setName(item.name);setPending({id:item.id,name:item.name,...(notSent?{notSent:true as const}:{})});
        setStatus(notSent?'前回は送信されていません。もう一度お試しください。':'前回の保存結果を確認してください。');
      }
      setReady(true);
    } catch {setError('保存結果の確認状態を復元できないため、保存できません。');}
  },[key]);
  function clearRecord() {
    sessionStorage.removeItem(key);
    setPending(null);setClearOutcome(null);
  }
  function retryClear() {
    try {clearRecord();setError('');}
    catch {setError('保存状態の記録を解除できません。もう一度「記録を解除」をお試しください。');}
  }
  async function run(check:boolean) {
    if(!ready||lock.current||clearOutcome||(check?!pending||!!pending.notSent:!!pending&&!pending.notSent||!name.trim()))return;
    lock.current=true;setWorking(true);setError('');setStatus('');
    try {
      let op:Draft;
      try {
        op=pending?{id:pending.id,name:pending.name}:{id:crypto.randomUUID(),name:name.trim()};
        if(!check) {
          // Persist the possibly-sent state before *every* attempt. An
          // exception here is provably before the server action was called.
          sessionStorage.setItem(key,JSON.stringify(op));
          setPending(op);
        }
      } catch {
        setError('送信前の操作記録に失敗しました。保存は送信していません。もう一度お試しください。');
        return;
      }
      let outcome:NameWriteResult;
      try {outcome=await (check?read:write)(op.name,op.id);}
      catch {setError('保存結果を確認できません。再送せず、結果を確認してください。');return;}
      if(!check&&outcome.state==='not-sent'){
        // The server explicitly proved this call stopped before the write.
        // Keep the same ID/name and make the next attempt user-driven.
        const retry:Draft={...op,notSent:true};
        setPending(retry);
        try {sessionStorage.setItem(key,JSON.stringify(retry));setError(outcome.message);}
        catch {setError('保存は送信していません。もう一度お試しください。記録を更新できなかったため、画面を閉じると結果確認が必要になる場合があります。');}
      } else if(!check&&outcome.state==='rejected'){
        try {clearRecord();setError(outcome.message);}
        catch {setClearOutcome('rejected');setError(outcome.message+' 保存状態の記録は未解除です。「記録を解除」をお試しください。');}
      } else if(outcome.state==='confirmed'&&matches(outcome)){
        setName('');setStatus('保存を確認しました。');
        try {clearRecord();}
        catch {setClearOutcome('confirmed');setError('保存済みですが、操作記録を解除できません。「記録を解除」をお試しください。');}
        // A refreshed/replaced screen is separate from a confirmed save.
        try {confirmed(outcome);}
        catch {setError('保存済みですが、画面を更新できませんでした。名簿を再読み込みしてください。');}
      } else {
        // A thrown/unknown/inconsistent response (including on read-only
        // confirmation) must never unlock a new save attempt.
        setError(outcome.state==='unknown'?outcome.message:'保存結果を確認できません。再送せず、結果を確認してください。');
      }
    } finally {lock.current=false;setWorking(false);}
  }
  function send(e:FormEvent) {e.preventDefault();void run(false);}
  return <form onSubmit={send} className="aw-form">
    <label>{label}<input value={name} onChange={e=>setName(e.target.value)} maxLength={100} required disabled={!ready||working||!!pending}/></label>
    <p className="aw-message" role="status">{working?'確認中…':status}</p>
    {error&&<p className="aw-error" role="alert">{error}</p>}
    <div className="aw-actions">{clearOutcome?<button type="button" className="aw-primary" onClick={retryClear}>記録を解除</button>:pending&&!pending.notSent
      ?<button type="button" className="aw-primary" disabled={!ready||working} onClick={()=>void run(true)}>結果を確認</button>
      :<button className="aw-primary" disabled={!ready||working||!name.trim()} type="submit">{pending?.notSent?'もう一度'+submit:submit}</button>}
      {cancel&&!working&&!pending&&<a className="aw-secondary" href={cancel}>キャンセル</a>}</div>
  </form>;
}
export function CreateTeam({account,cancel}:{account:string;cancel:string}) {
  const router=useRouter();
  const [target,setTarget]=useState('');
  if(target) return <p role="status">チームを作成しました。<a className="aw-back" href={target}>名簿を開く</a></p>;
  return <NameForm scope={account+':create'} label="チーム名" submit="作成する" cancel={cancel}
    write={createNamedTeam} read={(n,id)=>confirmCreatedTeam(id,n)} matches={r=>!!r.teamId&&!r.participantId} confirmed={r=>{
      const to=rosterHref(r.teamId);setTarget(to);router.replace(to);
    }}/>;
}
export function AddPerson({account,teamId}:{account:string;teamId:string}) {
  const router=useRouter();
  return <NameForm scope={account+':add:'+teamId} label="氏名" submit="追加する"
    write={(n,id)=>addNamedParticipant(teamId,n,id)} read={(n,id)=>confirmAddedParticipant(teamId,id,n)}
    matches={r=>r.teamId===teamId&&!!r.participantId} confirmed={()=>{router.refresh();}}/>;
}
