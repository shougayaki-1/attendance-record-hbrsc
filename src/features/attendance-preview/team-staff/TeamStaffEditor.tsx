'use client';

import { useEffect, useId, useState } from 'react';
import type { FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type {
  AttendanceMutationModel, AttendanceReadModel, StaffAssignment,
  StaffDirectoryEntry, StaffDuty, StaffSettingsSnapshot, TeamRole,
} from '@/lib/attendance-web/contracts';

export type StaffEditorModel = Pick<AttendanceReadModel, 'staffSettings'> &
  Pick<AttendanceMutationModel, 'saveStaff' | 'removeStaff'>;
type EditableRole = Exclude<TeamRole, 'owner'>;
type ScopeKind = 'team' | 'grades' | 'groups';
interface DutyDraft {
  duty: StaffDuty; kind: ScopeKind; grades: string; groups: string[]; year: string;
}
interface EditDraft { accountId: string; role: EditableRole; duties: DutyDraft[] }

const roleLabel: Record<TeamRole, string> = {
  owner: 'チーム責任者', admin: '管理担当', manager: '運営担当', coach: 'コーチ',
};
const dutyLabel: Record<StaffDuty, string> = {
  roster: '名簿・参加者の管理', schedule: '予定の管理',
  delivery: '配信の担当', 'attendance-review': '出欠確認',
};
const allDuties = Object.keys(dutyLabel) as StaffDuty[];
const newDuty = (): DutyDraft => ({ duty: 'attendance-review', kind: 'team', grades: '', groups: [], year: '' });

function editDraft(entry: StaffDirectoryEntry): EditDraft {
  const assignments: StaffAssignment[] = entry.assignments ?? entry.duties.map(duty => ({
    duty, scope: { kind: 'team' },
  }));
  const duties = assignments.map(({ duty, scope, year }): DutyDraft => ({
    duty, kind: scope.kind, grades: scope.kind === 'grades' ? scope.grades.join(', ') : '',
    groups: scope.kind === 'groups' ? [...scope.groupIds] : [], year: year?.toString() ?? '',
  }));
  if (entry.role === 'owner') throw new Error('責任者の引継ぎは別操作です');
  return { accountId: entry.accountId, role: entry.role, duties };
}

function assignmentsOf(draft: EditDraft): StaffAssignment[] | { message: string } {
  const result: StaffAssignment[] = [];
  for (const item of draft.duties) {
    const year = item.year.trim() ? Number(item.year) : undefined;
    if (year !== undefined && (!Number.isInteger(year) || year < 1)) return { message: '年度は正の整数で入力してください。' };
    const meta = { duty: item.duty, ...(year === undefined ? {} : { year }) };
    if (item.kind === 'team') result.push({ ...meta, scope: { kind: 'team' } });
    if (item.kind === 'grades') {
      const gradeParts = item.grades.trim().split(/[、,\s]+/).filter(Boolean);
      const grades = [...new Set(gradeParts.map(Number))];
      if (!grades.length || grades.some(grade => !Number.isInteger(grade) || grade < 1)) {
        return { message: '対象の学年を数字で入力してください。' };
      }
      result.push({ ...meta, scope: { kind: 'grades', grades } });
    }
    if (item.kind === 'groups') {
      if (!item.groups.length) return { message: 'グループを選んでください。' };
      result.push({ ...meta, scope: { kind: 'groups', groupIds: item.groups } });
    }
  }
  return result;
}

const inputClass = 'min-h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm';

export function TeamStaffEditor({ teamId, model }: { teamId: string; model: StaffEditorModel }) {
  // Reset at the explicit team boundary; unsaved team switching is handled by the parent workspace.
  return <ScopedStaffEditor key={teamId} teamId={teamId} model={model} />;
}

function ScopedStaffEditor({ teamId, model }: { teamId: string; model: StaffEditorModel }) {
  const [snapshot, setSnapshot] = useState<StaffSettingsSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<EditDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [confirmRemoval, setConfirmRemoval] = useState(false);
  const headingId = useId();

  useEffect(() => {
    let active = true;
    model.staffSettings(teamId).then(value => {
      if (active) { setSnapshot(value); setLoading(false); }
    }).catch(() => {
      if (active) { setError('担当一覧を取得できませんでした。'); setLoading(false); }
    });
    return () => { active = false; };
  }, [model, teamId]);

  const clearMessages = () => { setNotice(''); setError(''); };
  const cancel = () => { setDraft(null); setConfirmRemoval(false); clearMessages(); };
  const candidate = snapshot?.entries.find(entry => entry.accountId === draft?.accountId);
  const setDuty = (index: number, update: Partial<DutyDraft>) => {
    setDraft(value => value && ({ ...value, duties: value.duties.map((item, i) => i === index ? { ...item, ...update } : item) }));
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!snapshot || !draft || saving) return;
    const assignments = assignmentsOf(draft);
    clearMessages();
    if ('message' in assignments) { setError(assignments.message); return; }
    setSaving(true);
    try {
      const result = await model.saveStaff({
        teamId, accountId: draft.accountId, role: draft.role,
        assignments, expectedRevision: snapshot.revision,
      });
      if (result.state === 'confirmed' || result.state === 'unchanged') {
        setSnapshot(result.value); setDraft(null); setNotice(result.state === 'confirmed' ? '担当を保存しました。' : '変更はありません。');
      } else if (result.state === 'conflict') {
        if (result.current) setSnapshot(result.current);
        setError('担当一覧が更新されています。内容を確認してから保存してください。');
      } else setError(result.state === 'unknown' ? '保存結果を確認できませんでした。一覧を確認してください。' : result.message);
    } catch { setError('担当を保存できませんでした。入力は残っています。'); }
    finally { setSaving(false); }
  };

  const remove = async () => {
    if (!snapshot || !candidate || saving) return;
    setSaving(true); clearMessages();
    try {
      const result = await model.removeStaff({ teamId, accountId: candidate.accountId, expectedRevision: snapshot.revision });
      if (result.state === 'confirmed' || result.state === 'unchanged') {
        setSnapshot(result.value); setDraft(null); setConfirmRemoval(false); setNotice('担当一覧から外しました。');
      } else if (result.state === 'conflict') {
        if (result.current) setSnapshot(result.current);
        setError('担当一覧が更新されています。もう一度確認してください。');
      } else setError(result.state === 'unknown' ? '結果を確認できませんでした。' : result.message);
    } catch { setError('担当情報を更新できませんでした。'); }
    finally { setSaving(false); }
  };

  return (
    <section aria-labelledby={headingId} className="mx-auto max-w-3xl space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={headingId} className="text-xl font-semibold">スタッフの担当</h2>
        {!draft && snapshot && <Button type="button" disabled={!snapshot.candidates.length} onClick={() => {
          clearMessages(); setDraft({ accountId: '', role: 'coach', duties: [] });
        }}>スタッフを追加</Button>}
      </div>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {loading ? <p role="status">担当一覧を読み込み中…</p> : !snapshot ? <p>担当一覧がありません。</p> : (
        <>
          <ul className="divide-y rounded-md border">
            {snapshot.entries.map(entry => (
              <li key={entry.accountId} className="flex flex-wrap items-center justify-between gap-3 p-3">
                <div className="min-w-0">
                  <p className="font-medium break-words">{entry.displayName}</p>
                  <p className="text-sm text-muted-foreground">{roleLabel[entry.role]}</p>
                  {entry.duties.length > 0 && <p className="text-sm">{entry.duties.map(duty => dutyLabel[duty]).join('、')}</p>}
                </div>
                {entry.role !== 'owner' && !draft && <Button type="button" variant="outline" onClick={() => { clearMessages(); setDraft(editDraft(entry)); }} aria-label={entry.displayName + 'の担当を編集'}>編集</Button>}
              </li>
            ))}
          </ul>
          {draft && (
            <form className="space-y-5 rounded-md border p-4" onSubmit={save}>
              <h3 className="font-semibold">{candidate ? candidate.displayName + 'の担当を編集' : 'スタッフを追加'}</h3>
              {!candidate && <label className="block space-y-1">対象者
                <select required aria-label="対象者" value={draft.accountId} onChange={event => setDraft({ ...draft, accountId: event.target.value })} className={inputClass} disabled={saving}>
                  <option value="">選んでください</option>
                  {snapshot.candidates.map(account => <option key={account.id} value={account.id}>{account.displayName}</option>)}
                </select>
              </label>}
              <label className="block space-y-1">現在の担当区分
                <select aria-label="現在の担当区分" value={draft.role} className={inputClass} disabled={saving}
                  onChange={event => setDraft({ ...draft, role: event.target.value as EditableRole })}>
                  {(['admin', 'manager', 'coach'] as const).map(role => <option key={role} value={role}>{roleLabel[role]}</option>)}
                </select>
              </label>
              <fieldset className="space-y-2" disabled={saving}>
                <legend className="font-medium">担当業務</legend>
                {draft.duties.map((current, index) => (
                  <div className="space-y-3 border-b py-3" key={index}>
                    <div className="flex items-end gap-2">
                      <label className="flex-1 space-y-1">担当業務 {index + 1}
                        <select aria-label={'担当業務 ' + (index + 1)} value={current.duty} className={inputClass}
                          onChange={event => setDuty(index, { duty: event.target.value as StaffDuty })}>
                          {allDuties.map(duty => <option key={duty} value={duty}>{dutyLabel[duty]}</option>)}
                        </select>
                      </label>
                      <Button type="button" variant="ghost" aria-label={'担当業務 ' + (index + 1) + 'を削除'}
                        onClick={() => setDraft(value => value && ({ ...value, duties: value.duties.filter((_, i) => i !== index) }))}>削除</Button>
                    </div>
                    <label className="block space-y-1">対象範囲
                      <select aria-label={'対象範囲 ' + (index + 1)} className={inputClass} value={current.kind}
                        onChange={event => setDuty(index, { kind: event.target.value as ScopeKind })}>
                        <option value="team">チーム全体</option>
                        {(snapshot.gradeEnabled || current.kind === 'grades') && <option value="grades">学年を指定</option>}
                        {(snapshot.groups.length > 0 || current.kind === 'groups') && <option value="groups">グループを指定</option>}
                      </select>
                    </label>
                    {current.kind === 'grades' &&
                      <label className="block space-y-1">学年（複数可）
                        <Input value={current.grades} placeholder="3, 4" onChange={event => setDuty(index, { grades: event.target.value })} />
                      </label>}
                    {current.kind === 'groups' &&
                      <fieldset className="space-y-1">
                        <legend>グループ（複数可）</legend>
                        {snapshot.groups.length === 0 && <p className="text-sm text-muted-foreground">このチームにはグループがありません。</p>}
                        {snapshot.groups.map(group => <label key={group.id} className="flex min-h-10 items-center gap-2">
                          <input type="checkbox" checked={current.groups.includes(group.id)} className="h-5 w-5 accent-primary" onChange={event =>
                            setDuty(index, { groups: event.target.checked ? [...current.groups, group.id] : current.groups.filter(id => id !== group.id) })}/>
                          {group.name}
                        </label>)}
                      </fieldset>}
                    <label className="block space-y-1">適用年度（任意）
                      <Input type="number" min="1" value={current.year} onChange={event => setDuty(index, { year: event.target.value })} placeholder="2027" />
                    </label>
                  </div>
                ))}
                <Button type="button" variant="outline" onClick={() =>
                  setDraft(value => value && ({ ...value, duties: [...value.duties, newDuty()] }))}>担当業務を追加</Button>
              </fieldset>
              {candidate && !confirmRemoval && <Button type="button" variant="ghost" disabled={saving} onClick={() => setConfirmRemoval(true)}>担当から外す</Button>}
              {confirmRemoval && <div className="space-y-2 rounded-md border p-3">
                <p>この担当だけを外します。参加者本人・家族としての関係は変更しません。</p>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" onClick={() => setConfirmRemoval(false)}>やめる</Button>
                  <Button type="button" variant="destructive" disabled={saving} onClick={remove}>担当を外す</Button>
                </div>
              </div>}
              <div className="flex flex-wrap justify-end gap-2">
                <Button type="button" variant="outline" disabled={saving} onClick={cancel}>キャンセル</Button>
                <Button type="submit" disabled={saving || !draft.accountId || confirmRemoval}>{saving ? '保存中…' : '保存する'}</Button>
              </div>
            </form>
          )}
        </>
      )}
    </section>
  );
}
