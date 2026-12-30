import { describe, expect, it } from 'vitest';
import type { OrdinaryRosterRow } from './data-port';
import {
  currentSelection, finalSnapshot, planAnswerCommit, planFinalAnswerCorrection,
  planTargetSet, readPlannedAnswer, type EventBusinessState,
} from './event-persistence-values';
import type { AnswerValue } from './event-record-values';
import { currentCountsFromRows, finalCountsFromRows, type FinalSelectionData } from './event-row-values';
import { planOccurrencePublication, planOccurrenceTargets, resolveTargets, type OccurrenceDraft, type TargetPlan } from './occurrence-publication';

const published = '2026-12-30T09:00:00+09:00', answered = '2026-12-31T09:00:00+09:00';
const before = '2027-01-04T09:00:00+09:00', deadlineAt = '2027-01-05T09:00:00+09:00';
const after = '2027-01-06T09:00:00+09:00', start = '2027-01-07T09:00:00+09:00', later = '2027-01-08T09:00:00+09:00';
const rows: OrdinaryRosterRow[] = ['B', 'B', 'A', 'A GK', 'A', 'A GK', 'B GK', 'B'].map((groups, i) => ({
  participantId: 'P' + (i + 1), name: '架空' + (i + 1), grade: i < 4 ? 4 : 3, groupIds: groups.split(' '),
}));
const joined = [...rows, { participantId: 'P9', name: '架空9', grade: 4, groupIds: ['A'] }];
const left = rows.filter(p => p.participantId !== 'P1');
const move = (id: string, group: string) => rows.map(p => p.participantId !== id ? p :
  { ...p, groupIds: p.groupIds.map(g => g === 'GK' ? g : group) });
const original: TargetPlan = { mode: 'conditions', explicitParticipantIds: [],
  conditions: [{ grades: [4], groupIds: [] }, { grades: [], groupIds: ['A'] }] };
const fourth = (group: string): TargetPlan => ({ mode: 'conditions', explicitParticipantIds: [],
  conditions: [{ grades: [4], groupIds: [group] }] });
const roster = (startsAt: string, people = rows) => ({
  teamId: 'A', onDate: startsAt.slice(0, 10), complete: true, nextCursor: null,
  knownGrades: [3, 4], knownGroupIds: ['A', 'B', 'GK'], rows: people,
});

function written<T>(plan: { state: string; next?: T; message?: string }): T {
  if (plan.state !== 'write-required' || !plan.next) throw Error(plan.message ?? plan.state);
  return plan.next;
}
function publish(patch: Partial<OccurrenceDraft> = {}) {
  const draft = { teamId: 'A', id: 'O1', title: '合同練習', startsAt: start, targetPlan: original, ...patch };
  return written(planOccurrencePublication(draft, roster(draft.startsAt), published));
}
function answer(event: EventBusinessState, participantId: string, at: string, value: AnswerValue = { status: 'present' }) {
  const prior = readPlannedAnswer(event, participantId);
  if (!prior) throw Error(participantId);
  return planAnswerCommit({ teamId: 'A', occurrenceId: event.occurrence.id, participantId, value,
    generation: prior.generation, expectedRevision: prior.revision }, event, at);
}
function baseline(patch: Partial<OccurrenceDraft> = {}) {
  let event: EventBusinessState = publish(patch);
  event = written(answer(event, 'P1', answered));
  event = written(answer(event, 'P2', answered, { status: 'late', arrivalAt: '2027-01-07T09:15:00+09:00' }));
  event = written(answer(event, 'P3', answered, { status: 'absent' }));
  return written(answer(event, 'P4', answered));
}
function select(event: EventBusinessState, people: OrdinaryRosterRow[], targetPlan: TargetPlan = original) {
  const result = resolveTargets({ ...event.occurrence, targetPlan }, roster(event.occurrence.startsAt, people));
  if (result.state !== 'ready') throw Error(result.message);
  return result.value;
}
function counts(event: EventBusinessState | FinalSelectionData): [number, number, number, number] {
  const result = 'recordVersion' in event ? finalCountsFromRows({ state: 'provided', value: event })
    : currentCountsFromRows({ state: 'provided', value: currentSelection(event) });
  if (result.state !== 'available') throw Error(result.reason);
  const { target, answered, plannedPresent, unanswered } = result.value;
  return [target, answered, plannedPresent, unanswered];
}

describe('O1 ordinary business values with supplied synthetic rosters', () => {
  it('S09 starts at 6/4/3/2 and handles joining and leaving independently', () => {
    const base = baseline();
    expect(counts(base)).toEqual([6, 4, 3, 2]);
    expect(counts(written(planTargetSet(base, select(base, joined), before)))).toEqual([7, 4, 3, 3]);
    const removed = written(planTargetSet(base, select(base, left), before));
    expect(counts(removed)).toEqual([5, 3, 2, 2]);
    expect(readPlannedAnswer(removed, 'P1')).toBeNull();
    expect(removed.answerHistory.filter(a => a.participantId === 'P1')).toMatchObject([
      { reason: 'answer', value: { status: 'present' } }, { reason: 'excluded' },
    ]);
  });

  it('S10 evaluates independent group moves and a newly supplied fourth-grade A condition', () => {
    const base = baseline();
    const update = (people: OrdinaryRosterRow[], rule: TargetPlan = original) =>
      counts(written(planTargetSet(base, select(base, people, rule), before)));
    expect(update(move('P5', 'B'))).toEqual([5, 4, 3, 1]);
    expect(update(move('P7', 'A'))).toEqual([7, 4, 3, 3]);
    expect(update(rows, fourth('A'))).toEqual([2, 2, 1, 0]);
  });

  it('S10b re-includes P4 as unanswered in the new generation under fourth-grade B', () => {
    const base = baseline(), rule = fourth('B');
    const edit = { targetPlan: rule, expectedRevision: base.occurrence.revision };
    const narrowed = written(planOccurrenceTargets(base, roster(start), before, edit));
    expect(narrowed.occurrence.targetPlan).toEqual(rule);
    expect(narrowed.occurrence.revision).toBe(base.occurrence.revision + 1);
    expect(planOccurrenceTargets(narrowed, roster(start), before, edit).state).toBe('conflict');
    expect(counts(narrowed)).toEqual([2, 2, 2, 0]);
    expect(narrowed.answers.map(a => a.participantId)).toEqual(['P1', 'P2']);
    const back = written(planOccurrenceTargets(narrowed, roster(start, move('P4', 'B')), after));
    expect(counts(back)).toEqual([3, 2, 2, 1]);
    expect(readPlannedAnswer(back, 'P4')).toMatchObject({ generation: 2, revision: 0, value: null });
    expect(back.answerHistory.filter(a => a.participantId === 'P4')).toMatchObject([
      { generation: 1, reason: 'answer', value: { status: 'present' } }, { generation: 1, reason: 'excluded' },
    ]);
  });

  it.each(['first-until-start', 'strict'] as const)('S11 applies the deadline per generation under %s', latePolicy => {
    const base = baseline({ deadlineAt, latePolicy });
    const removed = written(planTargetSet(base, select(base, left), before));
    const expanded = written(planTargetSet(removed, select(removed, joined), after));
    expect(answer(expanded, 'P5', after).state).toBe('rejected');
    for (const id of ['P9', 'P1']) {
      expect(answer(expanded, id, start).state).toBe('rejected');
      const first = answer(expanded, id, after);
      if (latePolicy === 'strict') expect(first.state).toBe('rejected');
      else expect(answer(written(first), id, after, { status: 'absent' }).state).toBe('rejected');
    }
  });

  it('S12 keeps six fixed targets when a seventh person qualifies', () => {
    const fixed = baseline({ targetMode: 'fixed', capacity: 6 });
    const eligible = select(fixed, joined);
    expect(eligible).toHaveLength(7);
    expect(planTargetSet(fixed, eligible, before).state).toBe('unchanged');
    expect(planTargetSet(fixed, eligible, before, true).state).toBe('rejected');
    expect(counts(fixed)).toEqual([6, 4, 3, 2]);
  });

  it('S14 keeps the first supplied occurrence at six and updates only the future two', () => {
    const first = baseline();
    const frozen = written(finalSnapshot(first, 1, start));
    expect(planTargetSet(first, select(first, joined), later).state).toBe('rejected');
    const future = ['14', '21'].map((day, i) => {
      const event = publish({ id: 'O' + (i + 2), startsAt: '2027-01-' + day + 'T09:00:00+09:00' });
      return counts(written(planTargetSet(event, select(event, joined), later)))[0];
    });
    const totals = [counts(frozen)[0], ...future];
    expect(totals).toEqual([6, 7, 7]);
    expect(totals.reduce((sum, n) => sum + n, 0)).toBe(20);
  });

  it('S15 preserves the original snapshot and records a reasoned correction in a separate version', () => {
    const base = baseline();
    const finalized: EventBusinessState = { ...base, occurrence: { ...base.occurrence, state: 'finalized' } };
    const originalRecord = written(finalSnapshot(finalized, 1, start));
    for (const people of [joined, left, move('P5', 'B')]) {
      expect(planTargetSet(finalized, select(finalized, people), later).state).toBe('rejected');
    }
    const correct = (reason: string) => planFinalAnswerCorrection(finalized, 'P1', { status: 'absent' }, reason, later);
    expect(correct('　').state).toBe('rejected');
    const corrected = written(correct('入力の訂正'));
    expect(corrected.answerHistory.at(-1)).toMatchObject({
      participantId: 'P1', reason: 'correction', correctionReason: '入力の訂正', responseRevision: 2,
    });
    expect(counts(written(finalSnapshot(corrected, 2, later)))).toEqual([6, 4, 2, 2]);
    expect(counts({ ...originalRecord, answerHistory: corrected.answerHistory })).toEqual([6, 4, 3, 2]);
  });
});
