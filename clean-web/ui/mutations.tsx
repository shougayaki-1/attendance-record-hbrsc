'use client';
import {useRouter} from 'next/navigation';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {createNamedTeam,confirmCreatedTeam,addNamedParticipant,confirmAddedParticipant,type NameWriteResult} from '../data/workspace-actions';
import {rosterHref} from './routes';

type Draft = {id:string; name:string};
type Operation = (name:string,id:string)=>Promise<NameWriteResult>;
type Confirmed=Extract<NameWriteResult,{state:'confirmed'}>;
function NameForm({scope,label,submit,write,read,confirmed,cancel}:{scope:string;label:string;submit:string;write:Operation;read:Operation;confirmed:(result:Confirmed)=>void;cancel?:string}) {
  const key='attendance-clean:w1:'+scope;
  const [name,setName]=useState('');
  const [pending,setPending]=useState<Draft|null>(null);
  const [ready,setReady]=useState(false);
  const [working,setWorking]=useState(false);
  const [error,setError]=useState('');
  const [status,setStatus]=useState('');
  const lock=useRef(false);
  useEffect(()=>{
    setReady(false);setPending(null);setName('');setError('');setStatus('');
    try {
      const raw=sessionStorage.getItem(key);
      if(raw!==null) {
        const item:unknown=JSON.parse(raw);
        if(!item || typeof item!=='object'||!('name' in item)||typeof item.name!=='string'||!item.name.trim()||!('id' in item)||typeof item.id!=='string'||!item.id) throw Error();
        setName(item.name);setPending({id:item.id,name:item.name});
        setStatus('前回の保存結果を確認してください。');
      }
      setReady(true);
    } catch {setError('保存結果の確認状態を復元できないため、保存できません。');}
  },[key]);
  async function run(check:boolean) {
    if(!ready || lock.current || (check?!pending:pending || !name.trim())) return;
    lock.current=true;setWorking(true);setError('');setStatus('');
    try {
      const op=pending??{id:crypto.randomUUID(),name:name.trim()};
      if(!check) {
        sessionStorage.setItem(key,JSON.stringify(op)); // Fail before issuing a write.
        setPending(op);
      }
      const outcome=await (check?read:write)(op.name,op.id);
      if(outcome.state==='confirmed'){
        confirmed(outcome);
        sessionStorage.removeItem(key);setPending(null);setName('');setStatus('保存を確認しました。');
      } else {
        setError(outcome.message);
        if(outcome.state==='rejected'){
          sessionStorage.removeItem(key);setPending(null);
        }
      }
    } catch {setError('結果を確認できませんでした。保存を再送せず、結果を確認してください。');}
    finally {lock.current=false;setWorking(false);}
  }
  function send(e:FormEvent) {e.preventDefault();void run(false);}
  return <form onSubmit={send} className="aw-form">
    <label>{label}<input value={name} onChange={e=>setName(e.target.value)} maxLength={100} required disabled={!ready||working||!!pending}/></label>
    <p className="aw-message" role="status">{working?'確認中…':status}</p>
    {error&&<p className="aw-error" role="alert">{error}</p>}
    <div className="aw-actions">{pending
      ?<button type="button" className="aw-primary" disabled={!ready||working} onClick={()=>void run(true)}>結果を確認</button>
      :<button className="aw-primary" disabled={!ready||working||!name.trim()} type="submit">{submit}</button>}
      {cancel&&!working&&!pending&&<a className="aw-secondary" href={cancel}>キャンセル</a>}</div>
  </form>;
}
export function CreateTeam({account,cancel}:{account:string;cancel:string}) {
  const router=useRouter();
  const [target,setTarget]=useState('');
  if(target) return <p role="status">チームを作成しました。<a className="aw-back" href={target}>名簿を開く</a></p>;
  return <NameForm scope={account+':create'} label="チーム名" submit="作成する" cancel={cancel}
    write={createNamedTeam} read={(n,id)=>confirmCreatedTeam(id,n)} confirmed={r=>{
      if(!r.teamId||r.participantId) throw Error();
      const to=rosterHref(r.teamId);setTarget(to);router.replace(to);
    }}/>;
}
export function AddPerson({account,teamId}:{account:string;teamId:string}) {
  const router=useRouter();
  return <NameForm scope={account+':add:'+teamId} label="氏名" submit="追加する"
    write={(n,id)=>addNamedParticipant(teamId,n,id)} read={(n,id)=>confirmAddedParticipant(teamId,id,n)}
    confirmed={r=>{if(r.teamId!==teamId||!r.participantId) throw Error();router.refresh();}}/>;
}
