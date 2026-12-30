import type { AnswerValue } from './event-record-values';
import type {
  AnswerDataKey, AnswerRead, AnswerSaveCommand, AnswerSaveResult, AttendanceDataSource,
  ReadResult, RosterRead, RosterReadRequest, ScheduleRead, ScheduleReadRequest,
} from './data-port';

const unavailable = '新しい出欠データの接続はまだ利用できません。';
const unconfirmed = '取得した結果を確認できません。';
const invalid = '回答内容を確認してください。';
const validRevision = (n: number) => Number.isSafeInteger(n) && n >= 0;
const validGeneration = (n: number) => Number.isSafeInteger(n) && n > 0;
const validInstant = (s: string) => Number.isFinite(Date.parse(s));
function validAnswerValue(value: AnswerValue): boolean {
  return ['present', 'absent', 'late', 'early-leave'].includes(value.status)
    && (value.sharedNote === undefined || typeof value.sharedNote === 'string')
    && (value.arrivalAt === undefined || validInstant(value.arrivalAt))
    && (value.departureAt === undefined || validInstant(value.departureAt));
}
function equalAnswer(a: AnswerValue | null, b: AnswerValue): boolean {
  return a !== null && a.status === b.status && a.sharedNote === b.sharedNote
    && a.arrivalAt === b.arrivalAt && a.departureAt === b.departureAt;
}
function validAnswerRead(value: AnswerRead | null, key: AnswerDataKey): value is AnswerRead {
  return value !== null && value.occurrenceId === key.occurrenceId && value.participantId === key.participantId
    && validGeneration(value.generation) && validRevision(value.revision)
    && typeof value.awaitingNewAnswer === 'boolean'
    && (value.value === null ? value.revision === 0 : value.revision > 0 && validAnswerValue(value.value));
}
function validRoster(value: RosterRead, query: RosterReadRequest): boolean {
  return value.teamId === query.teamId && value.onDate === query.onDate
    && new Set(value.rows.map(row=>row.participantId)).size === value.rows.length;
}
function validSchedule(value: ScheduleRead, query: ScheduleReadRequest): boolean {
  return value.teamId === query.teamId && new Set(value.rows.map(row=>row.occurrenceId)).size === value.rows.length
    && value.rows.every(row=>{
      const {target,answered,unanswered,plannedPresent}=row.responseCounts;
      return [target,answered,unanswered,plannedPresent].every(validRevision)
        && target === answered + unanswered && plannedPresent <= answered
        && validInstant(row.startsAt) && (row.endsAt===null || validInstant(row.endsAt));
    });
}

/** Data outcome integrity only. The source is supplied by the ordinary product server
 * after its existing legitimate access boundary. This module cannot select a source,
 * establish identity, authorize a request, or connect an unprepared database. */
export function ordinaryDataBoundary(source?: AttendanceDataSource) {
  async function read<T>(load: (s: AttendanceDataSource)=>Promise<T | null>, valid: (value:T)=>boolean): Promise<ReadResult<T>> {
    if (!source) return {state:'unavailable',message:unavailable};
    try {
      const value=await load(source);
      return value !== null && valid(value) ? {state:'ready',value} : {state:'unconfirmed',message:unconfirmed};
    } catch {
      return {state:'unconfirmed',message:unconfirmed};
    }
  }
  return {
    readRoster(query:RosterReadRequest):Promise<ReadResult<RosterRead>> {
      return read(s=>s.readRoster(query), value=>validRoster(value,query));
    },
    readSchedule(query:ScheduleReadRequest):Promise<ReadResult<ScheduleRead>> {
      return read(s=>s.readSchedule(query), value=>validSchedule(value,query));
    },
    readAnswer(query:AnswerDataKey):Promise<ReadResult<AnswerRead>> {
      return read(s=>s.readAnswer(query), value=>validAnswerRead(value,query));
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
        if (outcome.state==='conflict') {
          const current=await source.readAnswer(command);
          return {state:'conflict', ...(validAnswerRead(current,command) ? {current} : {})};
        }
        const expected=outcome.state==='applied' ? command.expectedRevision+1 : command.expectedRevision;
        if (outcome.revision !== expected) return {state:'unknown'};
        const observed=await source.readAnswer(command);
        if (!validAnswerRead(observed,command) || observed.generation!==command.generation
          || observed.revision!==outcome.revision || observed.awaitingNewAnswer
          || !equalAnswer(observed.value,command.value)) return {state:'unknown'};
        return {state:outcome.state==='applied' ? 'confirmed' : 'unchanged',value:observed};
      } catch {
        return {state:'unknown'};
      }
    },
  };
}
