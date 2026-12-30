import { sameAnswerValue, validAnswerRead, validAnswerValue } from './answer-values';
import { schedulePeriod, validDate, validInstant } from './ordinary-datetime';
import type {
  AnswerDataKey, AnswerRead, AnswerSaveCommand, AnswerSaveResult, AttendanceDataSource,
  ReadResult, RosterRead, RosterReadRequest, ScheduleRead, ScheduleReadRequest,
} from './data-port';

const unavailable = '新しい出欠データの接続はまだ利用できません。';
const unconfirmed = '取得した結果を確認できません。';
const invalid = '回答内容を確認してください。';
const validRevision = (n: number) => Number.isSafeInteger(n) && n >= 0;
const validGeneration = (n: number) => Number.isSafeInteger(n) && n > 0;
function answerProjection(value: AnswerRead): AnswerRead {
  const { occurrenceId, participantId, generation, revision, awaitingNewAnswer } = value;
  const answer = value.value;
  return {occurrenceId,participantId,generation,revision,awaitingNewAnswer,value:answer ? {
    status:answer.status,
    ...(answer.sharedNote === undefined ? {} : {sharedNote:answer.sharedNote}),
    ...(answer.arrivalAt === undefined ? {} : {arrivalAt:answer.arrivalAt}),
    ...(answer.departureAt === undefined ? {} : {departureAt:answer.departureAt}),
  } : null};
}
function rosterProjection(value: RosterRead): RosterRead {
  return {teamId:value.teamId,onDate:value.onDate,nextCursor:value.nextCursor,rows:value.rows.map(row=>({
    participantId:row.participantId,name:row.name,groupIds:[...row.groupIds],
    ...(row.dateOfBirth===undefined ? {} : {dateOfBirth:row.dateOfBirth}),
    ...(row.grade===undefined ? {} : {grade:row.grade}),
  }))};
}
function scheduleProjection(value: ScheduleRead): ScheduleRead {
  return {teamId:value.teamId,nextCursor:value.nextCursor,rows:value.rows.map(row=>({
    occurrenceId:row.occurrenceId,title:row.title,startsAt:row.startsAt,endsAt:row.endsAt,
    responseCounts:{target:row.responseCounts.target,answered:row.responseCounts.answered,
      unanswered:row.responseCounts.unanswered,plannedPresent:row.responseCounts.plannedPresent},
  }))};
}
function validPage(ids: string[], cursor: string | null, next: string | null): boolean {
  return ids.length <= 50 && ids.every(id => typeof id === 'string' && !!id.trim() && id !== cursor)
    && new Set(ids).size === ids.length
    && (next === null || (ids.length > 0 && next === ids.at(-1)));
}
function validRoster(value: RosterRead, query: RosterReadRequest): boolean {
  return value.teamId === query.teamId && value.onDate === query.onDate && validDate(value.onDate)
    && validPage(value.rows.map(row => row.participantId), query.cursor, value.nextCursor)
    && value.rows.every(row => !!row.name.trim() && Array.isArray(row.groupIds)
      && row.groupIds.every(id => typeof id === 'string' && !!id.trim())
      && (row.dateOfBirth === undefined || validDate(row.dateOfBirth))
      && (row.grade === undefined || validGeneration(row.grade)));
}
function validSchedule(value: ScheduleRead, query: ScheduleReadRequest): boolean {
  const start = Date.parse(query.from), end = Date.parse(query.until);
  return value.teamId === query.teamId && start < end
    && validPage(value.rows.map(row => row.occurrenceId), query.cursor, value.nextCursor)
    && value.rows.every(row=>{
      const {target,answered,unanswered,plannedPresent}=row.responseCounts;
      return [target,answered,unanswered,plannedPresent].every(validRevision)
        && target === answered + unanswered && plannedPresent <= answered
        && !!row.title.trim() && validInstant(row.startsAt)
        && Date.parse(row.startsAt) >= start && Date.parse(row.startsAt) < end
        && (row.endsAt===null || (validInstant(row.endsAt) && Date.parse(row.endsAt) > Date.parse(row.startsAt)));
    });
}

/** Data outcome integrity only. The source is supplied by the ordinary product server
 * after its existing legitimate access boundary. This module cannot select a source,
 * establish identity, authorize a request, or connect an unprepared database. */
export function ordinaryDataBoundary(source?: AttendanceDataSource) {
  async function read<T>(load: (s: AttendanceDataSource)=>Promise<T | null>, valid: (value:T)=>boolean, projection:(value:T)=>T): Promise<ReadResult<T>> {
    if (!source) return {state:'unavailable',message:unavailable};
    try {
      const value=await load(source);
      return value !== null && valid(value) ? {state:'ready',value:projection(value)} : {state:'unconfirmed',message:unconfirmed};
    } catch {
      return {state:'unconfirmed',message:unconfirmed};
    }
  }
  return {
    readRoster(query:RosterReadRequest):Promise<ReadResult<RosterRead>> {
      return read(s=>s.readRoster(query), value=>validRoster(value,query),rosterProjection);
    },
    async readSchedule(query:ScheduleReadRequest):Promise<ReadResult<ScheduleRead>> {
      const period = schedulePeriod(query);
      if (!period) return {state:'unconfirmed',message:unconfirmed};
      const normalized = {...query, ...period};
      return read(s=>s.readSchedule(normalized), value=>validSchedule(value,normalized),scheduleProjection);
    },
    readAnswer(query:AnswerDataKey):Promise<ReadResult<AnswerRead>> {
      return read(s=>s.readAnswer(query), value=>validAnswerRead(value,query),answerProjection);
    },
    async saveAnswer(command:AnswerSaveCommand):Promise<AnswerSaveResult> {
      if (!source) return {state:'rejected',message:unavailable};
      if (!validGeneration(command.generation) || !validRevision(command.expectedRevision) || !validAnswerValue(command.value)) {
        return {state:'rejected',message:invalid};
      }
      try {
        // Commit is a single ordinary business transaction supplied by the product source.
        // No retries or alternate persistence path. Verify via independent ordinary readback.
        const outcome=await source.commitAnswer(command);
        if (outcome.state==='unknown' || outcome.state==='rejected') return outcome;
        const key = {teamId:command.teamId,occurrenceId:command.occurrenceId,participantId:command.participantId};
        if (outcome.state==='conflict') {
          const current = await read(s => s.readAnswer(key), value => validAnswerRead(value, key), answerProjection);
          return current.state === 'ready' ? {state:'conflict', current:current.value} : {state:'conflict'};
        }
        if (outcome.state !== 'applied' && outcome.state !== 'unchanged') return {state:'unknown'};
        const expected=outcome.state==='applied' ? command.expectedRevision+1 : command.expectedRevision;
        if (outcome.revision !== expected) return {state:'unknown'};
        const observed=await source.readAnswer(key);
        if (!validAnswerRead(observed,command) || observed.generation!==command.generation
          || observed.revision!==outcome.revision || observed.awaitingNewAnswer
          || !sameAnswerValue(observed.value,command.value)) return {state:'unknown'};
        return {state:outcome.state==='applied' ? 'confirmed' : 'unchanged',value:answerProjection(observed)};
      } catch {
        return {state:'unknown'};
      }
    },
  };
}
