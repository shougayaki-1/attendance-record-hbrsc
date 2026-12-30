// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RosterRead, ScheduleRead } from '@/lib/attendance-next/data-port';
import { RosterConnectedView } from '@/components/attendance-next/roster-connected-view';
import { EventsClient } from '@/app/events/events-client';
import { requestNextPage, type NextPageLoader } from './next-pages';

vi.mock('./use-list-state', () => ({
  useListState: () => ({state: {team: 'all', view: 'list', date: '2027-01-07'}, pathname: '/events', query: new URLSearchParams()}),
}));

const ready = <T>(value: T) => ({state: 'ready' as const, value});
const member = (participantId: string) => ({participantId, name: '架空参加者' + participantId, groupIds: []});
const roster: RosterRead = {teamId: 'T', onDate: '2027-01-07', rows: [member('P1')], nextCursor: 'P1'};
const more: RosterRead = {...roster, rows: [member('P2')], nextCursor: null};
const period = {from: '2027-01-01T00:00:00+09:00', until: '2027-02-01T00:00:00+09:00'};
const occurrence = (occurrenceId: string, startsAt = '2027-01-07T09:00:00+09:00') => ({
  occurrenceId, startsAt, endsAt: null, title: '架空練習' + occurrenceId,
  responseCounts: {target: 10, answered: 1, unanswered: 9, plannedPresent: 1},
});
const schedule: ScheduleRead = {teamId: 'T', rows: [occurrence('E1')], nextCursor: 'E1'};

describe('ordinary page continuations', () => {
  it.each([
    {...more, teamId: 'other'}, {...more, onDate: '2027-01-08'}, {...more, rows: []},
    {...more, rows: [member('P1')]}, {...more, rows: [member('P2'), member('P2')]},
    {...more, nextCursor: 'P1'}, {...more, nextCursor: 'P3'},
  ])('keeps the loaded roster when the next page is inconsistent ($nextCursor)', async page => {
    expect(await requestNextPage(roster, 'P1', async cursor => ({cursor, result: ready(page)}))).toBeNull();
    expect(roster.rows).toEqual([member('P1')]);
  });
  it('checks both the requested cursor and the supplied response cursor', async () => {
    const load = vi.fn<NextPageLoader<RosterRead>>().mockResolvedValue({cursor: 'wrong', result: ready(more)});
    expect(await requestNextPage(roster, 'stale', load)).toBeNull();
    expect(load).not.toHaveBeenCalled();
    expect(await requestNextPage(roster, 'P1', load)).toBeNull();
  });
  it('rejects a schedule outside the original team or half-open period', async () => {
    for (const page of [
      {...schedule, teamId: 'other', rows: [occurrence('E2')]},
      {...schedule, rows: [occurrence('E2', period.until)]},
      {...schedule, rows: [occurrence('E2', '2026-12-31T23:59:59+09:00')]},
    ]) {
      const load: NextPageLoader<ScheduleRead> = async cursor => ({cursor, result: ready({...page, nextCursor: null})});
      expect(await requestNextPage(schedule, 'E1', load, period)).toBeNull();
    }
  });
});

describe('ordinary list controls with in-process supplied values', () => {
  let root: Root, container: HTMLDivElement;
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  });
  const button = (label: string) => [...container.querySelectorAll('button')].find(el => el.textContent === label)!;
  const rosterView = (value: RosterRead, loadMore?: NextPageLoader<RosterRead>) => createElement(RosterConnectedView,
    {roster: {result: ready(value), options: {gradeEnabled: false}, loadMore}});

  it('leaves a partial roster visibly incomplete without a callback', () => {
    act(() => root.render(rosterView(roster)));
    expect(container.textContent).toContain('全件取得済みではありません');
    expect(button('次を表示')).toBeUndefined();
  });
  it.each([{teamId: 'T2'}, {onDate: '2027-01-08'}])('resets group filters when the roster scope changes %j', scope => {
    const options = {gradeEnabled: false, groupLabels: [{id: 'G', name: '架空グループ'}]};
    const view = (value: RosterRead) => createElement(RosterConnectedView, {roster: {result: ready(value), options}});
    act(() => root.render(view(roster)));
    const select = container.querySelector('select')!;
    act(() => {
      select.value = 'G';
      select.dispatchEvent(new Event('change', {bubbles: true}));
    });
    expect(container.querySelector('li')).toBeNull();
    act(() => root.render(view({...roster, ...scope})));
    expect(container.querySelector('select')?.value).toBe('');
    expect(container.textContent).toContain('架空参加者P1');
  });
  it('preserves confirmed rows, then retries the same page only on demand', async () => {
    const load = vi.fn<NextPageLoader<RosterRead>>().mockRejectedValueOnce(new Error('fixture'))
      .mockResolvedValueOnce({cursor: 'P1', result: ready(more)});
    act(() => root.render(rosterView(roster, load)));
    await act(async () => button('次を表示').click());
    expect(container.textContent).toContain('架空参加者P1');
    expect(container.querySelector('[role=alert]')).not.toBeNull();
    await act(async () => button('再試行').click());
    expect(load.mock.calls).toEqual([['P1'], ['P1']]);
    expect(container.querySelectorAll('li')).toHaveLength(2);
    expect(button('次を表示')).toBeUndefined();
  });
  it('coalesces two clicks and drops a slow response after the dated input changes', async () => {
    let finish!: () => void;
    const load = vi.fn<NextPageLoader<RosterRead>>(cursor => new Promise(resolve => {
      finish = () => resolve({cursor, result: ready(more)});
    }));
    act(() => root.render(rosterView(roster, load)));
    const next = button('次を表示');
    act(() => { next.click(); next.click(); });
    expect(load).toHaveBeenCalledTimes(1);
    expect(next.disabled).toBe(true);
    act(() => root.render(rosterView({...roster, onDate: '2027-02-01'}, load)));
    await act(async () => finish());
    expect(container.textContent).toContain('2027-02-01');
    expect(container.textContent).not.toContain('架空参加者P2');
    expect(button('次を表示').disabled).toBe(false);
  });
  it('appends in-period schedules without linking next IDs to the current event detail', async () => {
    const loadMore: NextPageLoader<ScheduleRead> = async cursor => ({
      cursor, result: ready({...schedule, rows: [occurrence('E2', period.from)], nextCursor: null}),
    });
    const teams = [{id: 'T', name: '架空チーム'}];
    const events = [{id: 'legacy', team_id: 'T', title: '現行練習', start_at: period.from, end_at: null, location: null, teams: null}];
    act(() => root.render(createElement(EventsClient, {teams, events, nextSchedule: ready(schedule), nextSchedulePages: {...period, loadMore}})));
    await act(async () => button('次を表示').click());
    expect(container.textContent).toContain('架空練習E1');
    expect(container.textContent).toContain('架空練習E2');
    expect(container.textContent).not.toContain('現行練習');
    expect(container.querySelector('a')).toBeNull();
    act(() => root.render(createElement(EventsClient, {teams, events})));
    expect(container.querySelector('a')?.getAttribute('href')).toMatch(/^\/events\/legacy\?/);
  });
  it('does not show a prior team’s schedule or claim the new team has no events', () => {
    const teams = [{id: 'T2', name: '架空チーム2'}];
    act(() => root.render(createElement(EventsClient, {teams, events: [], nextSchedule: ready(schedule)})));
    expect(container.textContent).toContain('まだ取得できていません');
    expect(container.textContent).not.toContain('架空練習E1');
    expect(button('次を表示')).toBeUndefined();
  });
});
