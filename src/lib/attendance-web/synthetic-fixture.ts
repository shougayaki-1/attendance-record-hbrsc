import type { SyntheticAttendanceSeed } from './synthetic-model';
import type { Account, Participant, Occurrence, Team } from './contracts';

const defaultTeam = (id: string, name: string): Team => ({
  id, name, gradeEnabled: false, defaultAudience: 'response-targets',
  defaultLateNewTarget: 'first-until-start', shareApprovalRequired: false,
});

/** Fixed fictitious data for local product demonstrations and unit tests. */
export function domainFixture(): SyntheticAttendanceSeed {
  const accounts: Account[] = [
    { id: 'synthetic-owner', displayName: '見本 代表' },
    { id: 'synthetic-person', displayName: '見本 はる' },
    { id: 'synthetic-staff', displayName: '見本 コーチ' },
    { id: 'synthetic-extra', displayName: '見本 共同管理者' },
  ];
  const teams: Team[] = [
    defaultTeam('synthetic-a', '青チーム（合成）'),
    { ...defaultTeam('synthetic-b', '赤チーム（合成）'), gradeEnabled: true, defaultAudience: 'team-all' },
  ];
  const participants: Participant[] = Array.from({ length: 10 }, (_, index) => ({
    id: 'synthetic-participant-' + (index + 1), teamId: 'synthetic-a', name: '見本 参加者 ' + (index + 1),
  }));
  participants.push({ id: 'synthetic-other', teamId: 'synthetic-b', name: '見本 赤チーム参加者', manualGrade: { baseYear: 2026, grade: 4 } });
  const occurrence: Occurrence = {
    id: 'synthetic-event', teamId: 'synthetic-a', title: '見本 練習',
    startsAt: '2027-01-10T01:00:00.000Z', status: 'published', audience: 'team-all',
    targetPlan: { mode: 'all' }, targetMode: 'dynamic',
    lateNewTarget: 'first-until-start', revision: 1,
  };
  return {
    accounts, teams, participants,
    staff: [
      { teamId: 'synthetic-a', accountId: 'synthetic-owner', role: 'owner', duties: [] },
      { teamId: 'synthetic-a', accountId: 'synthetic-staff', role: 'coach', duties: ['attendance-review'] },
      { teamId: 'synthetic-b', accountId: 'synthetic-staff', role: 'manager', duties: ['roster'] },
    ],
    groups: [
      { id: 'synthetic-group-a', teamId: 'synthetic-a', name: '練習A' },
      { id: 'synthetic-group-b', teamId: 'synthetic-b', name: '練習A' },
    ],
    enrollments: participants.map(participant => ({ teamId: participant.teamId, participantId: participant.id, from: '2026-01-01' })),
    links: [
      { teamId: 'synthetic-a', participantId: 'synthetic-participant-1', accountId: 'synthetic-person', relationship: 'self', status: 'active' },
      { teamId: 'synthetic-b', participantId: 'synthetic-other', accountId: 'synthetic-staff', relationship: 'shared', status: 'active' },
    ],
    occurrences: [occurrence],
    occurrenceParticipants: participants.filter(participant => participant.teamId === occurrence.teamId).map(participant => ({
      teamId: participant.teamId, occurrenceId: occurrence.id, participantId: participant.id,
      since: '2026-12-01T00:00:00.000Z', state: 'active', groupIds: [],
    })),
    responses: [{
      teamId: occurrence.teamId, occurrenceId: occurrence.id, participantId: 'synthetic-participant-1',
      status: 'present', revision: 1, updatedAt: '2026-12-02T00:00:00.000Z',
    }],
  };
}
