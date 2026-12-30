'use client';

import { useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { NameWriteResult } from '@/app/attendance-next/actions';

/** One name and one operation. Unknown outcomes offer a read-only confirmation. */
export function NameOperationForm({label, submitLabel, save, verify, onConfirmed, cancel, disabled=false}: {
  label:string; submitLabel:string;
  save:(name:string, requestId:string)=>Promise<NameWriteResult>;
  verify:(name:string, requestId:string)=>Promise<NameWriteResult>;
  onConfirmed:(result:Extract<NameWriteResult,{state:'confirmed'}>)=>void|Promise<void>;
  cancel?:React.ReactNode; disabled?:boolean;
}) {
  const [name,setName]=useState('');
  const [pending,setPending]=useState<string|null>(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const lock=useRef(false);
  async function run(verifyOnly:boolean) {
    if (lock.current || disabled || (verifyOnly ? !pending : !!pending)) return;
    const id=pending??crypto.randomUUID();
    lock.current=true;
    setBusy(true);
    setMessage('');
    setPending(id);
    try {
      const result=await (verifyOnly?verify:save)(name,id);
      if (result.state==='confirmed') {
        try {
          await onConfirmed(result);
          setPending(null);
          setName('');
        } catch {
          setMessage('保存した結果を表示できません。結果を確認してください。');
        }
      } else {
        setMessage(result.message);
        if (result.state==='rejected') setPending(null);
      }
    } catch {
      setMessage('結果を確認できません。再送せず、結果を確認してください。');
    } finally {lock.current=false;setBusy(false);}
  }
  function submit(e:FormEvent<HTMLFormElement>) {e.preventDefault();void run(false);}
  return <form onSubmit={submit} className="min-w-0 space-y-3">
    <label className="grid gap-1.5 text-sm font-medium">{label}
      <Input className="min-h-11" value={name} onChange={e=>setName(e.target.value)} required maxLength={100}
        disabled={busy||disabled||!!pending}/>
    </label>
    {message && <p role="alert" className="text-sm text-red-700">{message}</p>}
    {busy && <p role="status" className="text-sm text-muted-foreground">保存内容を確認しています…</p>}
    <div className="flex flex-wrap gap-2">
      {pending ? <Button type="button" className="min-h-11" disabled={busy||disabled} onClick={()=>void run(true)}>結果を確認</Button>
        : <Button type="submit" className="min-h-11" disabled={busy||disabled||!name.trim()}>{submitLabel}</Button>}
      {!pending&&!busy&&cancel}
    </div>
  </form>;
}
