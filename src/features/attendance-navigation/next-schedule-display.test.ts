import {describe,expect,it} from 'vitest';
import type {ScheduleRead} from '@/lib/attendance-next/data-port';
import {nextScheduleRows,projectNextHome} from './next-schedule-display';
import type { NextAnswerBinding } from './next-answer-form';
import type {HomeEventRow} from './home-display';
describe('ordinary product consumers for supplied next-model values',()=>{
 it('does not mistake a whole-occurrence aggregate for personal answers or unknown for empty',()=>{
   const read:ScheduleRead={teamId:'fixture',nextCursor:'next',rows:[{occurrenceId:'e',title:'架空',startsAt:'2027-01-07T00:00:00Z',endsAt:null,responseCounts:{target:30,answered:5,unanswered:25,plannedPresent:4}}]};
   const row=nextScheduleRows({state:'ready',value:read})?.[0];
   expect(row?.responseSummary?.answered).toBe(5);
   expect(row?.myAttendance).toBeUndefined();
   expect(nextScheduleRows({state:'unavailable',message:'未接続'})).toBeNull();
 });
 it('updates the personal row and local home count only when supplied a confirmed matching answer',()=>{
   const event:HomeEventRow={id:'e',teamId:'T',title:'架空',startAt:'2027-01-07T00:00:00Z',dateLabel:'1/7',teamName:'架空',location:null,creating:false,responseOpen:true,
      rows:[{id:'p',name:'架空選手',status:'undecided',note:''}],responseCount:{target:1,answered:0,unanswered:1}};
   const answer={occurrenceId:'e',participantId:'p',generation:1,revision:1,value:{status:'present' as const},awaitingNewAnswer:false};
   const binding: NextAnswerBinding = {
     key: {teamId:'T', occurrenceId:'e', participantId:'p'}, initial: {state:'ready', value:answer},
     save: async () => ({state:'unknown'}), read: async () => ({state:'ready', value:answer}),
   };
   const projected = projectNextHome([event, {...event,teamId:'T2'}], [binding], new Map());
   expect(projected.events[0]?.responseCount).toEqual({target:1,answered:1,unanswered:0,unconfirmed:0,openUnanswered:0});
   expect(projected.events[1]?.responseCount).toEqual({target:1,answered:0,unanswered:0,unconfirmed:1,openUnanswered:0});
   expect(event.responseCount.answered).toBe(0);
 });
});
