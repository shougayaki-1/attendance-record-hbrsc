import { normalizeRosterText } from '../roster-search';
import type { RosterRead } from './data-port';
import { academicYear, validDate } from './ordinary-datetime';

interface InitialParticipant {
  participantId: string;
  name: string;
  from: string;
  dateOfBirth?: string;
  manualGrade?: { baseYear: number; grade: number };
}
interface InitialRoster {
  team: { id: string; name: string; gradeEnabled: boolean; knownGrades?: readonly number[] };
  participants: readonly InitialParticipant[];
}
export interface DatedRoster extends RosterRead {
  complete: boolean;
  /** Configured choices can exist even when no current participant matches. */
  knownGrades?: readonly number[];
  knownGroupIds?: readonly string[];
}
export type CompleteRoster = DatedRoster & { complete: true; nextCursor: null };

export function validRosterId(id: string) {
  return !!id && id.length <= 150 && !/\s/.test(id) && !Array.from(id).some(c => c.charCodeAt(0) < 32);
}

/** Initial team and name-only registrations in one plan. IDs and effective dates
 * are supplied internally. Duplicate names remain separate participants. */
export function planRosterIntake(input: {
  teamId: string;
  teamName: string;
  knownGrades?: readonly number[];
  participants: readonly InitialParticipant[];
}): { state: 'write-required'; next: InitialRoster } | { state: 'rejected'; message: string } {
  const name = normalizeRosterText(input.teamName);
  if (!validRosterId(input.teamId) || !name || name.length > 100) {
    return { state: 'rejected', message: 'チーム名と識別子を確認してください。' };
  }
  const participants: InitialParticipant[] = [];
  const grades = [...new Set(input.knownGrades)];
  if (grades.some(grade => !Number.isSafeInteger(grade) || grade < 1 || grade > 100)) {
    return {state:'rejected', message:'対象の学年を確認してください。'};
  }
  const ids = new Set<string>();
  for (const row of input.participants) {
    const participantName = normalizeRosterText(row.name);
    if (!validRosterId(row.participantId) || ids.has(row.participantId)) {
      return { state: 'rejected', message: '参加者の識別子に誤りまたは重複があります。' };
    }
    if (!participantName || participantName.length > 100 || !validDate(row.from)) {
      return { state: 'rejected', message: '参加者の氏名と在籍開始日を確認してください。' };
    }
    const { dateOfBirth, manualGrade } = row;
    if (dateOfBirth !== undefined && (!validDate(dateOfBirth) || dateOfBirth > row.from)) {
      return {state:'rejected', message:'生年月日を確認してください。'};
    }
    if (manualGrade && (!grades.includes(manualGrade.grade) || !Number.isSafeInteger(manualGrade.baseYear)
      || manualGrade.baseYear < 1900 || manualGrade.baseYear > 9999)) {
      return {state:'rejected', message:'手動学年と基準年度を確認してください。'};
    }
    ids.add(row.participantId);
    participants.push({ participantId: row.participantId, name: participantName, from: row.from,
      ...(dateOfBirth ? {dateOfBirth} : {}), ...(manualGrade ? {manualGrade:{...manualGrade}} : {}) });
  }
  const team = { id: input.teamId, name, gradeEnabled: !!grades.length, ...(grades.length ? {knownGrades:grades} : {}) };
  return { state: 'write-required', next: { team, participants } };
}

/** Dots roster calculation. April 1 starts the year but is the last birthday
 * of the earlier cohort. Manual grades advance from their supplied base year. */
function gradeOnDate({dateOfBirth, manualGrade}: InitialParticipant, onDate: string) {
  const year = academicYear(onDate);
  if (dateOfBirth) {
    const cohort = Number(dateOfBirth.slice(0, 4)) - (dateOfBirth.slice(5) < '04-02' ? 1 : 0);
    return year - cohort - 6;
  }
  return manualGrade && manualGrade.grade + year - manualGrade.baseYear;
}

/** Only the initial, complete registration plan has all enrollments here.
 * A page of roster search results must never stand in for that plan. */
export function rosterOnDate(roster: InitialRoster, onDate: string): CompleteRoster {
  if (!validDate(onDate)) throw new Error('名簿の基準日を確認してください。');
  return {
    teamId: roster.team.id, onDate, complete: true, nextCursor: null,
    ...(roster.team.knownGrades ? {knownGrades:roster.team.knownGrades} : {}),
    rows: roster.participants.filter(row => row.from <= onDate).map(row => {
      const grade = roster.team.gradeEnabled ? gradeOnDate(row, onDate) : undefined;
      return { participantId: row.participantId, name: row.name, groupIds: [],
        ...(grade !== undefined && grade > 0 ? {grade} : {}) };
    }),
  };
}
