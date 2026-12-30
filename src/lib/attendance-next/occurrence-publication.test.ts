import { describe, expect, it } from 'vitest';
import { currentSelection, planTargetSet } from './event-persistence-values';
import { currentCountsFromRows } from './event-row-values';
import { planOccurrencePublication, planOccurrenceTargets, resolveTargets, type OccurrenceDraft, type TargetPlan } from './occurrence-publication';
import type { CompleteRoster } from './roster-intake';

const now = '2026-12-30T00:00:00Z';
const draft: OccurrenceDraft = {
  teamId: 'A', id: 'O1', title: ' 合同練習 ', startsAt: '2027-01-06T15:00:00Z', targetPlan: { mode: 'all' },
};
const roster: CompleteRoster = {
  teamId: 'A', onDate: '2027-01-07', complete: true, nextCursor: null,
  knownGrades: [3, 4, 5], knownGroupIds: ['A', 'B', 'GK'],
  rows: ['B', 'B', 'A', 'A GK', 'A', 'A GK', 'B GK', 'B'].map((groups, i) => ({
    participantId: 'P' + (i + 1), name: '架空' + (i + 1), grade: i < 4 ? 4 : 3, groupIds: groups.split(' '),
  })),
};
const condition = (grades: number[], groupIds: string[] = []) => ({ grades, groupIds });
const by = (conditions: ReturnType<typeof condition>[], explicitParticipantIds: string[] = []): TargetPlan =>
  ({ mode: 'conditions', conditions, explicitParticipantIds });

describe('ordinary initial publication plan', () => {
  const examples: [string, TargetPlan, number[]][] = [
    ['3・4年', by([condition([3, 4])]), [1, 2, 3, 4, 5, 6, 7, 8]],
    ['AとB', by([condition([], ['A', 'B'])]), [1, 2, 3, 4, 5, 6, 7, 8]],
    ['4年のA', by([condition([4], ['A'])]), [3, 4]],
    ['3・4年のA', by([condition([3, 4], ['A'])]), [3, 4, 5, 6]],
    ['3年全員と4年のA', by([condition([3]), condition([4], ['A'])]), [3, 4, 5, 6, 7, 8]],
    ['4年全員とGK', by([condition([4]), condition([], ['GK'])]), [1, 2, 3, 4, 6, 7]],
    ['個別追加と重複', by([condition([4]), condition([], ['GK'])], ['P4', 'P8']), [1, 2, 3, 4, 6, 7, 8]],
  ];
  it.each(examples)('S06 selection and initial counts agree for %s', (_, targetPlan, expected) => {
    const plan = planOccurrencePublication({ ...draft, targetPlan }, roster, now);
    if (plan.state !== 'write-required') throw Error(plan.message);
    expect(plan.next.occurrence).toMatchObject({ title: '合同練習', publishedAt: now, revision: 1, targetPlan });
    expect(plan.next.targets.map(p => p.participantId)).toEqual(expected.map(i => 'P' + i));
    expect(plan.next.targetHistory).toHaveLength(expected.length);
    expect(currentCountsFromRows({ state: 'provided', value: currentSelection(plan.next) })).toEqual({
      state: 'available', value: { target: expected.length, answered: 0, plannedPresent: 0, unanswered: expected.length },
    });
  });

  it('requires an explicitly complete and unique roster for the exact JST date and team', () => {
    for (const data of [{ ...roster, complete: false }, { ...roster, nextCursor: 'P8' },
      { ...roster, teamId: 'B' }, { ...roster, onDate: '2027-01-06' }, { ...roster, rows: [...roster.rows, ...roster.rows] }]) {
      expect(resolveTargets(draft, data).state).toBe('rejected');
    }
  });

  it('allows known but empty future-year conditions at midnight JST, never unknown or missing criteria', () => {
    const future = { ...draft, startsAt: '2027-03-31T15:00:00Z', targetPlan: by([condition([5])]) };
    const dated = { ...roster, onDate: '2027-04-01' };
    const plan = planOccurrencePublication(future, dated, now);
    expect(plan).toMatchObject({ state: 'write-required', next: { targets: [], occurrence: { revision: 1 } } });
    expect(planOccurrencePublication({ ...draft, targetPlan: future.targetPlan }, roster, now).state).toBe('rejected');
    expect(planOccurrencePublication({ ...future, targetPlan: { mode: 'unselected' } }, dated, now).state).toBe('rejected');
    for (const targetPlan of [by([]), by([condition([])]), by([condition([6])]),
      by([condition([], ['missing'])]), by([], ['unknown'])]) {
      expect(planOccurrencePublication({ ...future, targetPlan }, dated, now).state).toBe('rejected');
    }
  });

  it('requires fixed selection for capacity and leaves any vacancy unfilled', () => {
    const fixed = { ...draft, targetMode: 'fixed' as const, targetPlan: by([condition([4], ['A'])]), capacity: 3 };
    const plan = planOccurrencePublication(fixed, roster, now);
    if (plan.state !== 'write-required') throw Error(plan.message);
    expect(plan.next.occurrence.targetPlan).toEqual({ mode: 'fixed', participantIds: ['P3', 'P4'] });
    expect(planTargetSet(plan.next, [], now)).toEqual({ state: 'unchanged' });
    for (const capacity of [0, 1, 1.5]) {
      expect(planOccurrencePublication({ ...fixed, capacity }, roster, now).state).toBe('rejected');
    }
    expect(planOccurrencePublication({ ...draft, capacity: 8 }, roster, now).state).toBe('rejected');
    const explicit = { ...fixed, targetPlan: { mode: 'fixed' as const, participantIds: ['P3', 'P4'] } };
    expect(planOccurrencePublication(explicit, roster, now)).toEqual(plan);
    explicit.targetPlan.participantIds.push('unknown');
    expect(planOccurrencePublication(explicit, roster, now).state).toBe('rejected');
  });

  it('rejects blank titles, invalid or past starts, reversed times and deadlines after the start', () => {
    for (const patch of [{ title: '　' }, { startsAt: '2027-01-07T10:00' }, { startsAt: now },
      { endsAt: draft.startsAt }, { deadlineAt: '2027-01-07T01:00:00+09:00' }]) {
      expect(planOccurrencePublication({ ...draft, ...patch }, roster, now).state).toBe('rejected');
    }
  });

  it('retains an edited rule even when all participants still match at the time of the edit', () => {
    const result = planOccurrencePublication(draft, roster, now);
    if (result.state !== 'write-required') throw Error(result.message);
    const edit = {targetPlan: by([condition([3, 4])]), expectedRevision: 1};
    const updated = planOccurrenceTargets(result.next, roster, now, edit);
    if (updated.state !== 'write-required') throw Error(updated.state);
    expect(updated.next.occurrence.revision).toBe(2);
    expect(updated.next.targetHistory).toHaveLength(8);
    const added = {...roster, rows:[...roster.rows, {participantId:'P9', name:'架空9', grade:5, groupIds:[]}]};
    expect(planOccurrenceTargets(updated.next, added, now).state).toBe('unchanged');
  });
});
