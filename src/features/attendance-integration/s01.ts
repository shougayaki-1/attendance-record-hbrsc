import type { Account, ParticipantLink, ResponseCounts } from '@/lib/attendance-web/contracts';
import { createSyntheticAttendanceModel } from '@/lib/attendance-web/synthetic-model';
import { makeSampleLinks } from '@/features/attendance-preview/family/s01-links';
import { counts, type EventRecord } from '@/features/attendance-preview/events/model';
import type { RosterState } from '@/features/attendance-roster/model';

export const S01_ACCOUNTS: Account[] = [
  { id: 's01-self', displayName: '本人（架空）' },
  { id: 's01-parent', displayName: '保護者（架空）' },
  { id: 's01-co-parent', displayName: '共同管理者（架空）' },
];

/** A bridge between existing synthetic feature records, not a live data or identity adapter. */
export function initialS01Links(roster: RosterState): ParticipantLink[] {
  return makeSampleLinks(roster.participants);
}
export async function readS01(roster: RosterState, links: ParticipantLink[], record?: EventRecord) {
  const read = createSyntheticAttendanceModel({
    accounts: S01_ACCOUNTS, teams: [roster.team],
    participants: roster.participants, enrollments: roster.enrollments, groups: roster.groups,
    groupMemberships: roster.memberships, links,
    occurrences: record ? [record.occurrence] : [],
    occurrenceParticipants: record?.slots,
    // The event feature is authoritative for current valid answers. Re-answer-pending is deliberately
    // not projected as an answered current response, while event answer history remains intact.
    responses: record?.currentAnswers.filter(answer => !record.requiresAnswerAgain.includes(answer.participantId)),
  });
  const navigation = await read.navigation('s01-self');
  const members = await read.roster({ teamId: roster.team.id, onDate: '2026-12-30' });
  const schedule = record ? await read.schedule({ teamId: roster.team.id, from: '2026-12-30T00:00:00Z', until: '2028-01-01T00:00:00Z' }) : null;
  const detail = record ? await read.responseRoster({ teamId: roster.team.id, occurrenceId: record.occurrence.id }) : null;
  return { navigation, members, schedule, detail };
}
export function sameCounts(a: ResponseCounts, b: ResponseCounts): boolean {
  return a.target === b.target && a.answered === b.answered && a.unanswered === b.unanswered && a.plannedPresent === b.plannedPresent;
}
export function S01Counts(record: EventRecord, observed: Awaited<ReturnType<typeof readS01>>) {
  const expected = counts(record);
  const schedule = observed.schedule?.items.find(row => row.id === record.occurrence.id);
  const detail = observed.detail?.occurrence;
  return Boolean(schedule && detail && sameCounts(expected, schedule.counts) && sameCounts(expected, detail.counts));
}
