import { describe, expect, it } from 'vitest';
import { detailHref, detailReturn, listStateQuery, readListState, validDateKey } from './navigation';
const params = (value: string) => new URLSearchParams(value);
describe('ordinary attendance navigation', () => {
  it('keeps stable list and detail return presentation state', () => {
    const query = params('date=2027-01-07&view=calendar&team=a&page=2');
    const href = detailHref('event-1','/events','/teams/a/schedule',query);
    expect(detailReturn(params(href.split('?')[1]!),'/events')).toBe('/teams/a/schedule?date=2027-01-07&view=calendar&team=a&page=2');
    expect(detailReturn(params(''),'/information')).toBe('/information');
  });
  it('normalizes unknown or invalid presentation values', () => {
    expect(validDateKey('2026-02-30')).toBe(false);
    expect(readListState(params('team=old&view=other&date=2026-02-30'),['north'],'2026-12-30')).toEqual({team:'all',view:'list',date:'2026-12-30',filter:'all'});
    const q=listStateQuery(params('page=2'),{team:'north',view:'calendar',date:'2027-01-07',filter:'unread'});
    expect(q.get('page')).toBe('2');
    expect(q.get('filter')).toBe('unread');
  });
});
