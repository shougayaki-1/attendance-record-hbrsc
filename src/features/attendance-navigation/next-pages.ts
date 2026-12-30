import { useMemo, useRef, useState } from 'react';
import { schedulePeriod } from '@/lib/attendance-next/ordinary-datetime';
import type { ReadResult, RosterRead, ScheduleRead, ScheduleReadRequest } from '@/lib/attendance-next/data-port';

type Page = RosterRead | ScheduleRead;
type Period = Pick<ScheduleReadRequest, 'from' | 'until'>;
/** Bound to the original query by the caller. Echo the cursor used for this response. */
export type NextPageLoader<T extends Page> = (cursor: string) => Promise<{cursor: string; result: ReadResult<T>}>;

function rowIds(page: Page) {
  return 'onDate' in page
    ? page.rows.map(row => row.participantId)
    : page.rows.map(row => row.occurrenceId);
}

// The ordinary read adapter uses the last displayed ID as the continuation cursor.
function validCursor(page: Page, ids: string[]) {
  return page.nextCursor === null || (!!page.nextCursor && page.nextCursor === ids[ids.length - 1]);
}

/** Never treat a failed or inconsistent continuation as the end of the list. */
export async function requestNextPage<T extends Page>(
  current: T, cursor: string, load: NextPageLoader<T>, period?: Period,
): Promise<T | null> {
  const previous = rowIds(current);
  if (!cursor || cursor !== current.nextCursor || !validCursor(current, previous)) return null;
  try {
    const response = await load(cursor);
    if (response.cursor !== cursor || response.result.state !== 'ready') return null;
    const next = response.result.value;
    if (next.teamId !== current.teamId || !next.rows.length) return null;
    if ('onDate' in current) {
      if (!('onDate' in next) || next.onDate !== current.onDate) return null;
    } else {
      if ('onDate' in next || !period) return null;
      const range = schedulePeriod(period);
      if (!range) return null;
      const from = Date.parse(range.from), until = Date.parse(range.until);
      if (![...current.rows, ...next.rows].every(row => {
        const start = Date.parse(row.startsAt);
        return start >= from && start < until;
      })) return null;
    }
    const added = rowIds(next);
    const ids = [...previous, ...added];
    if (!validCursor(next, added) || ids.some(id => !id) || new Set(ids).size !== ids.length) return null;
    return {...current, rows: [...current.rows, ...next.rows], nextCursor: next.nextCursor};
  } catch {
    return null;
  }
}

/** A new initial result or query immediately supersedes all pending and appended pages. */
export function useNextPages<T extends Page>(
  first: ReadResult<T> | undefined, load?: NextPageLoader<T>, filterTeam?: string, period?: Period,
) {
  const source = useMemo(() => ({first, load, filterTeam, from: period?.from, until: period?.until}),
    [first, load, filterTeam, period?.from, period?.until]);
  const [pages, setPages] = useState<{
    source: typeof source; result: ReadResult<T>; phase: 'loading' | 'failed' | 'ready';
  }>();
  const active = pages?.source === source ? pages : undefined;
  const result = active?.result ?? first;
  const flight = useRef<typeof source | null>(null);
  async function loadMore(cursor: string) {
    if (!load || result?.state !== 'ready' || result.value.nextCursor !== cursor || flight.current === source) return;
    flight.current = source;
    setPages({source, result, phase: 'loading'});
    const value = await requestNextPage(result.value, cursor, load, period);
    if (flight.current !== source) return;
    flight.current = null;
    setPages(current => current?.source !== source ? current : value
      ? {source, result: {state: 'ready', value}, phase: 'ready'}
      : {...current, phase: 'failed'});
  }
  return {result, onLoadMore: load ? loadMore : undefined, loading: active?.phase === 'loading', failed: active?.phase === 'failed'};
}
