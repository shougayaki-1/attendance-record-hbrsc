import { describe, expect, it } from 'vitest';
import { defaultWorkspaceRoute, monthDates, moveMonth, moveTo, parseWorkspaceRoute, workspaceHash } from './routes';
describe('unified synthetic navigation state',()=>{
  it('retains date, list choice and filter through page transitions',()=>{
    const initial = {...defaultWorkspaceRoute,date:'2027-02-16',scheduleView:'calendar' as const,noticeFilter:'important' as const};
    const detail=moveTo(initial,'schedule',{detailId:'practice'});
    expect(parseWorkspaceRoute(workspaceHash(detail))).toEqual(detail);
    const next=moveTo(detail,'family');
    expect(next.detailId).toBeNull();
    expect(moveTo(next,'schedule')).toEqual(moveTo(initial,'schedule'));
  });
  it('ignores invalid local route values and unrelated details',()=>{
    expect(parseWorkspaceRoute('#page=outside&date=2027-02-30&detail=x&view=bad')).toEqual(defaultWorkspaceRoute);
    expect(parseWorkspaceRoute('#page=family&detail=unrelated').detailId).toBeNull();
  });
  it('handles real month lengths including the year rollover',()=>{
    expect(monthDates('2028-02-12')).toHaveLength(29);
    expect(moveMonth('2027-12-31',1)).toBe('2028-01-01');
    expect(moveMonth('2027-01-31',-1)).toBe('2026-12-01');
  });
});
