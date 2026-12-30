'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { formatJst } from '@/lib/date-utils';
import { maxSharedNoteLength, sameAnswerValue, validAnswerRead } from '@/lib/attendance-next/answer-values';
import type { AnswerRead } from '@/lib/attendance-next/data-port';
import type { PlannedStatus } from '@/lib/attendance-next/event-record-values';
import {
  answerKey, draftFromRead, formValue, nextAnswerCommand, olderAnswer, sameRead, verifiedNextAnswer,
  type NextAnswerBinding, type NextAnswerDraft,
} from './next-answer-form';

const labels: Record<PlannedStatus, string> = { present: '出席', absent: '欠席', late: '遅刻', 'early-leave': '早退' };
type Props = {
  binding: NextAnswerBinding;
  disabled?: boolean;
  disabledMessage?: string;
  onConfirmed?: (read: AnswerRead) => void;
};
type Phase = 'idle' | 'saving' | 'reading' | 'confirmed' | 'unknown' | 'conflict' | 'review' | 'rejected';

export function NextAnswerControl(props: Props) {
  return <AnswerEditor key={answerKey(props.binding.key)} {...props}/>;
}

function AnswerEditor({ binding, disabled = false, disabledMessage, onConfirmed }: Props) {
  const initial = binding.initial.state === 'ready' && validAnswerRead(binding.initial.value, binding.key)
    ? binding.initial.value : null;
  const [read, setRead] = useState(initial);
  const [draft, setDraft] = useState<NextAnswerDraft>(() => initial ? draftFromRead(initial)
    : { status: null, note: '', arrivalLocal: '', departureLocal: '' });
  const [phase, setPhase] = useState<Phase>(initial ? 'idle' : 'unknown');
  const [message, setMessage] = useState('');
  const [editing, setEditing] = useState(false);
  const flight = useRef<symbol | null>(null);
  const previousInput = useRef(binding.initial);
  const busy = phase === 'saving' || phase === 'reading';
  const needsRead = phase === 'unknown' || phase === 'conflict';
  const unavailable = disabled || !read || needsRead || busy;

  useEffect(() => () => { flight.current = null; }, []);
  useEffect(() => {
    if (binding.initial === previousInput.current) return;
    previousInput.current = binding.initial;
    if (initial && read && (sameRead(initial, read) || olderAnswer(initial, read))) return;
    flight.current = null;
    if (!initial) { setPhase('unknown'); return; }
    setRead(initial);
    if (editing && read?.generation === initial.generation) {
      setPhase('review');
    } else {
      setDraft(draftFromRead(initial));
      setEditing(false);
      setPhase('idle');
    }
  }, [binding.initial, initial, read, editing]);

  // A fresh read can resolve an uncertain write. A different value leaves the draft
  // available for explicit comparison and re-submission within the same generation.
  function accept(latest: AnswerRead, saved: boolean, submitted?: NextAnswerDraft) {
    if (!validAnswerRead(latest, binding.key) || (read && olderAnswer(latest, read))) {
      setPhase('unknown');
      return;
    }
    setRead(latest);
    if (!saved && (editing || submitted) && read?.generation === latest.generation &&
      (latest.awaitingNewAnswer || !sameAnswerValue(formValue(submitted ?? draft), latest.value))) {
      setPhase('review');
    } else {
      setDraft(draftFromRead(latest));
      setEditing(false);
      setPhase(saved ? 'confirmed' : 'idle');
    }
    onConfirmed?.(latest);
  }

  function change(status: PlannedStatus) {
    if (unavailable || flight.current) return;
    const next = { ...draft, status };
    setDraft(next);
    setEditing(true);
    setPhase('idle');
    if (!editing && !read?.value && !read?.awaitingNewAnswer &&
      (status === 'present' || status === 'absent') && !next.note) void save(next);
  }

  async function save(value = draft) {
    if (unavailable || flight.current || !read) return;
    const command = nextAnswerCommand(binding.key, read, value);
    if (!command) return;
    const request = Symbol();
    flight.current = request;
    setPhase('saving');
    try {
      const result = await binding.save(command);
      if (flight.current !== request) return;
      if (result.state === 'rejected') {
        setMessage(result.message);
        setPhase('rejected');
      } else if (result.state === 'conflict') {
        if (result.current) accept(result.current, false, value);
        else setPhase('conflict');
      } else {
        const confirmed = verifiedNextAnswer(result, read, command);
        if (confirmed) accept(confirmed, true);
        else setPhase('unknown');
      }
    } catch {
      if (flight.current === request) setPhase('unknown');
    } finally {
      if (flight.current === request) flight.current = null;
    }
  }
  async function reload() {
    if (flight.current) return;
    const request = Symbol();
    flight.current = request;
    setPhase('reading');
    try {
      const result = await binding.read(binding.key);
      if (flight.current !== request) return;
      if (result.state === 'ready') accept(result.value, false);
      else setPhase('unknown');
    } catch {
      if (flight.current === request) setPhase('unknown');
    } finally {
      if (flight.current === request) flight.current = null;
    }
  }

  const current = read?.awaitingNewAnswer ? '再回答が必要' : read?.value ? labels[read.value.status] : '未回答';
  const timing = read?.value?.arrivalAt ?? read?.value?.departureAt;
  const timeField = draft.status === 'late' ? 'arrivalLocal' : draft.status === 'early-leave' ? 'departureLocal' : null;
  return <article className="min-w-0 space-y-3" aria-busy={busy}>
    <p className="text-sm font-medium">{read ? '保存済み：' + current : '取得未確認'}</p>
    {!!timing && !read?.awaitingNewAnswer && <p className="text-sm text-slate-600">
      {read?.value?.status === 'late' ? '到着予定' : '早退予定'}：{formatJst(timing, 'M/d HH:mm')}
    </p>}
    {!!read?.value?.sharedNote && !read.awaitingNewAnswer && <p className="text-sm whitespace-pre-wrap break-words">
      {editing && '保存済みの備考：'}{read.value.sharedNote}
    </p>}
    {disabled && disabledMessage && <p className="text-sm">{disabledMessage}</p>}
    {!disabled && binding.responsePeriod === 'first-until-start' && read?.revision === 0 &&
      <p className="text-sm">締切後に対象に加わったため、開始まで初回の回答ができます。</p>}
    <div className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="出欠回答">
      {(Object.keys(labels) as PlannedStatus[]).map(status =>
        <Button key={status} variant="outline" type="button" disabled={unavailable}
          aria-pressed={draft.status === status} onClick={() => change(status)}
          className="min-h-11 min-w-0 whitespace-normal aria-pressed:border-primary aria-pressed:bg-primary-light">
          {labels[status]}
        </Button>)}
    </div>
    {editing && <div className="space-y-3 border-t pt-3">
      {timeField && <label className="grid gap-1 text-sm">
        {timeField === 'arrivalLocal' ? '到着予定' : '早退予定'}・日本時間
        <input className="min-h-11 min-w-0 rounded-md border p-2" type="datetime-local" required
          value={draft[timeField]} disabled={unavailable}
          onChange={e => setDraft({ ...draft, [timeField]: e.target.value })}/>
      </label>}
      <label className="grid gap-1 text-sm">共有備考（任意）
        <Textarea value={draft.note} maxLength={maxSharedNoteLength} disabled={unavailable}
          onChange={e => setDraft({ ...draft, note: e.target.value })}/>
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="button" className="min-h-11" disabled={unavailable || !read || !nextAnswerCommand(binding.key, read, draft)}
          onClick={() => save()}>回答を保存</Button>
        <Button type="button" variant="outline" disabled={unavailable} className="min-h-11"
          onClick={() => { if (read) setDraft(draftFromRead(read)); setEditing(false); setPhase('idle'); }}>変更を取り消す</Button>
      </div>
    </div>}
    {phase === 'saving' && <p role="status">保存を確認中…</p>}
    {phase === 'reading' && <p role="status">保存済みの状態を読込中…</p>}
    {phase === 'confirmed' && <p role="status">保存済みの回答を確認しました。</p>}
    {phase === 'rejected' && <p role="alert">{message}</p>}
    {phase === 'review' && <p role="alert">最新の回答と入力内容を確認し、変更する場合はもう一度保存してください。</p>}
    {phase === 'conflict' && <p role="alert">別の回答が保存されています。読み直してください。</p>}
    {phase === 'unknown' && <p role="alert">保存済みの状態を確認できません。読み直してください。</p>}
    {needsRead && <Button type="button" variant="outline" onClick={reload} className="min-h-11">保存済みの状態を読み直す</Button>}
  </article>;
}
