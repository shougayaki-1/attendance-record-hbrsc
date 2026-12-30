// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { DashboardEventsClient } from '@/app/_components/dashboard-events-client';
import { RosterConnectedView } from '@/components/attendance-next/roster-connected-view';
import { nextScheduleRows } from '@/features/attendance-navigation/next-schedule-display';
import type { HomeEventRow } from '@/features/attendance-navigation/home-display';
import type { AnswerSaveCommand, AttendanceDataSource, AtomicAnswerOutcome } from '@/lib/attendance-next/data-port';
import { planRosterIntake, rosterOnDate } from '@/lib/attendance-next/roster-intake';
import { planOccurrencePublication } from '@/lib/attendance-next/occurrence-publication';
import { currentSelection, planAnswerCommit, readPlannedAnswer, type EventBusinessState } from '@/lib/attendance-next/event-persistence-values';
import { currentCountsFromRows } from '@/lib/attendance-next/event-row-values';
import { ordinaryDataBoundary } from '@/lib/attendance-next/ordinary-data-boundary';
import { answerRowToRead } from '@/lib/attendance-next/postgres-row-adapter';

vi.mock('next/dynamic', async () => {
  const { AttendanceToggle } = await import('@/components/attendance-toggle');
  return { default: () => AttendanceToggle };
});
vi.mock('next/navigation', () => ({ useRouter: () => ({}) }));
vi.mock('@/actions/family-actions', () => ({ updateAttendance: vi.fn() }));

// S01 business values only. P1 is supplied as input. No account, link, service,
// notification, database or durable commit is created or exercised by this test.
it('S01: name-only intake → dated roster → single occurrence → one-tap answer → independent reads', async () => {
  const teamId = 'B', onDate = '2027-01-07', now = '2026-12-30T10:00:00+09:00';
  const intake = planRosterIntake({
    teamId, teamName: '架空サークル',
    participants: Array.from({length: 10}, (_, i) => ({
      participantId: 'P' + (i + 1), name: '架空参加者' + (i + 1), from: '2026-12-30',
    })),
  });
  if (intake.state !== 'write-required') throw Error(intake.message);
  const roster = rosterOnDate(intake.next, onDate);
  const published = planOccurrencePublication({
    teamId, id: 'O1', title: '架空練習', startsAt: '2027-01-07T09:00:00+09:00', targetPlan: { mode: 'all' },
  }, roster, now);
  if (published.state !== 'write-required') throw Error(published.message);
  const { id: occurrenceId, title, startsAt } = published.next.occurrence;
  const key = { teamId, occurrenceId, participantId: 'P1' };
  let event: EventBusinessState = published.next;
  let totals = { target: 10, answered: 0, unanswered: 10, plannedPresent: 0 };

  // Apply the single-row change in test memory. Deliberately do not use plan.next
  // as the readback, and verify the materialized count against the underlying rows.
  const commitAnswer = vi.fn(async (command: AnswerSaveCommand): Promise<AtomicAnswerOutcome> => {
    const plan = planAnswerCommit(command, event, now);
    if (plan.state === 'unchanged') return plan.expectedOutcome;
    if (plan.state !== 'write-required') return plan;
    const { current, history, clearReanswer, countDelta } = plan.change;
    event = {
      ...event, answers: [...event.answers.filter(a => a.participantId !== current.participantId), current],
      answerHistory: [...event.answerHistory, history],
      reanswers: clearReanswer ? event.reanswers.filter(a => a.participantId !== current.participantId) : event.reanswers,
    };
    totals = { target: totals.target, answered: totals.answered + countDelta.answered,
      unanswered: totals.unanswered + countDelta.unanswered, plannedPresent: totals.plannedPresent + countDelta.plannedPresent };
    return {state: 'applied', revision: current.responseRevision};
  });
  const readAnswer = vi.fn<AttendanceDataSource['readAnswer']>(async query => {
    const row = readPlannedAnswer(event, query.participantId);
    if (!row) return null;
    return answerRowToRead({
      occurrence_id: row.occurrenceId, participant_id: row.participantId, generation: row.generation,
      response_revision: row.revision, status: row.value?.status ?? null, awaiting_new_answer: row.awaitingNewAnswer,
      shared_note: row.value?.sharedNote ?? null, arrival_at: row.value?.arrivalAt ?? null, departure_at: row.value?.departureAt ?? null,
    });
  });
  const data = ordinaryDataBoundary({
    commitAnswer, readAnswer, readRoster: async () => roster,
    readSchedule: async () => {
      const counts = currentCountsFromRows({state: 'provided', value: currentSelection(event)});
      if (counts.state !== 'available') return null;
      return { teamId, nextCursor: null, rows: [{occurrenceId, title, startsAt, endsAt: null, responseCounts: counts.value}] };
    },
  });
  const schedule = async () => {
    const page = await data.readSchedule({teamId, from: '2027-01-01', until: '2027-02-01', cursor: null});
    return nextScheduleRows(page)?.[0]?.responseSummary;
  };
  const people = await data.readRoster({teamId, onDate, cursor: null});
  expect(await schedule()).toEqual(totals);
  const initial = await data.readAnswer(key);
  expect(initial).toMatchObject({state:'ready', value:{revision:0, value:null}});
  const home: HomeEventRow = {
    id: occurrenceId, title, teamId, teamName: intake.next.team.name, startAt: startsAt, dateLabel: '1/7', location: null,
    creating: false, responseOpen: true, rows: [{id:'P1', name:roster.rows[0]!.name, status:'undecided', note:''}],
    responseCount: {target:1, answered:0, unanswered:1},
  };

  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  try {
    act(() => root.render(<RosterConnectedView roster={{result:people, options:{gradeEnabled:false}}}/>));
    expect(container.querySelectorAll('li')).toHaveLength(10);
    expect(container.textContent).not.toMatch(/学年|生年月日|家族/);
    act(() => root.render(<DashboardEventsClient rows={[home]}
      nextAnswers={[{key, initial, read:data.readAnswer, save:data.saveAnswer}]}/>));
    const click = async (label: string) => act(async () => {
      [...container.querySelectorAll('button')].find(b => b.textContent === label)!.click();
    });
    await click('出席');
    expect(commitAnswer).toHaveBeenCalledTimes(1);
    expect(readAnswer).toHaveBeenCalledTimes(2);
    expect(readAnswer).toHaveBeenLastCalledWith(key);
    expect(container.textContent).toContain('保存済み：出席');
    expect(container.textContent).toContain('範囲内 0件');
    expect(totals).toEqual({ target:10, answered:1, unanswered:9, plannedPresent:1 });
    expect(await schedule()).toEqual(totals);

    await click('欠席');
    expect(commitAnswer).toHaveBeenCalledTimes(1);
    await click('回答を保存');
    expect(commitAnswer.mock.calls[1]?.[0].expectedRevision).toBe(1);
    expect(await data.readAnswer(key)).toMatchObject({state:'ready', value:{revision:2, value:{status:'absent'}}});
    expect(totals).toEqual({ target:10, answered:1, unanswered:9, plannedPresent:0 });
    expect(await schedule()).toEqual(totals);
    expect(event.answers).toHaveLength(1);
    expect(event.answerHistory.map(r => r.value.status)).toEqual(['present', 'absent']);
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});
