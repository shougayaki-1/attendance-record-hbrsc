import type { AnswerRead, RosterRead, ScheduleRead } from './data-port';
import type { PlannedStatus } from './event-record-values';

/** Rows supplied by a prepared ordinary product read. No account or access data. */
export interface DatedRosterDbRow {
  participant_id:string; name:string; date_of_birth:string|null;
  grade:number|null; group_ids:string[];
}
export interface ScheduleDbRow {
  occurrence_id:string; title:string; starts_at:string; ends_at:string|null;
  target_count:number; answered_count:number; unanswered_count:number; planned_present_count:number;
}
export interface AnswerDbRow {
  occurrence_id:string; participant_id:string; generation:number;
  response_revision:number; status:PlannedStatus|null; awaiting_new_answer:boolean;
  shared_note:string|null; arrival_at:string|null; departure_at:string|null;
}
export function rosterRowsToRead(teamId:string,onDate:string,rows:readonly DatedRosterDbRow[],limit:number):RosterRead {
  return {teamId,onDate,rows:rows.slice(0,limit).map(row=>({participantId:row.participant_id,name:row.name,
    ...(row.date_of_birth===null?{}:{dateOfBirth:row.date_of_birth}),...(row.grade===null?{}:{grade:row.grade}),groupIds:[...row.group_ids]})),
    nextCursor:rows.length>limit?rows[limit-1]?.participant_id??null:null};
}
export function scheduleRowsToRead(teamId:string,rows:readonly ScheduleDbRow[],limit:number):ScheduleRead {
  return {teamId,rows:rows.slice(0,limit).map(row=>({occurrenceId:row.occurrence_id,title:row.title,startsAt:row.starts_at,endsAt:row.ends_at,
    responseCounts:{target:row.target_count,answered:row.answered_count,unanswered:row.unanswered_count,plannedPresent:row.planned_present_count}})),
    nextCursor:rows.length>limit?rows[limit-1]?.occurrence_id??null:null};
}
export function answerRowToRead(row:AnswerDbRow):AnswerRead {
  return {occurrenceId:row.occurrence_id,participantId:row.participant_id,generation:row.generation,revision:row.response_revision,
    awaitingNewAnswer:row.awaiting_new_answer,
    value:row.status===null?null:{status:row.status,
      ...(row.shared_note===null?{}:{sharedNote:row.shared_note}),...(row.arrival_at===null?{}:{arrivalAt:row.arrival_at}),
      ...(row.departure_at===null?{}:{departureAt:row.departure_at})}};
}
