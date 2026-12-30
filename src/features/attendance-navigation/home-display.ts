import type { EventWithTeam } from '@/types/app';
import { ATTENDANCE_LABELS, ATTENDANCE_STATUS } from '@/lib/constants';
import { formatJst, shouldHideTime } from '@/lib/date-utils';
import { mergeDisplayRows } from './presentation';

/** Presentation-only DTO; computed from the ordinary caller's already-selected rows.
 * No visibility decision, request to a protected source, or persistence belongs here.
 */
export type HomeCandidate = Pick<EventWithTeam,'id'|'team_id'|'title'|'start_at'|'end_at'|'location'|'response_deadline'|'allow_late_answer'|'scheduled_at'|'target_grad_years'|'target_group_ids'|'attendances'> & { teams: Pick<NonNullable<EventWithTeam['teams']>, 'name'> | null };
export interface HomeParticipant {
  id:string; name:string; team_id:string;
  graduation_year?:number|null; group_members?:{group_id:string}[]|null;
}
/** Projection columns for the existing Home query; no change to event selection. */
export const HOME_EVENT_COLUMNS = 'id, team_id, title, start_at, end_at, location, response_deadline, allow_late_answer, scheduled_at, target_grad_years, target_group_ids, teams(name)' as const;
export const HOME_EVENT_WITH_ANSWERS = `${HOME_EVENT_COLUMNS}, attendances(status, note, member_id)` as const;
/** Only participants already supplied to this display need response rows. */
export function homeResponseMemberIds(participants: readonly Pick<HomeParticipant,'id'>[]): string[] {
  return [...new Set(participants.map(participant => participant.id))];
}
export interface HomeAnswerRow {id:string;name:string;status:string;note:string;responseOpen?:boolean}
export interface HomeEventRow {
  id:string; teamId:string; title:string; startAt:string; dateLabel:string; teamName:string|null;
  location:string|null; creating:boolean; responseOpen:boolean; rows:HomeAnswerRow[];
  responseCount:{target:number;answered:number;unanswered:number;unconfirmed?:number;openUnanswered?:number};
}
export function projectHomeEvent(event:HomeCandidate, suppliedParticipants:readonly HomeParticipant[], now:Date):HomeEventRow {
  const creating=event.id.startsWith('temp-');
  const responseOpen=(!event.response_deadline||new Date(event.response_deadline)>=now||Boolean(event.allow_late_answer))
    &&(!event.scheduled_at||new Date(event.scheduled_at)<=now);
  // Preserve the existing product's target rule exactly; only the result's display shape is reduced.
  const targetParticipants=creating?[]:suppliedParticipants.filter(child=>{
    if(child.team_id!==event.team_id)return false;
    if(!event.target_grad_years?.length&&!event.target_group_ids?.length)return true;
    return Boolean(event.target_grad_years?.includes(child.graduation_year||0)||child.group_members?.some(gm=>event.target_group_ids?.includes(gm.group_id)));
  });
  const rows=targetParticipants.map(child=>{
    const response=event.attendances?.find(a=>a.member_id===child.id);
    return {id:child.id,name:child.name,status:response?.status||ATTENDANCE_STATUS.UNDECIDED,note:response?.note||''};
  });
  const answered=rows.filter(row=>row.status!==ATTENDANCE_STATUS.UNDECIDED).length;
  return {
    id:event.id,teamId:event.team_id,title:event.title,startAt:event.start_at,dateLabel:formatJst(event.start_at,'M/d(E)')+
      (!shouldHideTime(event.start_at,event.end_at)?' '+formatJst(event.start_at,'HH:mm'):''),
    teamName:event.teams?.name??null,location:event.location??null,creating,responseOpen,rows,
    responseCount:{target:rows.length,answered,unanswered:rows.length-answered},
  };
}
export const homeEventKey = (row: HomeEventRow) => JSON.stringify([row.teamId, row.id]);
export function splitHomeRows(initial:readonly HomeEventRow[], transient:readonly HomeEventRow[] = []) {
  const events=mergeDisplayRows(transient,initial,homeEventKey).sort((a,b)=>Date.parse(a.startAt)-Date.parse(b.startAt)||a.id.localeCompare(b.id));
  const remaining = (row: HomeEventRow) => row.responseCount.openUnanswered ?? row.responseCount.unanswered;
  const pending=events.filter(event=>!event.creating&&event.responseOpen&&
    (remaining(event)>0 || !!event.responseCount.unconfirmed));
  const pendingRows=new Set(pending);
  const upcoming=events.filter(event=>!pendingRows.has(event));
  return {events,pending,upcoming,pendingCount:pending.reduce((total,row)=>total+remaining(row),0)};
}
export function homeAnswerLabel(row:HomeAnswerRow, responseOpen:boolean) {
  if(row.status===ATTENDANCE_STATUS.UNDECIDED&&!responseOpen)return '回答受付外';
  return ATTENDANCE_LABELS[row.status]??'未回答';
}
