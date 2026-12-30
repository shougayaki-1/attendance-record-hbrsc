import { planTargetSet, type EventBusinessState, type TargetSelection } from './event-persistence-values';
import { academicYear, validInstant } from './ordinary-datetime';
import { validRosterId, type DatedRoster } from './roster-intake';
import type { TargetPlan } from './event-record-values';
export type { TargetPlan } from './event-record-values';

export interface OccurrenceDraft {
  teamId: string;
  id: string;
  title: string;
  startsAt: string;
  endsAt?: string;
  deadlineAt?: string;
  latePolicy?: 'first-until-start' | 'strict';
  targetPlan: TargetPlan | { mode: 'unselected' };
  targetMode?: 'dynamic' | 'fixed';
  capacity?: number;
}
type Rejected = { state: 'rejected'; message: string };
const reject = (message: string): Rejected => ({ state: 'rejected', message });

function japanDate(instant: string) {
  return new Date(Date.parse(instant) + 9 * 3600000).toISOString().slice(0, 10);
}

/** Match against the entire dated roster once so overlapping conditions and
 * individual additions never duplicate participants or affect the denominator. */
export function resolveTargets(
  { teamId, startsAt, targetPlan }: Pick<OccurrenceDraft, 'teamId' | 'startsAt' | 'targetPlan'>,
  roster: DatedRoster, operation: 'selection' | 'refresh' = 'selection',
): { state: 'ready'; value: TargetSelection[] } | Rejected {
  if (!validRosterId(teamId) || roster.teamId !== teamId || !validInstant(startsAt)
    || roster.onDate !== japanDate(startsAt) || roster.complete !== true || roster.nextCursor !== null) {
    return reject('開催日とチームが一致する名簿を全件用意してください。');
  }
  const ids = new Set(roster.rows.map(p => p.participantId));
  if (ids.size !== roster.rows.length || roster.rows.some(p => !validRosterId(p.participantId) || !p.name.trim())) {
    return reject('名簿の重複と参加者情報を確認してください。');
  }
  let selected = roster.rows;
  if (targetPlan.mode === 'fixed') {
    const fixed = new Set(targetPlan.participantIds);
    if (!fixed.size || targetPlan.participantIds.some(id => !ids.has(id))) return reject('固定する参加者を確認してください。');
    selected = selected.filter(p => fixed.has(p.participantId));
  } else if (targetPlan.mode === 'conditions') {
    const { conditions, explicitParticipantIds } = targetPlan;
    if (!conditions.length && !explicitParticipantIds.length) return reject('回答対象を選んでください。');
    if (conditions.some(row => (!row.grades.length && !row.groupIds.length)
      || row.grades.some(g => !Number.isInteger(g) || g < 1 || !roster.knownGrades?.includes(g))
      || row.groupIds.some(id => !validRosterId(id) || !roster.knownGroupIds?.includes(id)))) {
      return reject('対象の学年とグループを確認してください。');
    }
    if (operation === 'selection' && explicitParticipantIds.some(id => !ids.has(id))) return reject('個別の参加者を確認してください。');
    const explicit = new Set(explicitParticipantIds);
    selected = selected.filter(p => explicit.has(p.participantId) || conditions.some(row =>
      (!row.grades.length || (p.grade !== undefined && row.grades.includes(p.grade))) &&
      (!row.groupIds.length || p.groupIds.some(id => row.groupIds.includes(id)))
    ));
  } else if (targetPlan.mode !== 'all') return reject('回答対象を選んでください。');

  return { state: 'ready', value: selected.map(({ participantId, name, grade, groupIds }) => ({
    participantId, participantName: name, grade, groupIds: [...groupIds],
  })) };
}

function copyRule(plan: TargetPlan): TargetPlan {
  if (plan.mode === 'conditions') return {
    mode: 'conditions', explicitParticipantIds: [...plan.explicitParticipantIds],
    conditions: plan.conditions.map(row => ({ grades: [...row.grades], groupIds: [...row.groupIds] })),
  };
  return plan.mode === 'all' ? { mode: 'all' } : { mode: 'fixed', participantIds: [...plan.participantIds] };
}

/** A proposed initial publication with target history. No records are saved here. */
export function planOccurrencePublication(
  draft: OccurrenceDraft, roster: DatedRoster, now: string,
): { state: 'write-required'; next: EventBusinessState } | Rejected {
  const { id, teamId, startsAt, endsAt, deadlineAt, capacity, targetPlan } = draft;
  const title = draft.title.trim();
  if (targetPlan.mode === 'unselected') return reject('回答対象を選んでください。');
  if (!validRosterId(id) || !title) return reject('予定名と開催回を確認してください。');
  if (!validInstant(now) || !validInstant(startsAt) || Date.parse(startsAt) <= Date.parse(now)) {
    return reject('開催開始は未来の日時を指定してください。');
  }
  if (endsAt !== undefined && (!validInstant(endsAt) || Date.parse(endsAt) <= Date.parse(startsAt))) {
    return reject('終了は開始より後にしてください。');
  }
  if (deadlineAt !== undefined && (!validInstant(deadlineAt) || Date.parse(deadlineAt) > Date.parse(startsAt))) {
    return reject('締切は開催開始以前にしてください。');
  }
  const targetMode = draft.targetMode ?? (targetPlan.mode === 'fixed' ? 'fixed' : 'dynamic');
  if (targetPlan.mode === 'fixed' && targetMode !== 'fixed') return reject('固定対象の設定を確認してください。');
  if (capacity !== undefined && (!Number.isSafeInteger(capacity) || capacity < 1 || targetMode !== 'fixed')) {
    return reject('定員を指定する場合は対象者を固定し、1以上の整数を入力してください。');
  }
  const selected = resolveTargets(draft, roster);
  if (selected.state === 'rejected') return selected;
  if (!selected.value.length && (targetMode === 'fixed' || academicYear(roster.onDate) <= academicYear(japanDate(now)))) {
    return reject('回答対象が0人です。対象を確認してください。');
  }

  const initial: EventBusinessState = {
    occurrence: { id, teamId, title, publishedAt: now, revision: 0, state: 'published', startsAt, endsAt, deadlineAt,
      targetPlan: targetMode === 'fixed' ? {mode: 'fixed', participantIds: selected.value.map(p => p.participantId)} : copyRule(targetPlan),
      targetMode, capacity, latePolicy: draft.latePolicy ?? 'first-until-start' },
    targets: [], targetHistory: [], answers: [], answerHistory: [], reanswers: [],
  };
  const targets = planTargetSet(initial, selected.value, now, targetMode === 'fixed');
  if (targets.state === 'rejected') return targets;
  // A valid next-year empty selection still publishes version one.
  const state = targets.state === 'write-required' ? targets.next : initial;
  return { state: 'write-required', next: { ...state, occurrence: { ...state.occurrence, revision: 1 } } };
}

/** Keep an explicit change of conditions and its target diff in one planned
 * revision, even when the set happens to be identical on the day of the edit. */
export function planOccurrenceTargets(
  current: EventBusinessState, roster: DatedRoster, now: string,
  edit?: { expectedRevision: number; targetPlan: TargetPlan },
): { state: 'write-required'; next: EventBusinessState } | { state: 'conflict' | 'unchanged' } | Rejected {
  const occurrence = current.occurrence;
  if (edit && edit.expectedRevision !== occurrence.revision) return { state: 'conflict' };
  if (occurrence.targetMode === 'fixed' && !edit) return { state: 'unchanged' };
  const rule = edit ? copyRule(edit.targetPlan) : occurrence.targetPlan;
  if ((rule.mode === 'fixed') !== (occurrence.targetMode === 'fixed')) return reject('固定対象の設定を確認してください。');
  const selected = resolveTargets({ ...occurrence, targetPlan: rule }, roster, edit ? 'selection' : 'refresh');
  if (selected.state !== 'ready') return selected;
  const targets = planTargetSet(current, selected.value, now, !!edit);
  if (targets.state === 'rejected') return targets;
  if (!edit || JSON.stringify(rule) === JSON.stringify(occurrence.targetPlan)) return targets;
  const next = targets.state === 'write-required' ? targets.next : current;
  return { state: 'write-required', next: { ...next, occurrence: {
    ...occurrence, targetPlan: rule, revision: occurrence.revision + 1,
  } } };
}
