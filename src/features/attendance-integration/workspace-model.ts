import type { AttendanceReadModel, AttendanceMutationModel, MutationResult, StaffSettingsSnapshot } from '@/lib/attendance-web/contracts';
import { createSyntheticAttendanceModel } from '@/lib/attendance-web/synthetic-model';
import { counts, saveAnswer } from '@/features/attendance-preview/events/model';
import { S01_ACCOUNTS } from './s01';
import type { WorkspaceState, WorkspaceStore } from './workspace-store';

function modelFor(state: WorkspaceState) {
  const roster = state.roster;
  return createSyntheticAttendanceModel({
    accounts: S01_ACCOUNTS, teams: roster ? [roster.team] : [], staff: state.staff,
    participants: roster?.participants, enrollments: roster?.enrollments, groups: roster?.groups,
    groupMemberships: roster?.memberships, links: state.links,
    occurrences: state.events.map(event => event.occurrence),
    occurrenceParticipants: state.events.flatMap(event => event.slots),
    responses: state.events.flatMap(event => event.currentAnswers.filter(answer => !event.requiresAnswerAgain.includes(answer.participantId))),
  });
}
function versionStaff(snapshot: StaffSettingsSnapshot | null, revision: number) {
  return snapshot ? { ...snapshot, revision } : null;
}

/** Shared synthetic read/confirmed update contract; delegates domain behavior to existing pure models. */
export function workspaceAttendanceModel(store: WorkspaceStore): AttendanceReadModel & AttendanceMutationModel {
  async function staffSelection(teamId: string, state: WorkspaceState = store.getSnapshot()) {
    return versionStaff(await modelFor(state).staffSettings(teamId), state.revision);
  }
  async function staffMutation(
    teamId: string,
    revision: number,
    action: (model: ReturnType<typeof modelFor>) => Promise<MutationResult<StaffSettingsSnapshot>>,
  ): Promise<MutationResult<StaffSettingsSnapshot>> {
    const current = store.getSnapshot();
    if (revision !== current.revision) return { state: 'conflict', current: (await staffSelection(teamId, current)) ?? undefined };
    const result = await action(modelFor(current));
    if (result.state === 'rejected' || result.state === 'unknown') return result;
    if (result.state === 'conflict') return { state: 'conflict', current: versionStaff(result.current ?? null, current.revision) ?? undefined };
    const update = store.update(revision, state => result.state === 'unchanged' ? state : ({
      ...state,
      staff: [
        ...state.staff.filter(entry => entry.teamId !== teamId),
        ...result.value.entries.map(({ displayName: _displayName, ...entry }) => entry),
      ],
    }));
    if (update.state === 'rejected') return { state: 'rejected', message: update.message };
    if (update.state === 'conflict') return { state: 'conflict', current: (await staffSelection(teamId, update.value)) ?? undefined };
    const verified = await staffSelection(teamId, update.value);
    return verified ? { state: update.state, value: verified } : { state: 'unknown' };
  }
  return {
    async navigation(accountId) {
      const state = store.getSnapshot();
      const navigation = await modelFor(state).navigation(accountId);
      // Preserve synthetic selection if the linked account's displayed teams include it.
      return { ...navigation, selectedTeamId: navigation.teams.some(team => team.id === state.selectedTeamId)
        ? state.selectedTeamId : navigation.selectedTeamId };
    },
    roster: query => modelFor(store.getSnapshot()).roster(query),
    schedule: query => modelFor(store.getSnapshot()).schedule(query),
    responseRoster: (key, cursor) => modelFor(store.getSnapshot()).responseRoster(key, cursor),
    staffSettings: teamId => staffSelection(teamId),
    saveStaff: change => staffMutation(change.teamId, change.expectedRevision,
      model => model.saveStaff({ ...change, expectedRevision: 0 })),
    removeStaff: change => staffMutation(change.teamId, change.expectedRevision,
      model => model.removeStaff({ ...change, expectedRevision: 0 })),
    async saveResponse(input) {
      const current = store.getSnapshot();
      const record = current.events.find(row => row.occurrence.id === input.key.occurrenceId && row.occurrence.teamId === input.key.teamId);
      if (!record) return { state: 'rejected', message: '合成予定がありません。' };
      const old = record.currentAnswers.find(row => row.participantId === input.key.participantId);
      if (input.expectedRevision !== (old?.revision ?? 0)) {
        return { state: 'conflict', current: old ? { response: old, counts: counts(record) } : undefined };
      }
      const answer = saveAnswer(record, {
        participantId: input.key.participantId, status: input.status, sharedNote: input.sharedNote,
        expectedRevision: input.expectedRevision,
      }, input.now);
      if (!answer.ok) return { state: 'rejected', message: answer.message };
      const updated = store.update(current.revision, next => ({
        ...next,
        events: next.events.map(event => event.occurrence.id === record.occurrence.id && event.occurrence.teamId === record.occurrence.teamId
          ? answer.value : event),
      }));
      if (updated.state === 'rejected') return { state: 'rejected', message: updated.message };
      const observed = updated.value.events.find(event => event.occurrence.id === record.occurrence.id && event.occurrence.teamId === record.occurrence.teamId);
      const response = observed?.currentAnswers.find(row => row.participantId === input.key.participantId);
      if (updated.state === 'conflict') return { state: 'conflict', current: response && observed ? { response, counts: counts(observed) } : undefined };
      return response && observed ? { state: updated.state, value: { response, counts: counts(observed) } } : { state: 'unknown' };
    },
  };
}
