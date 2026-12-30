import { describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createWorkspaceStore, newWorkspace, deserializeWorkspace, browserWorkspaceStorage, type WorkspaceStorage } from './workspace-store';
import { workspaceAttendanceModel } from './workspace-model';
import { fileWorkspaceStorage } from './workspace-file';
import { makeTenPersonRoster, confirmed } from '@/features/attendance-roster/fixtures';
import { counts, makeDraft, publishDraft } from '@/features/attendance-preview/events/model';
import { projectDatedRoster } from '@/features/attendance-preview/events/fixtures';
import { initialS01Links } from './s01';

function memoryStorage() {
  let json: string | null = null;
  let writeCount = 0;
  return {
    read: () => json,
    write(value: string) { json = value; writeCount++; },
    writes: () => writeCount,
  };
}
function fixture(store: ReturnType<typeof createWorkspaceStore>) {
  const roster = makeTenPersonRoster();
  const time = store.getSnapshot().simulationNow;
  const seed = publishDraft({ ...makeDraft(roster.team, 'synthetic-event', '2027-01-07T00:00:00Z'),
    title: '架空合同練習', targetPlan: { mode: 'all' } }, time, projectDatedRoster(roster));
  if (!seed.ok) throw Error(seed.message);
  const result = store.update(store.getSnapshot().revision, current => ({
    ...current, roster, selectedTeamId: roster.team.id, events: [seed.value],
    links: initialS01Links(roster), staff: [{ teamId: roster.team.id, accountId: 's01-self', role: 'owner', duties: ['roster', 'schedule'] }],
  }));
  expect(result.state).toBe('confirmed');
  return roster.team.id;
}

describe('versioned local synthetic workspace', () => {
  it('opens an empty fixture without writing, publishes one confirmed change, and deduplicates a no-op', () => {
    const storage = memoryStorage(), store = createWorkspaceStore(storage);
    let notifications = 0;
    const unsubscribe = store.subscribe(() => notifications++);
    expect(storage.writes()).toBe(0);
    const first = store.getSnapshot();
    expect(store.update(first.revision, value => ({ ...value, simulationNow: '2026-12-31T01:00:00Z' })).state).toBe('confirmed');
    expect(store.getSnapshot().revision).toBe(1);
    expect(store.getSnapshot()).not.toBe(first);
    expect(notifications).toBe(1);
    const current = store.getSnapshot();
    expect(store.update(current.revision, value => value).state).toBe('unchanged');
    expect(store.getSnapshot()).toBe(current);
    expect(storage.writes()).toBe(1);
    unsubscribe();
    expect(Object.isFrozen(current.family)).toBe(true);
  });
  it('checks edits against the latest stored revision and reloads instead of discarding someone else’s change', () => {
    const storage = memoryStorage();
    const first = createWorkspaceStore(storage), second = createWorkspaceStore(storage);
    expect(first.update(0, state => ({ ...state, simulationNow: '2027-01-01T00:00:00Z' })).state).toBe('confirmed');
    expect(second.update(0, state => ({ ...state, simulationNow: '2027-02-01T00:00:00Z' })).state).toBe('conflict');
    expect(second.getSnapshot().simulationNow).toBe('2027-01-01T00:00:00Z');
    expect(storage.writes()).toBe(1);
  });
  it('retains the previous view on a failed save and prevents blind repeat until reload', () => {
    const storage = memoryStorage();
    const unstable: WorkspaceStorage = { read: storage.read, write() { throw Error('合成保存失敗'); } };
    const store = createWorkspaceStore(unstable);
    const transform = (state: ReturnType<typeof newWorkspace>) => ({ ...state, simulationNow: '2027-01-01T00:00:00Z' });
    expect(store.update(0, transform).state).toBe('rejected');
    expect(store.getSnapshot().revision).toBe(0);
    expect(store.update(0, transform)).toMatchObject({ state: 'rejected', message: expect.stringContaining('読み直し') });
    expect(store.reload().state).toBe('unchanged');
  });
  it('handles an ambiguous write that succeeds before the read-back is lost; reload reveals the saved value', () => {
    const memory = memoryStorage();
    let failRead = false;
    const storage: WorkspaceStorage = {
      read() { if (failRead) throw Error('合成読み戻し失敗'); return memory.read(); },
      write(json) { memory.write(json); failRead = true; },
    };
    const store = createWorkspaceStore(storage);
    expect(store.update(0, state => ({ ...state, simulationNow: '2027-01-02T00:00:00Z' })).state).toBe('rejected');
    expect(store.getSnapshot().revision).toBe(0);
    failRead = false;
    expect(store.reload().state).toBe('confirmed');
    expect(store.getSnapshot().revision).toBe(1);
    expect(store.getSnapshot().simulationNow).toBe('2027-01-02T00:00:00Z');
  });
  it('does not replace unknown or malformed stored versions', () => {
    const storage = memoryStorage();
    storage.write('{"version":99}');
    expect(() => createWorkspaceStore(storage)).toThrow('上書きしません');
    expect(storage.read()).toBe('{"version":99}');
    expect(() => deserializeWorkspace('broken')).toThrow('上書きしません');
  });
  it('preserves a rejected transformation and detects duplicate event/draft identifiers', () => {
    const storage = memoryStorage(), store = createWorkspaceStore(storage);
    fixture(store);
    const old = store.getSnapshot(), event = old.events[0]!;
    const result = store.update(old.revision, current => ({ ...current, drafts: [event.occurrence] }));
    expect(result.state).toBe('rejected');
    expect(store.getSnapshot()).toBe(old);
    expect(storage.writes()).toBe(1);
  });
  it('uses only one dedicated browser fixture key and restores the saved selection', () => {
    const values = new Map([['unrelated', 'keep']]);
    const storage = browserWorkspaceStorage({
      getItem(key) { return values.get(key) ?? null; },
      setItem(key, value) { values.set(key, value); },
    });
    const store = createWorkspaceStore(storage);
    const teamId = fixture(store);
    const restored = createWorkspaceStore(storage);
    expect(restored.getSnapshot().selectedTeamId).toBe(teamId);
    expect(values.size).toBe(2);
    expect(values.get('unrelated')).toBe('keep');
  });
  it('uses a single JSON file for roster, event, staff, family link, and answer and independently reopens all views', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'attendance-synthetic-'));
    try {
      const file = join(dir, 'workspace.json');
      let store = createWorkspaceStore(fileWorkspaceStorage(file));
      const teamId = fixture(store);
      const model = workspaceAttendanceModel(store);
      const settings = await model.staffSettings(teamId);
      expect(settings?.entries.length).toBe(1);
      const saved = await model.saveStaff({ teamId, accountId: 's01-parent', role: 'manager',
        assignments: [{ duty: 'schedule', scope: { kind: 'team' } }], expectedRevision: settings!.revision });
      expect(saved.state).toBe('confirmed');
      const key = { teamId, occurrenceId: 'synthetic-event', participantId: 'P1' };
      const answer = await model.saveResponse({ key, status: 'present', expectedRevision:0, now: '2026-12-30T00:01:00Z' });
      expect(answer).toMatchObject({ state: 'confirmed', value: { counts: { target:10, answered:1, unanswered:9, plannedPresent:1 } } });
      const current = store.getSnapshot();
      const roster = confirmed(current.roster!, 'synthetic-name', [{kind:'participant-edit',id:'P1',input:{name:'架空更新名'}}]);
      expect(store.update(current.revision, value => ({ ...value, roster })).state).toBe('confirmed');

      // End the first adapter, then reopen the file without using a previous React or store state.
      store = createWorkspaceStore(fileWorkspaceStorage(file));
      const restored = workspaceAttendanceModel(store);
      expect((await restored.navigation('s01-self')).selectedTeamId).toBe(teamId);
      expect((await restored.staffSettings(teamId))?.entries).toHaveLength(2);
      expect((await restored.roster({teamId,query:'架空更新名'})).items).toHaveLength(1);
      expect((await restored.schedule({ teamId,from:'2026-12-30T00:00:00Z',until:'2027-02-01T00:00:00Z'})).items[0]?.counts).toEqual({target:10, answered:1,unanswered:9,plannedPresent:1});
      const detail = await restored.responseRoster({teamId,occurrenceId:'synthetic-event'});
      expect(detail?.rows.items.find(row=>row.participant.id==='P1')?.response?.status).toBe('present');
      expect(counts(store.getSnapshot().events[0]!)).toEqual(detail?.occurrence.counts);
      expect(store.getSnapshot().events[0]?.answerHistory).toHaveLength(1);
      expect(store.getSnapshot().links).not.toHaveLength(0);
      expect(readFileSync(file,'utf8')).toBe(JSON.stringify(store.getSnapshot()));
      const unchanged = await restored.saveResponse({ key, status:'present', expectedRevision:1, now:'2026-12-30T00:02:00Z' });
      expect(unchanged.state).toBe('unchanged');
      expect(store.getSnapshot().events[0]?.answerHistory).toHaveLength(1);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  it('leaves a previously committed file intact when the staged replacement fails', () => {
    const dir = mkdtempSync(join(tmpdir(), 'attendance-synthetic-'));
    try {
      const file = join(dir, 'workspace.json');
      const store = createWorkspaceStore(fileWorkspaceStorage(file));
      expect(store.update(0, value=>({...value,simulationNow:'2027-01-01T00:00:00Z'})).state).toBe('confirmed');
      const previous = readFileSync(file, 'utf8');
      writeFileSync(file + '.next', 'existing test stage');
      expect(store.update(1, value=>({...value,simulationNow:'2027-01-02T00:00:00Z'})).state).toBe('rejected');
      expect(readFileSync(file, 'utf8')).toBe(previous);
      expect(readFileSync(file + '.next', 'utf8')).toBe('existing test stage');
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
