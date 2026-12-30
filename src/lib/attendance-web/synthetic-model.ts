import type {
  Account, AttendanceMutationModel, AttendanceReadModel, Enrollment, Group, GroupMembership,
  Occurrence, OccurrenceParticipant, OccurrenceSummary, Participant, ParticipantLink,
  ParticipantSummary, Response, ResponseCounts, StaffAssignment, StaffDirectoryEntry,
  StaffSettingsChange, StaffSettingsRemoval, StaffSettingsSnapshot, Team, TeamId, TeamStaff,
  MutationResult, Page, RosterQuery, ScheduleQuery,
} from './contracts';

/**
 * An isolated in-memory adapter for synthetic product scenarios only.
 * No network, credentials, impersonation, external persistence or real service connection.
 * This module expresses data relationships and revision semantics, not authentication
 * or authorization. Production access checks and the transactional event/response
 * service are deliberately outside this adapter.
 */
export interface SyntheticAttendanceSeed {
  accounts: Account[];
  teams: Team[];
  staff?: TeamStaff[];
  participants?: Participant[];
  enrollments?: Enrollment[];
  links?: ParticipantLink[];
  groups?: Group[];
  groupMemberships?: GroupMembership[];
  occurrences?: Occurrence[];
  occurrenceParticipants?: OccurrenceParticipant[];
  responses?: Response[];
}
type FixtureModel = AttendanceReadModel & Pick<AttendanceMutationModel, 'saveStaff' | 'removeStaff'>;

const copy = <T>(value: T): T => structuredClone(value);
const compareText = (a: string, b: string) => a.localeCompare(b, 'ja');
const compareIds = (a: { id: string }, b: { id: string }) => compareText(a.id, b.id);
const page = <T extends { id: string }>(items: T[], cursor?: string, limit = 50): Page<T> => {
  const position = cursor === undefined ? -1 : items.findIndex(item => item.id === cursor);
  if (cursor !== undefined && position < 0) return { items: [], nextCursor: null };
  const start = position + 1;
  const length = Number.isFinite(limit) ? Math.min(100, Math.max(1, Math.floor(limit))) : 50;
  const slice = items.slice(start, start + length);
  return { items: slice, nextCursor: start + slice.length < items.length ? slice.at(-1)?.id ?? null : null };
};

const sameResponse = (response: Response, target: OccurrenceParticipant) =>
  response.teamId === target.teamId && response.occurrenceId === target.occurrenceId &&
  response.participantId === target.participantId && Date.parse(response.updatedAt) >= Date.parse(target.since);

export function summarizeResponses(targets: OccurrenceParticipant[], responses: Response[]): ResponseCounts {
  const targetMap = new Map(targets.filter(row => row.state === 'active').map(row => [row.participantId, row]));
  const current = new Map<string, Response>();
  for (const row of responses) {
    const target = targetMap.get(row.participantId);
    if (!target || !sameResponse(row, target)) continue;
    const previous = current.get(row.participantId);
    if (!previous || previous.revision < row.revision) current.set(row.participantId, row);
  }
  const plannedPresent = [...current.values()].filter(row =>
    row.status === 'present' || row.status === 'late' || row.status === 'early-leave'
  ).length;
  return { target: targetMap.size, answered: current.size, unanswered: targetMap.size - current.size, plannedPresent };
}

const normalize = (value: string) => value.normalize('NFKC').trim().toLowerCase();
const sortedUnique = <T extends number | string>(values: T[]) => [...new Set(values)].sort();
const normalizedAssignments = (assignments: StaffAssignment[]): StaffAssignment[] => assignments.map(assignment => ({
  ...assignment,
  scope: assignment.scope.kind === 'grades'
    ? { kind: 'grades' as const, grades: sortedUnique(assignment.scope.grades) }
    : assignment.scope.kind === 'groups'
      ? { kind: 'groups' as const, groupIds: sortedUnique(assignment.scope.groupIds) }
      : { kind: 'team' as const },
})).sort((a, b) => compareText(JSON.stringify(a), JSON.stringify(b)));

export function createSyntheticAttendanceModel(seed: SyntheticAttendanceSeed): FixtureModel {
  const {
    accounts, teams, staff = [], participants = [], enrollments = [], links = [],
    groups = [], occurrences = [], occurrenceParticipants = [], responses = [],
  } = copy(seed);
  const revisions = new Map(teams.map(team => [team.id, 0]));
  const teamById = new Map(teams.map(team => [team.id, team]));
  const accountById = new Map(accounts.map(account => [account.id, account]));
  const participantById = new Map(participants.map(participant => [participant.id, participant]));
  const staffRevision = (id: TeamId) => revisions.get(id) ?? 0;
  const targetsFor = (occurrence: Occurrence) => occurrenceParticipants.filter(row =>
    row.teamId === occurrence.teamId && row.occurrenceId === occurrence.id
  );
  const responsesFor = (occurrence: Occurrence) => responses.filter(row =>
    row.teamId === occurrence.teamId && row.occurrenceId === occurrence.id
  );
  const occurrenceSummary = (occurrence: Occurrence): OccurrenceSummary => ({
    id: occurrence.id, teamId: occurrence.teamId, title: occurrence.title, startsAt: occurrence.startsAt,
    audience: occurrence.audience, counts: summarizeResponses(targetsFor(occurrence), responsesFor(occurrence)),
  });
  const participantSummary = (participant: Participant, grade?: number): ParticipantSummary => ({
    id: participant.id, teamId: participant.teamId, name: participant.name,
    ...(grade === undefined ? {} : { grade }),
  });
  const staffSettings = (teamId: TeamId): StaffSettingsSnapshot | null => {
    if (!teamById.has(teamId)) return null;
    const entries: StaffDirectoryEntry[] = staff.filter(row => row.teamId === teamId).map(row => ({
      ...row, displayName: accountById.get(row.accountId)?.displayName ?? '登録済み利用者',
    })).sort((a, b) => Number(b.role === 'owner') - Number(a.role === 'owner')
      || compareText(a.displayName, b.displayName) || compareText(a.accountId, b.accountId));
    const currentIds = new Set(entries.map(row => row.accountId));
    // For synthetic scenarios the explicitly supplied account pool is the candidate pool.
    // A production service will supply its own validated invitation/selection result.
    const candidates = accounts.filter(account => !currentIds.has(account.id)).sort((a, b) =>
      compareText(a.displayName, b.displayName) || compareIds(a, b));
    return copy({ teamId, revision: staffRevision(teamId), entries, candidates, gradeEnabled: teamById.get(teamId)?.gradeEnabled, groups: groups.filter(group => group.teamId === teamId) });
  };

  const changeStaff = (change: StaffSettingsChange): MutationResult<StaffSettingsSnapshot> => {
    const current = staffSettings(change.teamId);
    if (!current) return { state: 'rejected', message: '対象のチームがありません。' };
    if (current.revision !== change.expectedRevision) return { state: 'conflict', current };
    if (!accountById.has(change.accountId)) return { state: 'rejected', message: '担当者を選んでください。' };
    const row = current.entries.find(entry => entry.accountId === change.accountId);
    // Ownership transfer is a separate product operation and cannot be represented by this form.
    if (row?.role === 'owner') return { state: 'rejected', message: 'チーム責任者の引継ぎは別の操作です。' };
    const uniqueScopeKeys = new Set(change.assignments.map(assignment =>
      [assignment.duty, assignment.scope.kind, assignment.year ?? ''].join(':')));
    if (uniqueScopeKeys.size !== change.assignments.length) {
      return { state: 'rejected', message: '同じ担当・年度・範囲の種類を重複指定できません。' };
    }
    const teamGroups = new Set(current.groups.map(group => group.id));
    for (const assignment of change.assignments) {
      if (assignment.scope.kind === 'groups' && (!assignment.scope.groupIds.length || assignment.scope.groupIds.some(id => !teamGroups.has(id)))) {
        return { state: 'rejected', message: 'このチームのグループを指定してください。' };
      }
      if (assignment.scope.kind === 'grades' && (!teamById.get(change.teamId)?.gradeEnabled ||
        !assignment.scope.grades.length || assignment.scope.grades.some(grade => !Number.isInteger(grade) || grade < 1))) {
        return { state: 'rejected', message: '学年を指定してください。' };
      }
      if (assignment.year !== undefined && (!Number.isInteger(assignment.year) || assignment.year < 1)) {
        return { state: 'rejected', message: '適用年度を指定してください。' };
      }
    }
    const assignments = normalizedAssignments(change.assignments);
    const duties = sortedUnique(assignments.map(assignment => assignment.duty));
    const updated: TeamStaff = {
      teamId: change.teamId, accountId: change.accountId, role: change.role, duties, assignments,
    };
    const oldIndex = staff.findIndex(entry => entry.teamId === change.teamId && entry.accountId === change.accountId);
    const old = staff[oldIndex];
    if (old && old.role === updated.role &&
      JSON.stringify(sortedUnique(old.duties)) === JSON.stringify(duties) &&
      JSON.stringify(normalizedAssignments(old.assignments ?? old.duties.map(duty => ({ duty, scope: { kind: 'team' } })))) === JSON.stringify(assignments)) {
      return { state: 'unchanged', value: current };
    }
    if (oldIndex === -1) staff.push(updated);
    else staff[oldIndex] = updated;
    revisions.set(change.teamId, current.revision + 1);
    return { state: 'confirmed', value: staffSettings(change.teamId)! };
  };

  const removeStaff = (change: StaffSettingsRemoval): MutationResult<StaffSettingsSnapshot> => {
    const current = staffSettings(change.teamId);
    if (!current) return { state: 'rejected', message: '対象のチームがありません。' };
    if (current.revision !== change.expectedRevision) return { state: 'conflict', current };
    const index = staff.findIndex(row => row.teamId === change.teamId && row.accountId === change.accountId);
    if (index < 0) return { state: 'unchanged', value: current };
    if (staff[index]?.role === 'owner') return { state: 'rejected', message: 'チーム責任者の引継ぎは別の操作です。' };
    staff.splice(index, 1);
    revisions.set(change.teamId, current.revision + 1);
    return { state: 'confirmed', value: staffSettings(change.teamId)! };
  };

  return {
    async navigation(accountId) {
      const account = accountById.get(accountId);
      if (!account) throw new Error('合成利用者が登録されていません');
      // Product fixture groupings only; not used to make a production access decision.
      const relatedTeams = new Set([
        ...staff.filter(row => row.accountId === accountId).map(row => row.teamId),
        ...links.filter(row => row.accountId === accountId && row.status === 'active').map(row => row.teamId),
      ]);
      const summaries = teams.filter(team => relatedTeams.has(team.id)).map(({ id, name }) => ({ id, name }))
        .sort((a, b) => compareText(a.name, b.name) || compareIds(a, b));
      return copy({ account, teams: summaries, selectedTeamId: summaries.length === 1 ? summaries[0]!.id : null });
    },
    async roster(query: RosterQuery) {
      const term = normalize(query.query ?? '');
      const inEnrollment = (participant: Participant) => !query.onDate || enrollments.some(enrollment =>
        enrollment.teamId === participant.teamId && enrollment.participantId === participant.id &&
        enrollment.from <= query.onDate! && (!enrollment.until || query.onDate! < enrollment.until));
      const all = participants.filter(participant => participant.teamId === query.teamId &&
        normalize(participant.name).includes(term) && inEnrollment(participant))
        .map(participant => participantSummary(participant))
        .sort((a, b) => compareText(a.name, b.name) || compareIds(a, b));
      return copy(page(all, query.cursor, query.limit));
    },
    async schedule(query: ScheduleQuery) {
      const from = Date.parse(query.from);
      const until = Date.parse(query.until);
      const all = occurrences.filter(occurrence => occurrence.teamId === query.teamId &&
        Date.parse(occurrence.startsAt) >= from && Date.parse(occurrence.startsAt) < until)
        .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt) || compareIds(a, b))
        .map(occurrenceSummary);
      return copy(page(all, query.cursor, query.limit));
    },
    async responseRoster({ teamId, occurrenceId }, cursor) {
      const occurrence = occurrences.find(row => row.teamId === teamId && row.id === occurrenceId);
      if (!occurrence) return null;
      const answers = responsesFor(occurrence);
      const all = targetsFor(occurrence).filter(row => row.state === 'active').flatMap(target => {
        const participant = participantById.get(target.participantId);
        if (!participant || participant.teamId !== teamId) return [];
        const response = answers.filter(answer => sameResponse(answer, target))
          .reduce<Response | null>((current, answer) =>
            !current || answer.revision > current.revision ? answer : current, null);
        return [{ id: participant.id, participant: participantSummary(participant, target.grade), response }];
      }).sort((a, b) => compareText(a.participant.name, b.participant.name) || compareIds(a, b));
      const result = page(all, cursor);
      return copy({
        occurrence: occurrenceSummary(occurrence),
        rows: { ...result, items: result.items.map(({ participant, response }) => ({ participant, response })) },
      });
    },
    async staffSettings(teamId) { return staffSettings(teamId); },
    async saveStaff(change) { return changeStaff(change); },
    async removeStaff(change) { return removeStaff(change); },
  };
}
