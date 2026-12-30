// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { DashboardEventsClient } from '@/app/_components/dashboard-events-client';
import { EventsClient } from '@/app/events/events-client';
import { RosterConnectedView } from '@/components/attendance-next/roster-connected-view';
import { projectConfirmedAnswer } from '@/features/attendance-navigation/confirmed-answer-display';
import type { HomeEventRow } from '@/features/attendance-navigation/home-display';
import { formatJst } from '@/lib/date-utils';
import { openS01 } from './fixture';

// Use the real answer control in jsdom. The list view does not open the calendar.
vi.mock('next/dynamic', async () => {
  const { AttendanceToggle } = await import('@/components/attendance-toggle');
  return { default: () => AttendanceToggle };
});
vi.mock('next/navigation', () => ({
  useRouter: () => ({}), usePathname: () => '/events', useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/actions/family-actions', () => ({ updateAttendance: vi.fn() }));

// P1 is an explicitly supplied synthetic participant. Each visit starts with a
// new React root and new reads, without carrying over any client-side answers.
it('S01 restores the saved answer, totals and ordered history across two database reopens', async () => {
  const session = await openS01();
  const changes = ['present', 'absent'] as const;
  const labels = ['未回答', '出席', '欠席'] as const;

  async function checkStored(revision: number) {
    const status = changes[revision - 1];
    const initial = await session.data.readAnswer(session.key);
    if (initial.state !== 'ready') throw Error(initial.message);
    expect(initial.value).toMatchObject({
      participantId: session.key.participantId, occurrenceId: session.key.occurrenceId,
      revision, awaitingNewAnswer: false, value: status ? {status} : null,
    });
    expect(await session.inspect()).toEqual({
      current: status ? [status] : [], history: changes.slice(0, revision),
    });
    return initial;
  }

  async function visit(revision: number) {
    const { key, data, teamName, onDate, untilDate } = session;
    const { teamId, participantId, occurrenceId } = key;
    const container = document.createElement('div');
    const root = createRoot(container);
    const click = (label: string) => {
      const button = [...container.querySelectorAll('button')].find(b => b.textContent === label);
      if (!button || button.disabled) throw Error('操作できるボタンがありません ' + label);
      button.click();
    };
    const checkHome = (version: number) => {
      expect(container.textContent).toContain('保存済み：' + labels[version]);
      expect(container.textContent).toContain(version ? '範囲内 0件' : '範囲内 1件');
      expect(container.querySelector('[role="alert"]')).toBeNull();
    };
    async function showSchedule(version: number) {
      const schedule = await data.readSchedule({
        teamId, from: onDate + 'T00:00:00+09:00', until: untilDate + 'T00:00:00+09:00', cursor: null,
      });
      if (schedule.state !== 'ready') throw Error(schedule.message);
      expect(schedule.value.nextCursor).toBeNull();
      expect(schedule.value.rows).toHaveLength(1);
      const event = schedule.value.rows.find(row => row.occurrenceId === occurrenceId);
      if (!event) throw Error('開催日の予定が取得できません。');
      expect(event.title).toBe('架空の単発練習');
      expect(Date.parse(event.startsAt)).toBe(Date.parse(onDate + 'T09:00:00+09:00'));
      expect(event.endsAt && Date.parse(event.endsAt)).toBe(Date.parse(onDate + 'T11:00:00+09:00'));
      const answered = version === 0 ? 0 : 1;
      expect(event.responseCounts).toEqual({
        target: 10, answered, unanswered: 10 - answered, plannedPresent: version === 1 ? 1 : 0,
      });
      act(() => root.render(<EventsClient events={[]} teams={[{id: teamId, name: teamName}]} nextSchedule={schedule}/>));
      expect(container.textContent).toContain(event.title);
      expect(container.textContent).toContain(formatJst(event.startsAt, 'M/d(E) HH:mm'));
      expect(container.textContent).toContain('回答 ' + answered + '/10人');
      return event;
    }
    try {
      expect(teamName).toBe('架空の練習チーム');
      const roster = await data.readRoster({teamId, onDate, cursor: null});
      if (roster.state !== 'ready') throw Error(roster.message);
      expect(roster.value.nextCursor).toBeNull();
      expect(roster.value.rows.map(p => p.name)).toEqual(Array.from({length: 10}, (_, i) => '架空参加者' + (i + 1)));
      expect(roster.value.rows.every(p => p.grade === undefined && p.dateOfBirth === undefined)).toBe(true);
      const person = roster.value.rows.find(row => row.participantId === participantId);
      if (!person) throw Error('対象参加者を名簿から取得できません。');
      expect(person.name).toBe('架空参加者1');
      act(() => root.render(<RosterConnectedView roster={{result: roster, options: {gradeEnabled: false}}}/>));
      expect(container.querySelectorAll('li')).toHaveLength(10);
      expect(container.textContent).toContain(person.name);
      expect(container.textContent).not.toMatch(/学年|生年月日|家族/);

      const event = await showSchedule(revision);
      const initial = await checkStored(revision);
      const answered = initial.value.value ? 1 : 0;
      const home: HomeEventRow = {
        id: occurrenceId, teamId, teamName, title: event.title, startAt: event.startsAt,
        dateLabel: formatJst(event.startsAt, 'M/d(E) HH:mm'), location: null, creating: false, responseOpen: true,
        rows: [{id: participantId, name: person.name, ...projectConfirmedAnswer(initial.value)}],
        responseCount: {target: 1, answered, unanswered: 1 - answered},
      };
      const save = vi.fn(data.saveAnswer);
      act(() => root.render(<DashboardEventsClient rows={[home]} nextAnswers={[{key, initial, read: data.readAnswer, save}]}/>));
      expect(container.textContent).toContain(person.name + 'の出欠');
      expect(container.textContent).toContain(event.title);
      expect(container.textContent).toContain(home.dateLabel);
      checkHome(revision);
      if (revision === 2) {
        expect(save).not.toHaveBeenCalled();
        return;
      }
      if (revision === 1) {
        act(() => click('欠席'));
        expect(save).not.toHaveBeenCalled();
        checkHome(1);
        await checkStored(1);
      }
      act(() => click(revision === 0 ? '出席' : '回答を保存'));
      expect(save).toHaveBeenCalledTimes(1);
      expect(save.mock.calls[0]?.[0]).toMatchObject({...key, expectedRevision: revision, value: {status: changes[revision]}});
      checkHome(revision);
      expect(container.textContent).toContain('保存を確認中…');
      await act(async () => {
        // The control starts its save asynchronously. Wait for the actual commit
        // and readback promise before inspecting the newly rendered DOM.
        expect(await save.mock.results[0]?.value).toMatchObject({state: 'confirmed', value: {revision: revision + 1}});
      });
      checkHome(revision + 1);
      expect(container.textContent).toContain('保存済みの回答を確認しました。');
      await checkStored(revision + 1);
      await showSchedule(revision + 1);
    } finally {
      act(() => root.unmount());
    }
  }

  try {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    await visit(0);
    await session.reopen();
    await visit(1);
    await session.reopen();
    await visit(2);
  } finally {
    vi.unstubAllGlobals();
    await session.close();
  }
});
