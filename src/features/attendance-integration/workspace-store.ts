import type { ParticipantLink, TeamStaff } from '@/lib/attendance-web/contracts';
import type { EventRecord, PlanOccurrence } from '@/features/attendance-preview/events/model';
import type { DemoState } from '@/features/attendance-preview/family/model';
import type { RosterState } from '@/features/attendance-roster/model';

/**
 * One local synthetic workspace. No production identities, authorization or API.
 * EventRecord is the only authoritative response and finalized-history record.
 */
export interface WorkspaceState {
  version: 1;
  revision: number;
  roster: RosterState | null;
  links: ParticipantLink[];
  events: EventRecord[];
  drafts: PlanOccurrence[];
  staff: TeamStaff[];
  selectedTeamId: string | null;
  simulationNow: string;
  family: Pick<DemoState, 'invitations' | 'endRequests' | 'notificationPreferences' | 'deliveries' | 'sequence'> & {
    view?: {
      accountId: string;
      page: 'family' | 'events' | 'single' | 'delivery';
      participantId: string | null;
      occurrenceId: string | null;
    };
  };
}

export interface WorkspaceStorage {
  read(): string | null;
  write(json: string): void;
}

export type WorkspaceUpdateResult =
  | { state: 'confirmed' | 'unchanged'; value: WorkspaceState }
  | { state: 'conflict' | 'rejected'; value: WorkspaceState; message: string };

export interface WorkspaceStore {
  getSnapshot(): WorkspaceState;
  subscribe(listener: () => void): () => void;
  update(expectedRevision: number, transform: (current: WorkspaceState) => WorkspaceState): WorkspaceUpdateResult;
  reload(): WorkspaceUpdateResult;
}

export const WORKSPACE_STORAGE_KEY = 'attendance-synthetic-workspace-v1';
export const WORKSPACE_INITIAL_TIME = '2026-12-30T00:00:00Z';

export const newWorkspace = (): WorkspaceState => ({
  version: 1, revision: 0, roster: null, links: [], events: [], drafts: [], staff: [],
  selectedTeamId: null, simulationNow: WORKSPACE_INITIAL_TIME,
  family: { invitations: [], endRequests: [], notificationPreferences: [], deliveries: [], sequence: 1 },
});

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const hasArrayFields = (value: Record<string, unknown>, fields: string[]) =>
  fields.every(field => Array.isArray(value[field]));
function invalid(): never {
  throw new Error('合成ワークスペースを読み込めません。保存済みデータは上書きしません。');
}

/** Decode a local versioned fixture. Unknown/corrupt formats are preserved, not silently reset. */
export function deserializeWorkspace(json: string): WorkspaceState {
  let value: unknown;
  try { value = JSON.parse(json); } catch { invalid(); }
  if (!isObject(value) || value.version !== 1 || !Number.isSafeInteger(value.revision) ||
    Number(value.revision) < 0 || typeof value.simulationNow !== 'string' ||
    !Number.isFinite(Date.parse(value.simulationNow)) || !hasArrayFields(value, ['links', 'events', 'drafts', 'staff'])) invalid();
  const family = value.family;
  if (!isObject(family) || !Number.isSafeInteger(family.sequence) || Number(family.sequence) < 1 ||
    !hasArrayFields(family, ['invitations', 'endRequests', 'notificationPreferences', 'deliveries'])) invalid();
  if (family.view !== undefined) {
    const view = family.view;
    if (!isObject(view) || typeof view.accountId !== 'string' ||
      !['family', 'events', 'single', 'delivery'].includes(String(view.page)) ||
      !(view.participantId === null || typeof view.participantId === 'string') ||
      !(view.occurrenceId === null || typeof view.occurrenceId === 'string')) invalid();
  }
  const roster = value.roster;
  if (roster !== null) {
    if (!isObject(roster) || !isObject(roster.team) || typeof roster.team.id !== 'string' ||
      typeof roster.team.name !== 'string' || !Number.isSafeInteger(roster.revision) || !isObject(roster.applied) ||
      !hasArrayFields(roster, ['participants', 'enrollments', 'groups', 'categories', 'memberships'])) invalid();
    if (value.selectedTeamId !== null && value.selectedTeamId !== roster.team.id) invalid();
  } else if (value.selectedTeamId !== null ||
    (['links', 'events', 'drafts', 'staff'] as const).some(field => (value[field] as unknown[]).length)) invalid();
  const state = value as unknown as WorkspaceState;
  const teamId = state.roster?.team.id;
  if (state.links.some(row => !row || row.teamId !== teamId) ||
    state.staff.some(row => !row || row.teamId !== teamId) ||
    state.drafts.some(row => !row || row.teamId !== teamId) ||
    state.events.some(row => !row || !isObject(row.occurrence) || row.occurrence.teamId !== teamId ||
      !hasArrayFields(row as unknown as Record<string, unknown>, ['slots', 'currentAnswers', 'answerHistory', 'audit', 'requiresAnswerAgain']))) invalid();
  const ids = [...state.events.map(row => row.occurrence.id), ...state.drafts.map(row => row.id)];
  if (ids.some(id => typeof id !== 'string' || !id) || new Set(ids).size !== ids.length) invalid();
  return state;
}

function canonicalize(state: WorkspaceState): WorkspaceState {
  return deserializeWorkspace(JSON.stringify(state));
}
function freeze<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const item of Object.values(value)) freeze(item);
    Object.freeze(value);
  }
  return value;
}
export function loadWorkspace(storage: WorkspaceStorage): WorkspaceState {
  const json = storage.read();
  return json === null ? newWorkspace() : deserializeWorkspace(json);
}

/**
 * Synchronous local-only store with an explicit revision and confirmed read-back. The current
 * published snapshot changes only after confirmation. For an ambiguous write, reload is required.
 * Multi-writer/server transactions are outside this harness; use one writer per fixture.
 */
export function createWorkspaceStore(storage: WorkspaceStorage): WorkspaceStore {
  let snapshot = freeze(loadWorkspace(storage));
  let needsReload = false;
  const listeners = new Set<() => void>();
  const unchanged = (state: 'confirmed' | 'unchanged'): WorkspaceUpdateResult => ({ state, value: snapshot });
  const failed = (state: 'conflict' | 'rejected', message: string): WorkspaceUpdateResult =>
    ({ state, value: snapshot, message });
  const announce = (next: WorkspaceState) => {
    if (JSON.stringify(next) === JSON.stringify(snapshot)) return false;
    snapshot = freeze(next);
    listeners.forEach(listener => listener());
    return true;
  };
  const reload = (): WorkspaceUpdateResult => {
    let next: WorkspaceState;
    try { next = loadWorkspace(storage); }
    catch { needsReload = true; return failed('rejected', '保存済みの状態を読み込めません。'); }
    needsReload = false;
    return unchanged(announce(next) ? 'confirmed' : 'unchanged');
  };
  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    reload,
    update(expectedRevision, transform) {
      if (needsReload) return failed('rejected', '保存結果を再確認してください。読み直しが必要です。');
      if (expectedRevision !== snapshot.revision) return failed('conflict', '状態が更新されています。最新の内容を確認してください。');
      let persisted: WorkspaceState;
      try { persisted = loadWorkspace(storage); }
      catch { needsReload = true; return failed('rejected', '保存済みの状態を読み込めません。'); }
      if (JSON.stringify(persisted) !== JSON.stringify(snapshot)) {
        announce(persisted);
        return failed('conflict', '保存済みの状態が更新されています。最新の内容を確認してください。');
      }
      let next: WorkspaceState;
      try {
        next = canonicalize({ ...transform(structuredClone(snapshot)), version: 1, revision: snapshot.revision });
      } catch (error) {
        return failed('rejected', error instanceof Error ? error.message : '変更内容を確認してください。');
      }
      if (JSON.stringify(next) === JSON.stringify(snapshot)) return unchanged('unchanged');
      next.revision++;
      const expected = JSON.stringify(next);
      try {
        storage.write(expected);
        const actual = storage.read();
        if (actual !== expected) {
          needsReload = true;
          return failed('rejected', '保存結果を確認できません。読み直してから操作してください。');
        }
      } catch {
        // E.g. a local quota or storage failure. Never claim success or invite a blind retry.
        needsReload = true;
        return failed('rejected', '保存結果を確認できません。読み直してから操作してください。');
      }
      announce(next);
      return unchanged('confirmed');
    },
  };
}

/** Dedicated browser fixture key; never used by the existing Next routes. */
export function browserWorkspaceStorage(storage: Pick<Storage, 'getItem' | 'setItem'>): WorkspaceStorage {
  return { read: () => storage.getItem(WORKSPACE_STORAGE_KEY), write: json => storage.setItem(WORKSPACE_STORAGE_KEY, json) };
}
