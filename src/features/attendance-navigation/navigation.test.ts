import { describe, expect, it } from 'vitest';
import { currentDestination, detailHref, detailReturn, listStateQuery, readListState, teamDestination, validDateKey } from './navigation';
const params = (value: string) => new URLSearchParams(value);
describe('ordinary attendance navigation', () => {
  it('distinguishes personal settings, family and common schedule', () => {
    expect(currentDestination('/settings',params('tab=family'))).toBe('family');
    expect(currentDestination('/settings',params(''))).toBe('account');
    expect(currentDestination('/teams/a/schedule',params(''))).toBe('events');
    expect(currentDestination('/teams/a/members',params(''))).toBe('management');
  });
  it('preserves date and view when a permitted same kind page is chosen, drops team-specific filters', () => {
    expect(teamDestination('b','/teams/a/schedule','admin',params('date=2027-01-07&view=calendar&team=a&page=4&group=old'))).toBe('/teams/b/schedule?date=2027-01-07&view=calendar');
    expect(teamDestination('b','/teams/a/members','coach')).toBe('/teams/b/dashboard');
  });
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
