'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { NameWriteResult } from '@/app/attendance-next/actions';

type PendingName={requestId:string;name:string};
const pendingPrefix='attendance:pending-name:v1:';

/** Tab/session scoped, account-qualified UI recovery; not an identity or access check.
 * A pending operation is persisted before sending it, then only read back on return.
 * Fail closed if the browser cannot hold its recovery state. */
export function NameOperationForm({label, submitLabel, operationKey, save, verify, onConfirmed, cancel, disabled=false}: {
  label:string; submitLabel:string; operationKey:string;
  save:(name:string, requestId:string)=>Promise<NameWriteResult>;
  verify:(name:string, requestId:string)=>Promise<NameWriteResult>;
  onConfirmed:(result:Extract<NameWriteResult,{state:'confirmed'}>)=>void|Promise<void>;
  cancel?:React.ReactNode; disabled?:boolean;
}) {
  const [name,setName]=useState('');
  const [pending,setPending]=useState<PendingName|null>(null);
  const [loaded,setLoaded]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const lock=useRef(false);
  const storageKey=pendingPrefix+operationKey;
  useEffect(()=>{
    setLoaded(false);setPending(null);setName('');setMessage('');
    try {
      if (!operationKey) throw Error();
      const raw=sessionStorage.getItem(storageKey);
      if (raw!==null) {
        const saved=JSON.parse(raw) as PendingName;
        if(typeof saved.requestId!=='string'||typeof saved.name!=='string'||!saved.name) throw Error();
        setPending(saved);setName(saved.name);
        setMessage('前回の保存結果が未確認です。結果を確認してください。');
      }
      setLoaded(true);
    } catch {
      setMessage('保存結果の確認状態を復元できません。新しい保存は行いません。');
    }
  },[operationKey,storageKey]);

  async function run(verifyOnly:boolean) {
    if (lock.current || !loaded || disabled || (verifyOnly ? !pending : !!pending)) return;
    lock.current=true;
    setBusy(true);
    setMessage('');
    try {
      const operation=pending??{name,requestId:crypto.randomUUID()};
      if (!verifyOnly) {
        // Store before the first send. A failed storage operation must not write.
        sessionStorage.setItem(storageKey,JSON.stringify(operation));
        setPending(operation);
      }
      const result=await (verifyOnly?verify:save)(operation.name,operation.requestId);
      if (result.state==='confirmed') {
        try {
          await onConfirmed(result);
          sessionStorage.removeItem(storageKey);
          setPending(null);setName('');
        } catch {
          setMessage('保存した結果を表示できません。結果を確認してください。');
        }
      } else {
        setMessage(result.message);
        // A rejection before sending definitively clears the attempt.
        // Receipt absence or transport failure never means "not processed".
        if (result.state==='rejected') {
          sessionStorage.removeItem(storageKey);
          setPending(null);
        }
      }
    } catch {
      setMessage('結果を確認できません。再送せず、結果を確認してください。');
    } finally {lock.current=false;setBusy(false);}
  }
  function submit(e:FormEvent<HTMLFormElement>) {e.preventDefault();void run(false);}
  return <form onSubmit={submit} className="min-w-0 space-y-3">
    <label className="grid gap-1.5 text-sm font-medium">{label}
      <Input className="min-h-11" value={name} onChange={e=>setName(e.target.value)} required maxLength={100}
        disabled={!loaded||busy||disabled||!!pending}/>
    </label>
    {message && <p role="alert" className="text-sm text-red-700">{message}</p>}
    {busy && <p role="status" className="text-sm text-muted-foreground">保存内容を確認しています…</p>}
    <div className="flex flex-wrap gap-2">
      {pending ? <Button type="button" className="min-h-11" disabled={!loaded||busy||disabled} onClick={()=>void run(true)}>結果を確認</Button>
        : <Button type="submit" className="min-h-11" disabled={!loaded||busy||disabled||!name.trim()}>{submitLabel}</Button>}
      {!pending&&!busy&&cancel}
    </div>
  </form>;
}
