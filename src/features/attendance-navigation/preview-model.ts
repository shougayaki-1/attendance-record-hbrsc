/** UI view-model for the isolated multi-team sample, not an access-control implementation. */
import { previewSeed } from './fixture';
import type { Occurrence, Participant, Response, ResponseStatus } from '../../lib/attendance-web/contracts';
export const previewDate='2027-01-07';
export type PreviewSeed=typeof previewSeed;
export type PreviewOccurrenceView={ occurrence:Occurrence; teamName:string; mine:{participant:Participant;response?:Response}[]; review?:{participant:Participant;response?:Response}[] };
export function previewViews(seed:PreviewSeed,responses:Response[]):PreviewOccurrenceView[]{
  return seed.occurrences.map(occurrence=>{
    const participants=seed.occurrenceParticipants.filter(s=>s.occurrenceId===occurrence.id&&s.state==='active').map(s=>seed.participants.find(p=>p.id===s.participantId&&p.teamId===occurrence.teamId)).filter((p):p is Participant=>!!p);
    const row=(p:Participant)=>({participant:p,response:responses.find(r=>r.occurrenceId===occurrence.id&&r.participantId===p.id&&r.teamId===p.teamId)});
    return {occurrence,teamName:seed.teams.find(t=>t.id===occurrence.teamId)?.name??'',mine:participants.filter(p=>seed.links.some(l=>l.accountId===seed.accounts[0]?.id&&l.participantId===p.id&&l.teamId===p.teamId&&l.status==='active')).map(row),review:seed.staff.some(s=>s.accountId===seed.accounts[0]?.id&&s.teamId===occurrence.teamId&&s.duties.includes('attendance-review'))?participants.map(row):undefined};
  });
}
export function pendingViews(views:PreviewOccurrenceView[]){return views.filter(v=>v.mine.some(r=>!r.response));}
export function visibleViews(views:PreviewOccurrenceView[],team:string,date:string){return views.filter(v=>(team==='all'||v.occurrence.teamId===team)&&v.occurrence.startsAt.slice(0,10)===date);}
export function previewCounts(view:PreviewOccurrenceView){const rows=view.review;return rows?{target:rows.length,answered:rows.filter(r=>r.response).length,unanswered:rows.filter(r=>!r.response).length,plannedPresent:rows.filter(r=>r.response&&r.response.status!=='absent').length}:null;}
export function previewAnswer(responses:Response[],view:PreviewOccurrenceView,participantId:string,status:ResponseStatus):Response[]{
  const row=view.mine.find(r=>r.participant.id===participantId);if(!row)return responses;
  const value:Response={teamId:view.occurrence.teamId,occurrenceId:view.occurrence.id,participantId,status,revision:(row.response?.revision??0)+1,updatedAt:'2026-12-30T00:00:00Z'};
  return [...responses.filter(r=>!(r.teamId===value.teamId&&r.occurrenceId===value.occurrenceId&&r.participantId===value.participantId)),value];
}
