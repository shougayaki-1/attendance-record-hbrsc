import type { AnswerRead,ReadResult,ScheduleRead } from '@/lib/attendance-next/data-port';
import type { ProductScheduleRow } from '@/features/attendance-integration/product-schedule-display';
import type { HomeEventRow } from './home-display';
import {projectConfirmedAnswer} from './confirmed-answer-display';

/** Only convert rows of an explicitly supplied ordinary data result.
 * No source, access rules or data retrieval are implemented here. */
export function nextScheduleRows(result:ReadResult<ScheduleRead>):ProductScheduleRow[]|null {
  if(result.state!=='ready')return null;
  return result.value.rows.map(row=>({
    id:row.occurrenceId,team_id:result.value.teamId,title:row.title,start_at:row.startsAt,end_at:row.endsAt,
    location:null,teams:null,
    // responseCounts is an ordinary whole-occurrence aggregate, not personal myAttendance.
    responseSummary:row.responseCounts,
  }));
}
export function updateHomeConfirmedAnswer(rows:readonly HomeEventRow[],read:AnswerRead):HomeEventRow[] {
  const display=projectConfirmedAnswer(read);
  return rows.map(event=>{
    if(event.id!==read.occurrenceId||!event.rows.some(person=>person.id===read.participantId))return event;
    const next=event.rows.map(person=>person.id===read.participantId?{...person,status:display.status,note:display.note}:person);
    const answered=next.filter(person=>person.status!=='undecided').length;
    return {...event,rows:next,responseCount:{target:next.length,answered,unanswered:next.length-answered}};
  });
}
