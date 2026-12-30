import type { Account, Occurrence, OccurrenceParticipant, Participant, ParticipantLink, Response, Team } from '../../../lib/attendance-web/contracts';

/** Fictional, deterministic screen fixtures only. No live IDs, credentials, or email. */
export const demoAccounts: Account[] = [
  { id: 'parent-a', displayName: '保護者A' },
  { id: 'parent-b', displayName: '保護者B' },
  { id: 'parent-c', displayName: '保護者C' },
  { id: 'adult', displayName: '成人選手' },
];
export const demoTeams: Team[] = [
  { id: 'north', name: '北クラブ', gradeEnabled: true, defaultAudience: 'response-targets', defaultLateNewTarget: 'first-until-start', shareApprovalRequired: false },
  { id: 'south', name: '南クラブ', gradeEnabled: false, defaultAudience: 'response-targets', defaultLateNewTarget: 'strict', shareApprovalRequired: true },
];
export const demoParticipants: Participant[] = [
  { id: 'haru', teamId: 'north', name: '春' },
  { id: 'fuyu', teamId: 'south', name: '冬' },
  { id: 'natsu', teamId: 'north', name: '夏' },
  { id: 'adult-member', teamId: 'north', name: '成人選手' },
];
export const demoLinks: ParticipantLink[] = [
  { teamId: 'north', participantId: 'haru', accountId: 'parent-a', relationship: 'shared', status: 'active' },
  { teamId: 'south', participantId: 'fuyu', accountId: 'parent-a', relationship: 'shared', status: 'active' },
  { teamId: 'north', participantId: 'haru', accountId: 'parent-b', relationship: 'shared', status: 'active' },
  { teamId: 'north', participantId: 'adult-member', accountId: 'adult', relationship: 'self', status: 'active' },
];
export const demoOccurrences: Occurrence[] = [
  { id: 'practice', teamId: 'north', title: '合同練習', startsAt: '2027-01-10T10:00:00+09:00', deadlineAt: '2027-01-09T18:00:00+09:00', status: 'published', audience: 'response-targets', targetPlan: { mode: 'fixed', participantIds: ['haru', 'natsu'] }, targetMode: 'fixed', revision: 1, lateNewTarget: 'first-until-start' },
  { id: 'tournament', teamId: 'north', title: '大会（チーム全員に公開）', startsAt: '2027-01-11T09:30:00+09:00', status: 'published', audience: 'team-all', targetPlan: { mode: 'fixed', participantIds: ['natsu'] }, targetMode: 'fixed', revision: 1, lateNewTarget: 'strict' },
  { id: 'south-practice', teamId: 'south', title: '通常練習', startsAt: '2027-01-12T10:00:00+09:00', status: 'published', audience: 'response-targets', targetPlan: { mode: 'all' }, targetMode: 'dynamic', revision: 1, lateNewTarget: 'first-until-start' },
];
export const demoTargets: OccurrenceParticipant[] = [
  { occurrenceId: 'practice', participantId: 'haru', teamId: 'north', since: '2027-01-01T00:00:00+09:00', state: 'active', groupIds: [] },
  { occurrenceId: 'practice', participantId: 'natsu', teamId: 'north', since: '2027-01-01T00:00:00+09:00', state: 'active', groupIds: [] },
  { occurrenceId: 'tournament', participantId: 'natsu', teamId: 'north', since: '2027-01-01T00:00:00+09:00', state: 'active', groupIds: [] },
  { occurrenceId: 'south-practice', participantId: 'fuyu', teamId: 'south', since: '2027-01-01T00:00:00+09:00', state: 'active', groupIds: [] },
];
export const demoResponses: Response[] = [
  { occurrenceId: 'practice', participantId: 'natsu', teamId: 'north', status: 'present', sharedNote: '集合時間に到着予定', revision: 1, updatedAt: '2027-01-02T10:00:00+09:00' },
];
export const sampleMail = ['sample-one@example.invalid', 'sample-two@example.invalid'] as const;
