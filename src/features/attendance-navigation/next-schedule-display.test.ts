import {describe,expect,it} from 'vitest';
import type {ScheduleRead} from '@/lib/attendance-next/data-port';
import {nextScheduleRows,updateHomeConfirmedAnswer} from './next-schedule-display';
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
   const event:HomeEventRow={id:'e',title:'架空',startAt:'2027-01-07T00:00:00Z',dateLabel:'1/7',teamName:'架空',location:null,creating:false,responseOpen:true,
      rows:[{id:'p',name:'架空選手',status:'undecided',note:''}],responseCount:{target:1,answered:0,unanswered:1}};
   const answer={occurrenceId:'e',participantId:'p',generation:1,revision:1,value:{status:'present' as const},awaitingNewAnswer:false};
   expect(updateHomeConfirmedAnswer([event],answer)[0]?.responseCount).toEqual({target:1,answered:1,unanswered:0});
   expect(updateHomeConfirmedAnswer([event],{...answer,participantId:'unrelated'})[0]).toBe(event);
 });
});
