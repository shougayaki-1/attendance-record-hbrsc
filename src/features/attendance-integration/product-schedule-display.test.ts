import { describe, expect, it } from 'vitest';
import { projectCalendarMarkers, projectScheduleRows } from './product-schedule-display';

const ordinaryRows = [{ id: 'event-1', team_id: 'team-a', title: '練習',
  start_at: '2027-01-09T09:00:00+09:00', end_at: '2027-01-09T11:00:00+09:00',
  location: 'グラウンド', teams: { name: 'Aチーム', logo_url: null },
  myAttendance: { required: 2, completed: 1 },
  attendances: [{ member_id: 'synthetic-1', status: 'present', note: 'fixture' }],
  attachments: [{ name: 'fixture.pdf' }], description: '詳細説明',
  target_group_ids: ['group-a'], scheduled_at: null,
}];

describe('existing product schedule presentation contract', () => {
  it('projects only the ordinary list fields without changing the supplied counts or rows', () => {
    const [row] = projectScheduleRows(ordinaryRows);
    expect(row).toEqual({ id: 'event-1', team_id: 'team-a', title: '練習',
      start_at: '2027-01-09T09:00:00+09:00', end_at: '2027-01-09T11:00:00+09:00',
      location: 'グラウンド', teams: { name: 'Aチーム', logo_url: null },
      myAttendance: { required: 2, completed: 1 } });
    expect(ordinaryRows[0]?.attendances).toHaveLength(1);
    expect(row?.myAttendance).not.toBe(ordinaryRows[0]?.myAttendance);
  });
  it('preserves input order and absent team or personal answer summary', () => {
    const second = { ...ordinaryRows[0]!, myAttendance: undefined };
    const rows = projectScheduleRows([ordinaryRows[0]!, { ...second, id: 'event-2', teams: null, location: null, end_at: null }]);
    expect(rows.map(row => row.id)).toEqual(['event-1', 'event-2']);
    expect(rows[1]).not.toHaveProperty('myAttendance');
    expect(rows[1]).toMatchObject({ teams: null, location: null, end_at: null });
    expect(projectScheduleRows([])).toEqual([]);
  });
  it('transfers calendar dates only, without inferring event eligibility or answers', () => {
    expect(projectCalendarMarkers(ordinaryRows)).toEqual([{ id: 'event-1', team_id: 'team-a', start_at: '2027-01-09T09:00:00+09:00' }]);
    expect(projectCalendarMarkers([])).toEqual([]);
  });
  it('reduces transfer data for an ordinary schedule list with many answer records', () => {
    const list = Array.from({ length: 10 }, (_, index) => ({ ...ordinaryRows[0]!, id: `event-${index}`,
      attendances: Array.from({ length: 300 }, (_, j) => ({ member_id: `fixture-${j}`, status: 'present', note: 'fixture' })) }));
    expect(JSON.stringify(projectScheduleRows(list)).length).toBeLessThan(JSON.stringify(list).length / 10);
  });
});
