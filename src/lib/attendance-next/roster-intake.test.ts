import { describe, expect, it } from 'vitest';
import { planRosterIntake, rosterOnDate } from './roster-intake';

const team = { teamId: 'B', teamName: ' 架空サークル ' };
const first = { participantId: 'P1', name: ' 架空　参加者 ', from: '2027-01-01' };

describe('initial team and roster business values', () => {
  it('requires only a team name to start, with no automatic registration', () => {
    const plan = planRosterIntake({ ...team, participants: [] });
    expect(plan).toEqual({ state: 'write-required', next: {
      team: { id: 'B', name: '架空サークル', gradeEnabled: false }, participants: [],
    } });
  });

  it('keeps same-name registrations distinct and includes each on its first day', () => {
    const second = { ...first, participantId: 'P2', from: '2027-01-02' };
    const plan = planRosterIntake({ ...team, participants: [first, second] });
    if (plan.state !== 'write-required') throw Error(plan.message);
    second.name = '変更後';
    expect(rosterOnDate(plan.next, '2026-12-31').rows).toHaveLength(0);
    expect(rosterOnDate(plan.next, '2027-01-01').rows).toHaveLength(1);
    expect(rosterOnDate(plan.next, '2027-01-02')).toEqual({
      teamId: 'B', onDate: '2027-01-02', complete: true, nextCursor: null,
      rows: ['P1', 'P2'].map(participantId => ({ participantId, name: '架空 参加者', groupIds: [] })),
    });
    expect(() => rosterOnDate(plan.next, '2027-02-29')).toThrow();
  });

  it('rejects the whole input on a duplicate ID, invalid date, missing name or invalid ID', () => {
    const second = { ...first, participantId: 'P2' };
    for (const row of [first, { ...second, from: '2027-02-29' }, { ...second, name: '　' },
      { ...second, participantId: 'P 2' }]) {
      expect(planRosterIntake({ ...team, participants: [first, row] }).state).toBe('rejected');
    }
    expect(planRosterIntake({ ...team, teamName: '', participants: [first] }).state).toBe('rejected');
  });

  it('S13 advances grades by the occurrence day and preserves unknown grades without inventing birthdays', () => {
    const participants = ['2016-03-31', '2016-04-01', '2016-04-02'].map((dateOfBirth, i) =>
      ({...first, participantId:'P' + i, dateOfBirth}));
    const plan = planRosterIntake({...team, knownGrades:[4,5,6], participants:[
      ...participants, {...first, participantId:'manual', manualGrade:{grade:4,baseYear:2026}},
      {...first, participantId:'unknown'},
    ]});
    if (plan.state !== 'write-required') throw Error(plan.message);
    const march = rosterOnDate(plan.next, '2027-03-31'), april = rosterOnDate(plan.next, '2027-04-01');
    expect(march.rows.map(p => p.grade)).toEqual([5,5,4,4,undefined]);
    expect(april.rows.map(p => p.grade)).toEqual([6,6,5,5,undefined]);
    expect(april.rows[3]).not.toHaveProperty('dateOfBirth');
    expect(plan.next.participants[3]?.manualGrade).toEqual({grade:4,baseYear:2026});
  });
});
