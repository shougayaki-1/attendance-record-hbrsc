import { expect, it } from 'vitest';
import type { AnswerSaveCommand } from '@/lib/attendance-next/data-port';
import { ordinaryDataBoundary } from '@/lib/attendance-next/ordinary-data-boundary';
import { openS01 } from './fixture';
import { localSource } from './source';

type Session = Awaited<ReturnType<typeof openS01>>;
function scenario(name: string, run: (session: Session, command: AnswerSaveCommand) => Promise<void>) {
  it(name, async () => {
    const session = await openS01();
    try {
      await run(session, {...session.key, generation: 1, expectedRevision: 0, value: {status: 'present'}});
    } finally {
      await session.close();
    }
  });
}
function schedule(s: Session) {
  return s.data.readSchedule({teamId: s.key.teamId, from: s.onDate, until: s.untilDate, cursor: null});
}
async function counts(s: Session, answered: number, plannedPresent: number, target = 10) {
  const page = await schedule(s);
  if (page.state !== 'ready') throw Error(page.message);
  expect(page.value.rows).toHaveLength(1);
  expect(page.value.rows[0]?.responseCounts).toEqual({target, answered, plannedPresent, unanswered: target - answered});
}
async function markPending(s: Session) {
  await s.sql(`
    BEGIN;
    INSERT INTO response_again SELECT team_id, occurrence_id, participant_id, generation, now() FROM response_current;
    UPDATE occurrence_counts SET answered_count = 0, unanswered_count = 10, planned_present_count = 0;
    COMMIT;
  `);
}

scenario('preserves notes and instants and skips identical writes, except for pending reanswers', async (s, cmd) => {
  const sharedNote = "架空の備考 'A'\n" + '例'.repeat(160) + '🌱';
  const late = {status: 'late' as const, arrivalAt: s.onDate + 'T09:15:00+09:00', sharedNote};
  const first = await s.data.saveAnswer({...cmd, value: late});
  expect(first).toMatchObject({state: 'confirmed', value: {revision: 1, value: {status: 'late', sharedNote}}});
  await counts(s, 1, 1);
  const same = {...cmd, expectedRevision: 1, value: {...late, arrivalAt: s.onDate + 'T00:15:00.000Z'}};
  expect(await s.data.saveAnswer(same)).toMatchObject({state: 'unchanged', value: {revision: 1}});
  expect(await s.inspect()).toEqual({current: ['late'], history: ['late']});
  await markPending(s);
  expect(await s.data.readAnswer(s.key)).toMatchObject({
    state: 'ready', value: {revision: 1, awaitingNewAnswer: true, value: {status: 'late', sharedNote}},
  });
  await counts(s, 0, 0);
  expect(await s.data.saveAnswer(same)).toMatchObject({state: 'confirmed', value: {revision: 2, awaitingNewAnswer: false}});
  await counts(s, 1, 1);
  expect(await s.data.saveAnswer({...cmd, expectedRevision: 2, value: {
    status: 'early-leave', departureAt: s.onDate + 'T10:30:00+09:00',
  }})).toMatchObject({state: 'confirmed', value: {revision: 3}});
  await counts(s, 1, 1);
  expect(JSON.parse(await s.sql(`
    SELECT json_agg(json_build_array(history_sequence, response_revision, reason, status, shared_note,
      arrival_at IS NOT NULL, departure_at IS NOT NULL) ORDER BY history_sequence) FROM response_history;
  `))).toEqual([
    [1, 1, 'answer', 'late', sharedNote, true, false],
    [2, 2, 'change', 'late', sharedNote, true, false],
    [3, 3, 'change', 'early-leave', null, false, true],
  ]);
});

scenario('rejects invalid values inside PostgreSQL before any write', async (s, cmd) => {
  const source = localSource(s.sql);
  for (const value of [
    {status: 'late'}, {status: 'present', arrivalAt: s.onDate + 'T09:00Z'},
    {status: 'late', arrivalAt: s.onDate + 'T08:59:59+09:00'},
    {status: 'early-leave', departureAt: s.onDate + 'T11:00:01+09:00'},
    {status: 'absent', sharedNote: '🌱'.repeat(251)},
  ] as const) {
    expect(await source.commitAnswer({...cmd, value})).toMatchObject({state: 'rejected'});
  }
  expect(await s.inspect()).toEqual({current: [], history: []});
  await counts(s, 0, 0);
  const sharedNote = '🌱'.repeat(250);
  expect(await s.data.saveAnswer({...cmd, value: {status: 'present', sharedNote}}))
    .toMatchObject({state: 'confirmed', value: {value: {sharedNote}}});
});

scenario('serializes overlapping connections for the first answer, then preserves unrelated answers', async (s, cmd) => {
  const attempts = [cmd, {...cmd, value: {status: 'absent' as const}}];
  const results = await Promise.all(attempts.map(s.data.saveAnswer));
  expect(results.map(r => r.state).sort()).toEqual(['confirmed', 'conflict']);
  const winner = attempts[results.findIndex(r => r.state === 'confirmed')]!.value.status;
  expect(results.find(r => r.state === 'conflict')).toMatchObject({current: {revision: 1, value: {status: winner}}});
  expect(await s.inspect()).toEqual({current: [winner], history: [winner]});
  const roster = await s.data.readRoster({teamId: cmd.teamId, onDate: s.onDate, cursor: null});
  if (roster.state !== 'ready') throw Error(roster.message);
  const [second, third] = roster.value.rows.slice(1, 3);
  const more = await Promise.all([
    s.data.saveAnswer({...cmd, participantId: second!.participantId}),
    s.data.saveAnswer({...cmd, participantId: third!.participantId, value: {status: 'absent'}}),
  ]);
  expect(more.map(r => r.state)).toEqual(['confirmed', 'confirmed']);
  expect(await s.inspect()).toEqual({current: [winner, 'present', 'absent'], history: [winner, 'present', 'absent']});
  await counts(s, 3, winner === 'present' ? 2 : 1);
});

scenario('rolls back current, history, pending flag and totals on an error in the last update', async (s, cmd) => {
  expect((await s.data.saveAnswer({...cmd, value: {status: 'absent'}})).state).toBe('confirmed');
  await markPending(s);
  await s.sql('ALTER TABLE occurrence_counts ADD CONSTRAINT synthetic_last_step CHECK (planned_present_count = 0);');
  const change = {...cmd, expectedRevision: 1};
  await expect(localSource(s.sql).commitAnswer(change)).rejects.toThrow(/synthetic_last_step/);
  expect(await s.data.saveAnswer(change)).toEqual({state: 'unknown'});
  await s.reopen();
  expect(await s.inspect()).toEqual({current: ['absent'], history: ['absent']});
  expect(await s.data.readAnswer(s.key)).toMatchObject({
    state: 'ready', value: {revision: 1, awaitingNewAnswer: true, value: {status: 'absent'}},
  });
  await counts(s, 0, 0);
  expect((await s.data.saveAnswer({...change, value: {status: 'absent'}})).state).toBe('confirmed');
  await counts(s, 1, 0);
});

scenario('returns unknown on lost readback without automatically repeating the committed write', async (s, cmd) => {
  const source = localSource(s.sql);
  const interrupted = ordinaryDataBoundary({...source, readAnswer: async () => { throw Error('合成の読戻し失敗'); }});
  expect(await interrupted.saveAnswer(cmd)).toEqual({state: 'unknown'});
  await s.reopen();
  expect(await s.data.readAnswer(s.key)).toMatchObject({state: 'ready', value: {revision: 1, value: cmd.value}});
  expect(await s.inspect()).toEqual({current: ['present'], history: ['present']});
  await counts(s, 1, 1);
});

scenario('starts a new generation at revision zero and allows only its first late answer', async (s, cmd) => {
  expect((await s.data.saveAnswer(cmd)).state).toBe('confirmed');
  const vars = {id: s.key.participantId};
  await s.sql(`
    BEGIN;
    INSERT INTO response_history(team_id, occurrence_id, participant_id, history_sequence, generation,
                                 response_revision, status, recorded_at, updated_at, reason)
      SELECT team_id, occurrence_id, participant_id, 2, generation, response_revision, status, now(), updated_at, 'excluded'
      FROM response_current WHERE participant_id = :'id';
    DELETE FROM response_current WHERE participant_id = :'id';
    UPDATE occurrence_participant SET state = 'excluded' WHERE participant_id = :'id';
    INSERT INTO target_membership_revision(team_id, occurrence_id, participant_id, history_sequence,
            generation, state, recorded_at, reason, participant_name, groups_snapshot)
      SELECT team_id, occurrence_id, participant_id, 2, generation, 'excluded', now(), 'excluded', participant_name, '[]'
      FROM target_membership_revision WHERE participant_id = :'id';
    UPDATE occurrence_counts SET target_count = 9, answered_count = 0, planned_present_count = 0;
    UPDATE occurrence SET revision = revision + 1;
    COMMIT;
  `, vars);
  expect((await s.data.readAnswer(s.key)).state).toBe('unconfirmed');
  expect((await s.data.saveAnswer(cmd)).state).toBe('rejected');
  await counts(s, 0, 0, 9);

  await s.sql(`
    BEGIN;
    UPDATE occurrence SET deadline_at = clock_timestamp(), late_policy = 'strict', revision = revision + 1;
    UPDATE occurrence_participant SET state = 'active', generation = 2, since_at = clock_timestamp()
      WHERE participant_id = :'id';
    INSERT INTO target_membership_revision(team_id, occurrence_id, participant_id, history_sequence,
            generation, state, recorded_at, reason, participant_name, groups_snapshot)
      SELECT team_id, occurrence_id, participant_id, 3, 2, 'active', clock_timestamp(), 'included', participant_name, '[]'
      FROM target_membership_revision WHERE participant_id = :'id' AND history_sequence = 1;
    UPDATE occurrence_counts SET target_count = 10, unanswered_count = 10;
    COMMIT;
  `, vars);
  const newGeneration = {...cmd, generation: 2, value: {status: 'absent' as const}};
  expect(await s.data.readAnswer(s.key)).toMatchObject({state: 'ready', value: {generation: 2, revision: 0, value: null}});
  expect(await s.data.saveAnswer(cmd)).toMatchObject({state: 'conflict', current: {generation: 2, revision: 0}});
  expect((await s.data.saveAnswer(newGeneration)).state).toBe('rejected');
  await s.sql("UPDATE occurrence SET late_policy = 'first-until-start', revision = revision + 1;");
  const second = await s.sql("SELECT id FROM participant WHERE id <> :'id' ORDER BY id LIMIT 1;", vars);
  expect((await s.data.saveAnswer({...cmd, participantId: second})).state).toBe('rejected');
  expect(await s.data.saveAnswer(newGeneration)).toMatchObject({state: 'confirmed', value: {generation: 2, revision: 1}});
  expect((await s.data.saveAnswer({...newGeneration, expectedRevision: 1, value: cmd.value})).state).toBe('rejected');
  expect(JSON.parse(await s.sql(`
    SELECT json_agg(json_build_array(history_sequence, generation, response_revision, reason, status)
                    ORDER BY history_sequence) FROM response_history;
  `))).toEqual([[1, 1, 1, 'answer', 'present'], [2, 1, 1, 'excluded', 'present'], [3, 2, 1, 'answer', 'absent']]);
  await counts(s, 1, 0);
});

scenario('uses the latest finalized record and only the history sequences it references', async (s, cmd) => {
  expect((await s.data.saveAnswer(cmd)).state).toBe('confirmed');
  expect((await s.data.saveAnswer({...cmd, expectedRevision: 1, value: {status: 'absent'}})).state).toBe('confirmed');
  await s.sql(`
    UPDATE occurrence SET state = 'finalized';
    INSERT INTO occurrence_record_revision(team_id, occurrence_id, record_revision, recorded_at, reason)
      SELECT team_id, id, 1, now(), 'finalized' FROM occurrence;
    INSERT INTO record_participant(team_id, occurrence_id, record_revision, participant_id,
                                   target_history_sequence, answer_history_sequence)
      SELECT team_id, occurrence_id, 1, participant_id, 1, CASE WHEN participant_id = :'id' THEN 1 END
      FROM occurrence_participant ORDER BY participant_id LIMIT 2;
  `, {id: s.key.participantId});
  await counts(s, 1, 1, 2);
  expect(await s.data.readAnswer(s.key)).toMatchObject({state: 'ready', value: {revision: 1, value: cmd.value}});
  const other = await s.sql('SELECT participant_id FROM record_participant ORDER BY participant_id DESC LIMIT 1;');
  expect(await s.data.readAnswer({...s.key, participantId: other})).toMatchObject({state: 'ready', value: {revision: 0, value: null}});
  expect((await s.data.saveAnswer({...cmd, expectedRevision: 2})).state).toBe('rejected');
  await s.sql(`
    INSERT INTO occurrence_record_revision(team_id, occurrence_id, record_revision, recorded_at, reason)
      SELECT team_id, id, 2, now(), 'correction' FROM occurrence;
    INSERT INTO record_participant(team_id, occurrence_id, record_revision, participant_id,
                                   target_history_sequence, answer_history_sequence)
      SELECT team_id, occurrence_id, 2, participant_id, 1, 2
      FROM occurrence_participant WHERE participant_id = :'id';
  `, {id: s.key.participantId});
  await counts(s, 1, 0, 1);
  expect(await s.data.readAnswer(s.key)).toMatchObject({state: 'ready', value: {revision: 2, value: {status: 'absent'}}});
  expect((await s.data.readAnswer({...s.key, participantId: other})).state).toBe('unconfirmed');
  expect(await s.sql('SELECT count(*) FROM record_participant WHERE record_revision = 1;')).toBe('2');
  await s.sql(`
    INSERT INTO target_membership_revision(team_id, occurrence_id, participant_id, history_sequence,
        generation, state, recorded_at, reason, participant_name, groups_snapshot)
      SELECT team_id, occurrence_id, participant_id, 2, 2, 'active', now(), 'correction', participant_name, '[]'
      FROM target_membership_revision WHERE participant_id = :'id';
    UPDATE record_participant SET target_history_sequence = 2 WHERE record_revision = 2;
  `, {id: s.key.participantId});
  expect((await schedule(s)).state).toBe('unconfirmed');
  expect((await s.data.readAnswer(s.key)).state).toBe('unconfirmed');
});

scenario('withholds inconsistent totals, histories, pending generations and missing publications', async (s, cmd) => {
  expect((await s.data.saveAnswer(cmd)).state).toBe('confirmed');
  async function unavailable() {
    expect((await schedule(s)).state).toBe('unconfirmed');
    expect((await s.data.readAnswer(s.key)).state).toBe('unconfirmed');
    expect(await s.data.saveAnswer({...cmd, expectedRevision: 1, value: {status: 'absent'}})).toEqual({state: 'unknown'});
    expect(await s.inspect()).toEqual({current: ['present'], history: ['present']});
  }
  await s.sql('UPDATE occurrence_counts SET answered_count = 0, unanswered_count = 10, planned_present_count = 0;');
  await unavailable();
  await s.sql(`
    UPDATE occurrence_counts SET answered_count = 1, unanswered_count = 9, planned_present_count = 1;
    UPDATE response_current SET shared_note = '履歴と不一致';
  `);
  await unavailable();
  await s.sql(`
    UPDATE response_current SET shared_note = NULL;
    INSERT INTO response_again SELECT team_id, occurrence_id, participant_id, generation + 1, now() FROM response_current;
  `);
  await unavailable();
  await s.sql('DELETE FROM response_again;');
  await counts(s, 1, 1);
  await s.sql('DELETE FROM publication_revision;');
  await unavailable();
});

scenario('closes at the start even if there was no deadline, and hides cancelled responses', async (s, cmd) => {
  await s.sql("UPDATE occurrence SET starts_at = clock_timestamp();");
  expect((await s.data.saveAnswer(cmd)).state).toBe('rejected');
  await s.sql("UPDATE occurrence SET state = 'cancelled';");
  expect((await s.data.saveAnswer(cmd)).state).toBe('rejected');
  expect((await s.data.readAnswer(s.key)).state).toBe('unconfirmed');
  expect(await schedule(s)).toMatchObject({state: 'ready', value: {rows: []}});
  expect(await s.inspect()).toEqual({current: [], history: []});
});

scenario('checks the database clock and current deadline after waiting for the occurrence lock', async (s, cmd) => {
  // Wait on the actual two SQL sessions. No assumption about worker launch order
  // or how quickly this machine completes a query. Both waits have a hard limit.
  const holder = s.sql(`
    SET statement_timeout = '10s';
    BEGIN;
    SELECT id FROM occurrence FOR UPDATE;
    DO $$
    BEGIN
      WHILE NOT EXISTS (SELECT FROM pg_locks WHERE locktype = 'transactionid'
                         AND transactionid = pg_current_xact_id()::xid AND NOT granted)
      LOOP PERFORM pg_sleep(0.01); END LOOP;
    END $$;
    UPDATE occurrence SET deadline_at = clock_timestamp(), revision = revision + 1;
    COMMIT;
  `);
  const waiter = s.sql(`
    SET statement_timeout = '10s';
    DO $$
    BEGIN
      WHILE NOT EXISTS (SELECT FROM pg_locks WHERE relation = 'occurrence'::regclass
                         AND mode = 'RowShareLock' AND granted)
      LOOP PERFORM pg_sleep(0.01); END LOOP;
    END $$;
  `).then(() => s.data.saveAnswer(cmd));
  const [, answer] = await Promise.all([holder, waiter]);
  expect(answer).toEqual({state: 'rejected', message: '回答締切を過ぎています。'});
  expect(await s.inspect()).toEqual({current: [], history: []});
  await counts(s, 0, 0);
});
