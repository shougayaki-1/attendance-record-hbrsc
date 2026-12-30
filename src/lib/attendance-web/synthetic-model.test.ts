import { describe, it, expect } from 'vitest';
import type { OccurrenceParticipant, Participant, Response, StaffAssignment } from './contracts';
import { domainFixture } from './synthetic-fixture';
import { createSyntheticAttendanceModel, summarizeResponses } from './synthetic-model';

describe('synthetic Attendance domain contracts (#8)', () => {
  it('represents a ten-person adult roster with names only and no family requirement', async () => {
    const seed = domainFixture();
    const model = createSyntheticAttendanceModel(seed);
    const result = await model.roster({ teamId: 'synthetic-a' });
    expect(result.items).toHaveLength(10);
    expect(result.items.every(item => item.teamId === 'synthetic-a' && Object.keys(item).length === 3)).toBe(true);
    expect(seed.participants?.filter(p => p.teamId === 'synthetic-a').every(p => !p.dateOfBirth && !p.manualGrade)).toBe(true);
    expect(await model.navigation('synthetic-person')).toEqual({
      account: { id: 'synthetic-person', displayName: '見本 はる' },
      teams: [{ id: 'synthetic-a', name: '青チーム（合成）' }], selectedTeamId: 'synthetic-a',
    });
  });

  it('has a team-local staff setting and separate participant/relationship classifications', async () => {
    const model = createSyntheticAttendanceModel(domainFixture());
    const first = await model.staffSettings('synthetic-a');
    const second = await model.staffSettings('synthetic-b');
    expect(first?.entries.find(row => row.accountId === 'synthetic-staff')?.role).toBe('coach');
    expect(second?.entries.find(row => row.accountId === 'synthetic-staff')?.role).toBe('manager');
    expect((await model.navigation('synthetic-staff')).selectedTeamId).toBeNull();
    expect(first?.entries.find(row => row.accountId === 'synthetic-person')).toBeUndefined();
    expect(first?.groups.map(group => group.id)).toEqual(['synthetic-group-a']);
  });

  it('pages the roster rather than limiting server search to the first page', async () => {
    const seed = domainFixture();
    seed.participants = Array.from({ length: 81 }, (_, i): Participant => ({
      id: String(i).padStart(3, '0'), teamId: 'synthetic-a', name: i === 80 ? '特別参加者' : '参加者' + String(i).padStart(3, '0'),
    }));
    const model = createSyntheticAttendanceModel(seed);
    const first = await model.roster({ teamId: 'synthetic-a' });
    const second = await model.roster({ teamId: 'synthetic-a', cursor: first.nextCursor! });
    expect(first.items).toHaveLength(50);
    expect(second.items).toHaveLength(31);
    expect(second.nextCursor).toBeNull();
    expect((await model.roster({ teamId: 'synthetic-a', query: '特別' })).items.map(row => row.name)).toEqual(['特別参加者']);
    expect(new Set([...first.items, ...second.items].map(row => row.id)).size).toBe(81);
  });

  it('limits schedule to the requested time period and projects current counts, not raw roster rows', async () => {
    const model = createSyntheticAttendanceModel(domainFixture());
    const result = await model.schedule({
      teamId: 'synthetic-a', from: '2027-01-01T00:00:00Z', until: '2027-02-01T00:00:00Z',
    });
    expect(result.items).toEqual([{
      id: 'synthetic-event', teamId: 'synthetic-a', title: '見本 練習', startsAt: '2027-01-10T01:00:00.000Z',
      audience: 'team-all', counts: { target: 10, answered: 1, unanswered: 9, plannedPresent: 1 },
    }]);
    const detail = await model.responseRoster({ teamId: 'synthetic-a', occurrenceId: 'synthetic-event' });
    expect(detail?.occurrence.counts).toEqual(result.items[0]?.counts);
    expect(detail?.rows.items.filter(row => row.response)).toHaveLength(1);
    expect(detail?.rows.items.filter(row => row.response === null)).toHaveLength(9);
  });

  it('counts one latest current response for each target, excluding historical removed membership and prior eligibility', () => {
    const target = (participantId: string, state: OccurrenceParticipant['state'], since = '2027-01-01T00:00:00Z'): OccurrenceParticipant => ({
      teamId: 'A', occurrenceId: 'E', participantId, state, since, groupIds: [],
    });
    const response = (participantId: string, revision: number, status: Response['status'], updatedAt = '2027-01-02T00:00:00Z'): Response => ({
      teamId: 'A', occurrenceId: 'E', participantId, revision, status, updatedAt,
    });
    expect(summarizeResponses([
      target('1', 'active'),
      target('2', 'excluded'),
      target('3', 'active', '2027-01-03T00:00:00Z'),
      target('4', 'active'),
    ], [
      response('1', 1, 'present'), response('1', 2, 'absent'),
      response('2', 1, 'present'), response('3', 1, 'present'), response('4', 1, 'late'),
    ])).toEqual({ target: 3, answered: 2, unanswered: 1, plannedPresent: 1 });
  });

  it('returns purpose-specific immutable snapshot and no implicit changes from editing the supplied fixture', async () => {
    const seed = domainFixture();
    const model = createSyntheticAttendanceModel(seed);
    const retrieved = await model.staffSettings('synthetic-a');
    retrieved?.entries.splice(0);
    seed.staff?.splice(0);
    expect((await model.staffSettings('synthetic-a'))?.entries).toHaveLength(2);
  });

  it('stores a revised staff duty description without creating participants or shared relationships', async () => {
    const model = createSyntheticAttendanceModel(domainFixture());
    const change = {
      teamId: 'synthetic-a', accountId: 'synthetic-extra', role: 'coach' as const,
      assignments: [{ duty: 'attendance-review', scope: { kind: 'groups', groupIds: ['synthetic-group-a'] } }] satisfies StaffAssignment[],
      expectedRevision: 0,
    };
    const result = await model.saveStaff(change);
    expect(result.state).toBe('confirmed');
    if (result.state !== 'confirmed') throw Error('合成担当の保存失敗');
    expect(result.value.entries).toHaveLength(3);
    expect(result.value.revision).toBe(1);
    expect((await model.roster({ teamId: 'synthetic-a' })).items).toHaveLength(10);
    expect((await model.staffSettings('synthetic-b'))?.revision).toBe(0);
    expect((await model.saveStaff({ ...change, expectedRevision: 1 })).state).toBe('unchanged');
    const removed = await model.removeStaff({ teamId: 'synthetic-a', accountId: 'synthetic-extra', expectedRevision: 1 });
    expect(removed.state).toBe('confirmed');
    expect((await model.staffSettings('synthetic-a'))?.entries).toHaveLength(2);
    expect((await model.staffSettings('synthetic-b'))?.entries).toHaveLength(1);
  });
});

describe('staff assignment and date-effective product behavior', () => {
  it('applies explicit enrollment date range and preserves sorted names across pages', async () => {
    const seed = domainFixture();
    seed.enrollments = [
      { teamId: 'synthetic-a', participantId: 'synthetic-participant-1', from: '2026-12-01', until: '2027-01-01' },
      { teamId: 'synthetic-a', participantId: 'synthetic-participant-2', from: '2027-01-01' },
    ];
    const model = createSyntheticAttendanceModel(seed);
    expect((await model.roster({ teamId: 'synthetic-a', onDate: '2026-12-31' })).items.map(p => p.id)).toEqual(['synthetic-participant-1']);
    expect((await model.roster({ teamId: 'synthetic-a', onDate: '2027-01-01' })).items.map(p => p.id)).toEqual(['synthetic-participant-2']);
  });

  it('keeps separate duty ranges and years without changing the staff member’s other team', async () => {
    const model = createSyntheticAttendanceModel(domainFixture());
    const assignments = [
      { duty: 'delivery', scope: { kind: 'groups', groupIds: ['synthetic-group-b'] }, year: 2026 },
      { duty: 'delivery', scope: { kind: 'grades', grades: [4, 5] }, year: 2027 },
      { duty: 'roster', scope: { kind: 'team' } },
    ] satisfies StaffAssignment[];
    const result = await model.saveStaff({ teamId: 'synthetic-b', accountId: 'synthetic-staff',
      role: 'manager', assignments, expectedRevision: 0 });
    expect(result.state).toBe('confirmed');
    if (result.state !== 'confirmed') throw new Error('保存できませんでした');
    const changed = result.value.entries[0]!;
    expect(changed.assignments).toHaveLength(3);
    expect(changed.assignments).toEqual(expect.arrayContaining(assignments));
    expect((await model.staffSettings('synthetic-a'))?.entries.find(entry => entry.accountId === 'synthetic-staff')?.duties).toEqual(['attendance-review']);
  });
});
