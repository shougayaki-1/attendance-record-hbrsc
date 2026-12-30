'use server';

import { createClient } from '@/utils/supabase/server';
import type { Json } from '@/types/supabase';
import { ordinaryPostgresSource } from '@/lib/attendance-next/postgres-source';
import { ordinaryDataBoundary } from '@/lib/attendance-next/ordinary-data-boundary';
import { answerRowToRead, type AnswerDbRow, type DatedRosterDbRow, type ScheduleDbRow } from '@/lib/attendance-next/postgres-row-adapter';
import { validAnswerRead } from '@/lib/attendance-next/answer-values';
import { normalizeRosterText } from '@/lib/roster-search';
import { validInstant } from '@/lib/attendance-next/ordinary-datetime';
import type {
  AnswerDataKey, AnswerRead, AnswerSaveCommand, AnswerSaveResult, AtomicAnswerOutcome, ReadResult, RosterRead, ScheduleRead,
} from '@/lib/attendance-next/data-port';

export type Team = {id: string; name: string; participantId: string|null; creationRequestId?: string|null};
export type NameWriteResult = {state:'confirmed'; teamId:string; participantId?:string} | {state:'rejected'|'unknown'; message:string};
const uuid = (value:string) => /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value);
const unknown = {state:'unknown',message:'保存結果を確認できません。再送せず、結果を確認してください。'} as const;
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
    const selfId = team.participantId;
    const rows = occurrenceIds.length && selfId ? await call<AnswerDbRow[]>('answers', {
      teamId:team.id, participantId:selfId, occurrenceIds,
    }) : [];
    const answers = rows.map(answerRowToRead);
    if (selfId && (answers.length !== occurrenceIds.length || new Set(answers.map(a=>a.occurrenceId)).size !== answers.length ||
        answers.some(a => !occurrenceIds.includes(a.occurrenceId) ||
          !validAnswerRead(a,{occurrenceId:a.occurrenceId,participantId:selfId})))) throw Error();
    return {teams, teamId:team.id, roster, schedule, answers};
  } catch { return {...empty, error: unavailable.message}; }
}


/** Lightweight shared navigation, distinct from a complete workspace read. */
export async function readTeamSummaries(): Promise<ReadResult<Team[]>> {
  try { return {state:'ready',value:await (await connect()).call<Team[]>('teams',{})}; }
  catch { return unavailable; }
}

export async function confirmCreatedTeam(requestId:string, name:string): Promise<NameWriteResult> {
  if (!uuid(requestId)) return unknown;
  try {
    const {call,data} = await connect();
    const teams = await call<Team[]>('teams',{});
    const found = teams.filter(team=>team.creationRequestId===requestId);
    const team=found[0];
    if (found.length!==1 || !team || team.name!==normalizeRosterText(name) || team.participantId!==null) return unknown;
    const teamId=team.id;
    const roster=await data.readRoster({teamId,onDate:period(teamId).from,cursor:null});
    if (roster.state!=='ready' || roster.value.teamId!==teamId || roster.value.nextCursor!==null || roster.value.rows.length!==0) return unknown;
    return {state:'confirmed',teamId};
  } catch { return unknown; }
}

export async function createNamedTeam(name:string, requestId:string): Promise<NameWriteResult> {
  const label=normalizeRosterText(name);
  if (!label || label.length>100 || !uuid(requestId)) return {state:'rejected',message:'チーム名を確認してください。'};
  try {
    const {call}=await connect();
    const teams=await call<Team[]>('teams',{});
    if (teams.some(team=>team.name===label && team.creationRequestId!==requestId)) {
      return {state:'rejected',message:'同じ名前のチームがあります。'};
    }
    const id=await call<string>('team-create',{name:label,requestId});
    const result=await confirmCreatedTeam(requestId,label);
    return result.state==='confirmed' && result.teamId===id ? result : unknown;
  } catch { return unknown; }
}

export async function confirmAddedParticipant(teamId:string, requestId:string, name:string): Promise<NameWriteResult> {
  if (!uuid(requestId)) return unknown;
  try {
    const {call,data}=await connect();
    const receipt=await call<{id?:string;teamId?:string;name?:string}>('participant-result',{teamId,requestId});
    if (!receipt.id || receipt.teamId!==teamId || receipt.name!==normalizeRosterText(name)) return unknown;
    const roster=await data.readRoster({teamId,onDate:period(teamId).from,cursor:null});
    if (roster.state!=='ready' || roster.value.teamId!==teamId) return unknown;
    // W1 verifies the complete small roster. On larger rosters the explicit
    // receipt still confirms the exact row, without claiming all rows loaded.
    const found=roster.value.rows.find(row=>row.participantId===receipt.id);
    if ((found && found.name!==receipt.name) || (!found && !roster.value.nextCursor)) return unknown;
    return {state:'confirmed',teamId,participantId:receipt.id};
  } catch { return unknown; }
}

export async function addNamedParticipant(teamId:string, name:string, requestId:string): Promise<NameWriteResult> {
  const label=normalizeRosterText(name);
  if (!label || label.length>100 || !uuid(requestId)) return {state:'rejected',message:'氏名を確認してください。'};
  try {
    const {call}=await connect();
    const id=await call<string>('participant-add',{teamId,name:label,requestId});
    const result=await confirmAddedParticipant(teamId,requestId,label);
    return result.state==='confirmed' && result.participantId===id ? result : unknown;
  } catch { return unknown; }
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
