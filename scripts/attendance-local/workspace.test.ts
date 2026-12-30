import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { loadWorkspace, publishEvent, registerTeam, saveAnswer, createNamedTeam, addNamedParticipant, confirmAddedParticipant, confirmCreatedTeam } from '@/app/attendance-next/actions';

const client = vi.hoisted(() => vi.fn());
vi.mock('@/utils/supabase/server', () => ({createClient: client}));
import type { AnswerSaveCommand, AtomicAnswerOutcome } from '@/lib/attendance-next/data-port';
import type { AnswerDbRow, DatedRosterDbRow, ScheduleDbRow } from '@/lib/attendance-next/postgres-row-adapter';
import { emptyDatabase, type LocalSql } from './database';

const owner = '71000000-0000-4000-8000-000000000001';
const other = '71000000-0000-4000-8000-000000000002';
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/;
type WorkspaceResult = {
  teams: {id: string; name: string; participantId: string}[];
  register: string;
  'team-create': string;
  'participant-add': string;
  'participant-result': { id?:string; teamId?:string; name?:string };
  publish: string;
  roster: DatedRosterDbRow[];
  schedule: ScheduleDbRow[];
  answer: AnswerDbRow[];
  answers: AnswerDbRow[];
  commit: AtomicAnswerOutcome;
};

// Each operation starts a fresh psql connection. The identity fixture exists
// only inside emptyDatabase's disposable cluster, never in the migration.
function workspace(sql: LocalSql, uid: string) {
  return async function call<Op extends keyof WorkspaceResult>(op: Op, payload: object = {}): Promise<WorkspaceResult[Op]> {
    const result = await sql(`
      \\set VERBOSITY verbose
      SET ROLE authenticated;
      SET synthetic.uid = :'uid';
      SELECT public.attendance_next_workspace(:'op', :'payload'::jsonb);
    `, {uid, op, payload: JSON.stringify(payload)});
    return JSON.parse(result);
  };
}

async function install(sql: LocalSql) {
  await sql(`
    CREATE ROLE authenticated NOLOGIN;
    CREATE ROLE anon NOLOGIN;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
      SELECT nullif(current_setting('synthetic.uid', true), '')::uuid
    $$;
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT '{}'::jsonb $$;
  `);
  await sql(readFileSync('supabase/migrations/20261230104855_attendance_next_workspace.sql', 'utf8'));
  await sql(readFileSync('supabase/migrations/20261230135220_attendance_w1_name_only_roster.sql', 'utf8'));
}
async function prepare(sql: LocalSql) {
  await install(sql);
  const call = workspace(sql, owner);
  const name = '架空の練習チーム';
  const names = Array.from({length: 10}, (_, i) => '架空参加者' + (i + 1));
  expect(await call('teams')).toEqual([]);
  const teamId = await call('register', {name, names, selfIndex: 0});
  expect(teamId).toMatch(uuid);
  const teams = await call('teams');
  expect(teams).toEqual([{id: teamId, name, participantId: expect.stringMatching(uuid)}]);
  const participantId = teams[0]!.participantId;
  const onDate = await sql("SELECT (now() AT TIME ZONE 'Asia/Tokyo')::date + 7;");
  const nextDay = await sql("SELECT :'day'::date + 1;", {day: onDate});
  const roster = {teamId, onDate};
  const people = await call('roster', roster);
  expect(people.map(p => p.name).sort()).toEqual([...names].sort());
  expect(new Set(people.map(p => p.participant_id)).size).toBe(10);
  expect(people.find(p => p.participant_id === participantId)?.name).toBe(names[0]);
  const period = {teamId, from: onDate + 'T00:00:00+09:00', until: nextDay + 'T00:00:00+09:00'};
  expect(await call('schedule', period)).toEqual([]);
  const event = {teamId, title: '架空の練習', startsAt: onDate + 'T09:00:00+09:00', endsAt: onDate + 'T11:00:00+09:00'};
  const occurrenceId = await call('publish', event);
  expect(occurrenceId).toMatch(uuid);
  const key = {teamId, occurrenceId, participantId};
  const command: AnswerSaveCommand = {...key, generation: 1, expectedRevision: 0, value: {status: 'present'}};
  return {call, teams, roster, people, period, event, key, command};
}

it('S01 links the explicitly selected participant and restores the answer and counts after restart', async () => {
  const db = await emptyDatabase();
  try {
    const {call, teams, roster, people, period, event, key, command} = await prepare(db.sql);
    const initial = {
      occurrence_id: key.occurrenceId, participant_id: key.participantId, generation: 1,
      response_revision: 0, status: null, awaiting_new_answer: false,
      shared_note: null, arrival_at: null, departure_at: null,
    };
    expect(await call('answer', key)).toEqual([initial]);
    const schedule = await call('schedule', period);
    expect(schedule).toMatchObject([{
      occurrence_id: key.occurrenceId, title: event.title, target_count: 10,
      answered_count: 0, unanswered_count: 10, planned_present_count: 0,
    }]);
    expect(Date.parse(schedule[0]!.starts_at)).toBe(Date.parse(event.startsAt));
    expect(Date.parse(schedule[0]!.ends_at!)).toBe(Date.parse(event.endsAt));
    expect(await call('commit', command)).toEqual({state: 'applied', revision: 1});
    const present = {...initial, status: 'present', response_revision: 1};
    expect(await call('answer', key)).toEqual([present]);

    await db.restart();
    const revisit = workspace(db.sql, owner);
    expect(await revisit('teams')).toEqual(teams);
    expect(await revisit('roster', roster)).toEqual(people);
    expect(await revisit('answer', key)).toEqual([present]);
    expect(await revisit('schedule', period)).toEqual([{
      ...schedule[0], answered_count: 1, unanswered_count: 9, planned_present_count: 1,
    }]);
    const change = {...command, expectedRevision: 1, value: {status: 'absent', sharedNote: '架空の備考'}};
    expect(await revisit('commit', change)).toEqual({state: 'applied', revision: 2});
    expect(await revisit('answer', key)).toEqual([{
      ...initial, response_revision: 2, status: 'absent', shared_note: change.value.sharedNote,
    }]);
    expect(await revisit('schedule', period)).toEqual([{
      ...schedule[0], answered_count: 1, unanswered_count: 9, planned_present_count: 0,
    }]);
  } finally {
    await db.close();
  }
});

it('limits the workspace to the linked account and its own participant', async () => {
  const db = await emptyDatabase();
  try {
    const {call, roster, people, period, event, key, command} = await prepare(db.sql);
    const unrelated = workspace(db.sql, other);
    expect(await unrelated('teams')).toEqual([]);
    const denied = /ERROR:\s+42501:/;
    await expect(unrelated('roster', roster)).rejects.toThrow(denied);
    await expect(unrelated('schedule', period)).rejects.toThrow(denied);
    await expect(unrelated('publish', {...event, title: '別の架空予定'})).rejects.toThrow(denied);
    await expect(unrelated('answer', key)).rejects.toThrow(denied);
    await expect(unrelated('commit', command)).rejects.toThrow(denied);
    const teammate = people.find(p => p.participant_id !== key.participantId)!;
    await expect(call('answer', {...key, participantId: teammate.participant_id})).rejects.toThrow(denied);
    await expect(call('commit', {...command, participantId: teammate.participant_id})).rejects.toThrow(denied);
    await expect(db.sql(`
      \\set VERBOSITY verbose
      SET ROLE anon;
      SELECT public.attendance_next_workspace('teams', '{}'::jsonb);
    `)).rejects.toThrow(/42501: permission denied for function attendance_next_workspace/);
    await expect(db.sql(`
      \\set VERBOSITY verbose
      SET ROLE authenticated;
      SET synthetic.uid = :'uid';
      SELECT count(*) FROM attendance_next_private.team;
    `, {uid: owner})).rejects.toThrow(/42501: permission denied for schema attendance_next_private/);
    expect(await call('answer', key)).toMatchObject([{response_revision: 0, status: null}]);
    expect(await call('schedule', period)).toMatchObject([{
      target_count: 10, answered_count: 0, unanswered_count: 10, planned_present_count: 0,
    }]);
  } finally {
    await db.close();
  }
});

it('runs the product server actions through the workspace RPC with synthetic identity and durable readback', async () => {
  const db = await emptyDatabase();
  try {
    await install(db.sql);
    const query = workspace(db.sql, owner);
    const rpc = vi.fn(async (fn: string, args: {op: keyof WorkspaceResult; payload: object}) => {
      expect(fn).toBe('attendance_next_workspace');
      return {data: await query(args.op, args.payload), error: null};
    });
    const identity = vi.fn().mockResolvedValue({data:{user:{id:owner}}, error:null});
    client.mockResolvedValue({auth:{getUser:identity}, rpc});
    const names = Array.from({length:10}, (_, i) => '登録者' + (i + 1));
    const registration = await registerTeam('合成テスト', names, 4);
    if (!registration.id) throw Error(registration.error);
    const teamId = registration.id;
    const day = new Date(Date.now() + 7 * 86400000).toISOString().slice(0,10);
    const publication = await publishEvent(teamId,'架空練習',day+'T09:00:00+09:00',day+'T11:00:00+09:00');
    if (!publication.id) throw Error(publication.error);
    const initial = await loadWorkspace(teamId);
    expect(initial.error).toBeUndefined();
    const participantId = initial.teams[0]!.participantId;
    if (!participantId) throw Error('本人の参加者を確認できません。');
    const key = {teamId, participantId, occurrenceId:publication.id};
    if (initial.roster.state !== 'ready') throw Error(initial.roster.message);
    expect(initial.roster.value.rows.find(p=>p.participantId===participantId)?.name).toBe('登録者5');
    expect(initial.answers).toMatchObject([{revision:0,value:null}]);
    expect(await saveAnswer({...key, generation:1, expectedRevision:0, value:{status:'present'}}))
      .toMatchObject({state:'confirmed',value:{revision:1}});
    expect(rpc.mock.calls.slice(-2).map(c=>c[1].op)).toEqual(['commit','answer']);
    await db.restart();
    const revisit = await loadWorkspace();
    expect(revisit.answers).toMatchObject([{revision:1,participantId,value:{status:'present'}}]);
    expect(revisit.schedule).toMatchObject({state:'ready',value:{rows:[{responseCounts:{
      target:10, answered:1, unanswered:9, plannedPresent:1,
    }}]}});
    rpc.mockClear();
    identity.mockResolvedValue({data:{user:null},error:null});
    expect((await loadWorkspace()).error).toBeTruthy();
    expect(rpc).not.toHaveBeenCalled();
  } finally {
    client.mockReset();
    await db.close();
  }
});

it('W1 creates an ordinary operator-only empty team, adds same-name rows and restores the exact IDs', async () => {
  const db=await emptyDatabase();
  try {
    await install(db.sql);
    const call=workspace(db.sql, owner);
    const rpc=vi.fn(async (_name:string, input:{op:keyof WorkspaceResult;payload:object})=> {
      try { return {data:await call(input.op,input.payload),error:null}; }
      catch { return {data:null,error:'unavailable'}; }
    });
    client.mockResolvedValue({auth:{getUser:vi.fn().mockResolvedValue({data:{user:{id:owner}},error:null})},rpc});
    const requestA='71000000-0000-4000-8000-000000000021';
    const requestB='71000000-0000-4000-8000-000000000022';
    const addA='71000000-0000-4000-8000-000000000031';
    const addB='71000000-0000-4000-8000-000000000032';
    expect((await createNamedTeam('　',requestA)).state).toBe('rejected');
    const a=await createNamedTeam('架空チーム A',requestA);
    const b=await createNamedTeam('架空チーム B',requestB);
    if(a.state!=='confirmed'||b.state!=='confirmed') throw Error('通常保存結果が未確定。');
    expect(a.teamId).not.toBe(b.teamId);
    expect(await confirmCreatedTeam(requestA,'架空チーム A')).toEqual(a);
    const empty=await loadWorkspace(a.teamId);
    expect(empty.teams.find(t=>t.id===a.teamId)).toMatchObject({participantId:null});
    expect(empty.roster).toMatchObject({state:'ready',value:{teamId:a.teamId,rows:[],nextCursor:null}});
    expect(empty.answers).toEqual([]);
    expect((await addNamedParticipant(a.teamId,'　',addA)).state).toBe('rejected');
    const first=await addNamedParticipant(a.teamId,'架空参加者',addA);
    const second=await addNamedParticipant(a.teamId,'架空参加者',addB);
    if(first.state!=='confirmed'||second.state!=='confirmed') throw Error('氏名追加結果が未確定。');
    expect(first.participantId).not.toBe(second.participantId);
    expect(await confirmAddedParticipant(a.teamId,addA,'架空参加者')).toEqual(first);
    await db.restart();
    const restored=await loadWorkspace(a.teamId), unchanged=await loadWorkspace(b.teamId);
    if(restored.roster.state!=='ready'||unchanged.roster.state!=='ready') throw Error('名簿を再訪できません。');
    expect(restored.roster.value.teamId).toBe(a.teamId);
    expect(restored.roster.value.rows.map(row=>row.participantId).sort()).toEqual([first.participantId,second.participantId].sort());
    expect(restored.roster.value.rows.map(row=>row.name)).toEqual(['架空参加者','架空参加者']);
    expect(restored.teams.find(t=>t.id===a.teamId)?.participantId).toBeNull();
    expect(unchanged.roster.value).toMatchObject({teamId:b.teamId,rows:[]});
  } finally { await db.close(); }
});
