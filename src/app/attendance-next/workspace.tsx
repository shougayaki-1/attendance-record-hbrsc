'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CalendarPlus, Plus, RefreshCw, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { NextRosterPage } from '@/components/attendance-next/roster-page';
import { useConfirm } from '@/components/confirm-dialog';
import { NextAnswerControl } from '@/features/attendance-navigation/NextAnswerControl';
import { projectNextRosterPage } from '@/lib/attendance-next/roster-display';
import { validInstant } from '@/lib/attendance-next/ordinary-datetime';
import type { AnswerRead, AnswerSaveCommand } from '@/lib/attendance-next/data-port';
import { normalizeRosterText } from '@/lib/roster-search';
import { formatJst } from '@/lib/date-utils';
import {
  loadWorkspace, publishEvent, readAnswer, readSchedule, registerTeam, saveAnswer, type Workspace,
} from './actions';

const panel = 'min-w-0 space-y-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5';
const label = 'grid min-w-0 gap-1.5 text-sm font-medium';
const select = 'h-11 min-w-0 w-full rounded-md border border-input bg-white px-3';
const scopeNotice = '現在、回答できるのはチーム作成者本人だけです。ほかの参加者への招待や通知は送られません。';
type Write = () => Promise<{id: string} | {error: string; unknown?: boolean}>;
type FormProps = {busy: boolean; submit: (write: Write) => void; cancel?: () => void};

function Registration({busy, submit, cancel}: FormProps) {
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const [self, setSelf] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const names = text.split(/\r?\n/).map(normalizeRosterText).filter(Boolean);
  const problem = names.length > 30 ? '一度に登録できるのは30人までです。'
    : names.some(person => person.length > 100) ? '氏名は1人100文字以内で入力してください。' : '';
  const ready = name.trim() && !problem && self !== '' && names[Number(self)] && confirmed;

  function create(event: FormEvent) {
    event.preventDefault();
    if (ready && !busy) submit(() => registerTeam(name.trim(), names, Number(self)));
  }

  return <form className={panel + ' mx-auto max-w-2xl'} onSubmit={create}>
    <h2 className="text-lg font-semibold">チームを作成</h2>
    <p className="text-sm text-slate-600">{scopeNotice}</p>
    <fieldset disabled={busy} className="min-w-0 space-y-4">
      <label className={label}>チーム名
        <Input className="h-11" required maxLength={100} value={name} onChange={e => setName(e.target.value)}/>
      </label>
      <label className={label}>参加者の氏名
        <span className="font-normal text-slate-600">自分を含めて1行に1人ずつ入力してください。最大30人まで登録できます。</span>
        <Textarea rows={6} required value={text} onChange={e => {
          setText(e.target.value);
          setSelf('');
          setConfirmed(false);
        }}/>
      </label>
      {problem ? <p className="text-sm text-red-700" role="alert">{problem}</p> :
        <p className="text-sm text-slate-600" role="status">登録する参加者 {names.length}人</p>}
      <label className={label}>自分の氏名
        <select className={select} required value={self} disabled={!names.length || !!problem}
          onChange={e => {setSelf(e.target.value); setConfirmed(false);}}>
          <option value="">入力した名簿から選択</option>
          {!problem && names.map((person, i) => <option value={i} key={i}>{i + 1}. {person}</option>)}
        </select>
      </label>
      {self !== '' && <label className="flex min-h-11 items-center gap-3 text-sm">
        <input type="checkbox" className="size-5 shrink-0 accent-primary" required checked={confirmed}
          onChange={e => setConfirmed(e.target.checked)}/>
        <span className="min-w-0 break-words">「{names[Number(self)]}」は私の氏名です。この名前で出欠を回答します。</span>
      </label>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={!ready || busy} className="min-h-11">自分を連携してチームを作成</Button>
        {cancel && <Button type="button" className="min-h-11" variant="outline" onClick={cancel}>キャンセル</Button>}
      </div>
    </fieldset>
  </form>;
}

function Publication({teamId, busy, submit, cancel}: FormProps & {teamId: string}) {
  const [problem, setProblem] = useState('');
  function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const values = new FormData(event.currentTarget);
    const title = String(values.get('title') ?? '').trim();
    const time = (field: string) => values.get('date') + 'T' + values.get(field) + ':00+09:00';
    const start = time('start'), end = time('end');
    if (!title) return setProblem('予定名を入力してください。');
    if (!validInstant(start) || !validInstant(end) || Date.parse(start) <= Date.now()) {
      return setProblem('開始はこれからの日時を指定してください。');
    }
    if (Date.parse(end) <= Date.parse(start)) return setProblem('終了は開始より後の時刻にしてください。');
    setProblem('');
    submit(() => publishEvent(teamId, title, start, end));
  }
  return <form className={panel} onSubmit={publish}>
    <h3 className="font-semibold">予定を作成</h3>
    <fieldset disabled={busy} className="min-w-0 space-y-4">
      <label className={label}>予定名<Input className="h-11" name="title" required maxLength={100}/></label>
      <label className={label}>開催日（日本時間）<Input className="h-11" name="date" type="date" required/></label>
      <div className="grid grid-cols-2 gap-3">
        <label className={label}>開始<Input className="h-11" name="start" type="time" required/></label>
        <label className={label}>終了<Input className="h-11" name="end" type="time" required/></label>
      </div>
      <p className="text-sm text-slate-600">開催日の名簿全員を集計します。{scopeNotice}</p>
      {problem && <p role="alert" className="text-sm text-red-700">{problem}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="min-h-11">予定を公開</Button>
        <Button type="button" className="min-h-11" variant="outline" onClick={cancel}>キャンセル</Button>
      </div>
    </fieldset>
  </form>;
}

export function AttendanceWorkspace({initial}: {initial: Workspace}) {
  const confirm = useConfirm();
  const eventList = useRef<HTMLElement>(null);
  const [workspace, setWorkspace] = useState(initial);
  const [form, setForm] = useState<'register' | 'publish' | null>(null);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(0);
  const [summary, setSummary] = useState<'ready' | 'updating' | 'failed'>('ready');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState(initial.error ?? '');
  const [retry, setRetry] = useState<{teamId?: string} | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const lock = useRef(false);
  const sequence = useRef(0);
  const {teams, teamId, roster, schedule} = workspace;
  const team = teams.find(item => item.id === teamId);
  const people = roster.state === 'ready' && roster.value.teamId === teamId ? roster.value : null;
  const self = people?.rows.find(row => row.participantId === team?.participantId);
  const events = schedule.state === 'ready' && schedule.value.teamId === teamId ? schedule.value : null;
  const registering = form === 'register' || (!teams.length && !workspace.error);
  const disabled = busy || saving > 0 || !!retry;

  // Recheck an open screen when the next event starts. Saving still requires
  // the server to confirm that the response period is open.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function check() {
      clearTimeout(timer);
      const time = Date.now();
      setNow(time);
      const next = events?.rows.find(row => Date.parse(row.startsAt) > time);
      if (next) timer = setTimeout(check, Math.min(Date.parse(next.startsAt) - time, 2_147_483_647));
    }
    check();
    window.addEventListener('focus', check);
    return () => {clearTimeout(timer); window.removeEventListener('focus', check);};
  }, [events]);

  async function leaveTeam(id?: string) {
    if (eventList.current?.querySelector('textarea') && !await confirm({
      title: '編集中の回答を破棄しますか？', description: '保存済みの回答は残ります。', confirmText: '破棄して移動',
    })) return;
    if (id) return update(id);
    setForm('register');
    setNotice('');
    setError('');
  }

  async function update(id?: string, write?: Write) {
    if (lock.current || saving || (write && retry)) return;
    lock.current = true;
    setBusy(true);
    setNotice('');
    setError('');
    let target = id;
    let completed = false;
    try {
      if (write) {
        const result = await write();
        if ('error' in result) {
          if (result.unknown) setRetry({teamId: id});
          setError(result.error);
          return;
        }
        completed = true;
        if (id === undefined) target = result.id;
        setForm(null);
      }
      const latest = await loadWorkspace(target);
      if (latest.error || (target && latest.teamId !== target)) {
        setRetry({teamId: target});
        setError(latest.error || '選択したチームの情報を取得できませんでした。');
        return;
      }
      sequence.current++;
      setWorkspace(latest);
      if (write || retry || latest.teamId !== teamId) setForm(null);
      setRetry(null);
      setSummary('ready');
      if (write) setNotice(id ? '予定を公開しました。' : 'チームと参加者を登録しました。');
    } catch {
      setRetry({teamId: target});
      setError(write && !completed ? '保存結果を確認できません。再読み込みして内容を確認してください。'
        : '最新の情報を取得できません。再読み込みしてください。');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function save(command: AnswerSaveCommand) {
    setSaving(n => n + 1);
    try { return await saveAnswer(command); }
    finally { setSaving(n => n - 1); }
  }

  // A confirmed answer updates its own row. Whole-event totals are always read
  // separately so another participant's simultaneous response is counted too.
  async function refreshTotals(id: string, answer: AnswerRead) {
    const request = ++sequence.current;
    setWorkspace(current => ({...current, answers: [
      ...current.answers.filter(item => item.occurrenceId !== answer.occurrenceId), answer,
    ]}));
    setSummary('updating');
    try {
      const next = await readSchedule(id);
      if (sequence.current !== request) return;
      if (next.state !== 'ready' || next.value.teamId !== id) {setSummary('failed'); return;}
      setWorkspace(current => current.teamId === id ? {...current, schedule: next} : current);
      setSummary('ready');
    } catch {
      if (sequence.current === request) setSummary('failed');
    }
  }

  return <div className="mx-auto max-w-5xl space-y-5 px-4 pb-24 pt-5 text-slate-900 sm:p-6">
    <header className="flex flex-wrap items-center justify-between gap-2">
      <h1 className="text-2xl font-bold">チームの出欠</h1>
      <Button variant="outline" className="min-h-11" disabled={busy || !!saving}
        onClick={() => update(retry ? retry.teamId : team?.id)}>
        <RefreshCw aria-hidden className={busy ? 'animate-spin' : ''}/>再読み込み
      </Button>
    </header>
    {!!teams.length && <div className="flex flex-wrap items-center justify-between gap-3">
      {teams.length > 1 || !team ?
        <select aria-label="表示するチーム" className={select + ' sm:max-w-sm'} value={team?.id ?? ''}
          disabled={disabled || !!form} onChange={e => leaveTeam(e.target.value)}>
          {!team && <option value="">チームを選択</option>}
          {teams.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select> : <h2 className="min-w-0 break-words text-lg font-semibold">{team.name}</h2>}
      {!form && <Button variant="outline" className="min-h-11" disabled={disabled} onClick={() => leaveTeam()}>
        <Plus aria-hidden/>チームを作成
      </Button>}
    </div>}
    {busy && <p role="status">内容を確認しています…</p>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {notice && <p role="status" className="text-sm text-emerald-800">{notice}</p>}
    {registering ? <Registration busy={disabled} submit={write => update(undefined, write)}
      cancel={teams.length ? () => setForm(null) : undefined}/> :
    team && <div key={team.id} className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_18rem]">
      <section ref={eventList} className="min-w-0 space-y-4" aria-label="予定と出欠">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">今日以降の予定{events && ' ' + events.rows.length + '件'}</h2>
          {!form && <Button className="min-h-11" disabled={disabled || !people} onClick={() => setForm('publish')}>
            <CalendarPlus aria-hidden/>予定を作成
          </Button>}
        </div>
        {form === 'publish' && <Publication teamId={team.id} busy={disabled}
          submit={write => update(team.id, write)} cancel={() => setForm(null)}/>}
        {!events && <p role="alert">予定を取得できませんでした。再読み込みしてください。</p>}
        {events && !events.rows.length && !events.nextCursor && <p className={panel}>今日以降の予定はありません。</p>}
        {events?.nextCursor && <p className="text-sm">直近の{events.rows.length}件を表示しています。</p>}
        {summary === 'failed' && <p role="alert">最新の集計を取得できませんでした。再読み込みしてください。</p>}
        {events?.rows.map(event => {
          const key = {teamId: team.id, occurrenceId: event.occurrenceId, participantId: team.participantId};
          const answers = workspace.answers.filter(a => a.occurrenceId === event.occurrenceId && a.participantId === key.participantId);
          const counts = event.responseCounts;
          const closed = now !== null && Date.parse(event.startsAt) <= now;
          return <article key={event.occurrenceId} className={panel}>
            <div className="space-y-1">
              <p className="text-sm text-slate-600">{formatJst(event.startsAt, 'yyyy年M月d日(E) HH:mm')}
                {event.endsAt && '〜' + formatJst(event.endsAt, 'HH:mm')}（日本時間）</p>
              <h3 className="break-words text-lg font-semibold">{event.title}</h3>
            </div>
            {summary === 'ready' ? <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums text-slate-700">
              <span>回答 {counts.answered}/{counts.target}人</span>
              <span>参加予定 {counts.plannedPresent}人</span><span>未回答 {counts.unanswered}人</span>
            </div> : summary === 'updating' && <p role="status" className="text-sm">集計を更新中…</p>}
            <div className="space-y-2 border-t pt-3">
              {self && answers.length === 1 ? <>
                <h4 className="break-words font-semibold">{self.name}の出欠</h4>
                <NextAnswerControl binding={{key, initial: {state: 'ready', value: answers[0]!}, save, read: readAnswer}}
                  disabled={now === null || closed || busy || !!retry} disabledMessage={closed ? '回答受付は終了しました。' : undefined}
                  onConfirmed={read => refreshTotals(team.id, read)}/>
              </> : <p role="status" className="text-sm">自分の回答を確認できません。再読み込みしてください。</p>}
            </div>
          </article>;
        })}
      </section>
      <aside className={panel}>
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Users aria-hidden className="size-5"/>名簿</h2>
        {people ? <NextRosterPage page={projectNextRosterPage(people, {gradeEnabled: false})}/> :
          <p role="alert">名簿を取得できませんでした。再読み込みしてください。</p>}
      </aside>
    </div>}
  </div>;
}
