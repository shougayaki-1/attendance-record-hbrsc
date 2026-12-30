'use server';

import { createClient } from '@/utils/supabase/server';
import type { Json } from '@/types/supabase';
import { ordinaryPostgresSource } from '@/lib/attendance-next/postgres-source';
import { ordinaryDataBoundary } from '@/lib/attendance-next/ordinary-data-boundary';
import { answerRowToRead, type AnswerDbRow, type DatedRosterDbRow, type ScheduleDbRow } from '@/lib/attendance-next/postgres-row-adapter';
import { validAnswerRead } from '@/lib/attendance-next/answer-values';
import { validInstant } from '@/lib/attendance-next/ordinary-datetime';
import type {
  AnswerDataKey, AnswerRead, AnswerSaveCommand, AnswerSaveResult, AtomicAnswerOutcome, ReadResult, RosterRead, ScheduleRead,
} from '@/lib/attendance-next/data-port';

type Team = {id: string; name: string; participantId: string};
export type Workspace = {
  teams: Team[]; teamId: string|null; roster: ReadResult<RosterRead>; schedule: ReadResult<ScheduleRead>;
  answers: AnswerRead[]; error?: string;
};
const unavailable = {state: 'unconfirmed', message: 'データを確認できません。再読み込みしてください。'} as const;

async function connect() {
  const client = await createClient();
  const {data: {user}, error} = await client.auth.getUser();
  if (error || !user || user.is_anonymous) throw Error('ログインが必要です。');
  async function call<T>(op: string, payload: Json): Promise<T> {
    const result = await client.rpc('attendance_next_workspace', {op, payload});
    if (result.error || result.data === null) throw Error('データを確認できません。');
    return result.data as T;
  }
  const source = ordinaryPostgresSource({
    async attendance_next_roster_read(q) {
      return {error: null, data: await call<DatedRosterDbRow[]>('roster',{
        teamId:q.team_id, onDate:q.on_date, cursor:q.after_participant_id,
      })};
    },
    async attendance_next_schedule_read(q) {
      return {error: null, data: await call<ScheduleDbRow[]>('schedule',{
        teamId:q.team_id, from:q.from_time, until:q.until_time, cursor:q.after_occurrence_id,
      })};
    },
    async attendance_next_answer_read(q) {
      return {error: null, data: await call<AnswerDbRow[]>('answer',{
        teamId:q.team_id, occurrenceId:q.occurrence_id, participantId:q.participant_id,
      })};
    },
  }, command => call<AtomicAnswerOutcome>('commit', {...command, value:{...command.value}}));
  return {call, data: ordinaryDataBoundary(source)};
}

function period(teamId: string) {
  const from = new Date(Date.now() + 9 * 3600000).toISOString().slice(0,10);
  return {teamId, from, until:'9999-12-31', cursor:null};
}

export async function loadWorkspace(teamId?: string): Promise<Workspace> {
  const empty: Workspace = {teams:[], teamId:null, roster:unavailable, schedule:unavailable, answers:[]};
  try {
    const {call, data} = await connect();
    const teams = await call<Team[]>('teams', {});
    const team = teamId ? teams.find(t => t.id === teamId) : teams[0];
    if (!team) return {...empty, teams, ...(teamId ? {error:unavailable.message} : {})};
    const range = period(team.id);
    const [roster,schedule] = await Promise.all([
      data.readRoster({teamId:team.id, onDate:range.from, cursor:null}), data.readSchedule(range),
    ]);
    const occurrenceIds = schedule.state === 'ready' ? schedule.value.rows.map(row => row.occurrenceId) : [];
    const rows = occurrenceIds.length ? await call<AnswerDbRow[]>('answers', {
      teamId:team.id, participantId:team.participantId, occurrenceIds,
    }) : [];
    const answers = rows.map(answerRowToRead);
    if (answers.length !== occurrenceIds.length || new Set(answers.map(a=>a.occurrenceId)).size !== answers.length ||
        answers.some(a => !occurrenceIds.includes(a.occurrenceId) ||
          !validAnswerRead(a,{occurrenceId:a.occurrenceId,participantId:team.participantId}))) throw Error();
    return {teams, teamId:team.id, roster, schedule, answers};
  } catch { return {...empty, error: unavailable.message}; }
}

export async function readSchedule(teamId: string): Promise<ReadResult<ScheduleRead>> {
  try { return await (await connect()).data.readSchedule(period(teamId)); } catch { return unavailable; }
}
export async function readAnswer(key: AnswerDataKey): Promise<ReadResult<AnswerRead>> {
  try { return await (await connect()).data.readAnswer(key); } catch { return unavailable; }
}
export async function saveAnswer(command: AnswerSaveCommand): Promise<AnswerSaveResult> {
  try { return await (await connect()).data.saveAnswer(command); } catch { return {state:'unknown'}; }
}

export async function registerTeam(name: string, names: string[], selfIndex: number) {
  if (!Array.isArray(names) || names.length > 30 || !Number.isInteger(selfIndex) || !names[selfIndex]) {
    return {error:'参加者と自分の氏名を確認してください。'};
  }
  try {
    const {call} = await connect();
    return {id: await call<string>('register', {name,names,selfIndex})};
  } catch { return {unknown:true, error:'登録を確認できません。再読み込みし、同名のチームがないか確認してください。'}; }
}
export async function publishEvent(teamId: string, title: string, startsAt: string, endsAt: string) {
  if (!validInstant(startsAt) || (endsAt && !validInstant(endsAt))) return {error:'開催日時を確認してください。'};
  try {
    const {call} = await connect();
    return {id:await call<string>('publish',{teamId,title,startsAt,endsAt:endsAt || null})};
  } catch { return {unknown:true, error:'公開を確認できません。再読み込みし、開催日時と予定の重複を確認してください。'}; }
}
