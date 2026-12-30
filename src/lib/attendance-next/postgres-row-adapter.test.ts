import { describe, expect, it } from 'vitest';
import { answerRowToRead, rosterRowsToRead, scheduleRowsToRead } from './postgres-row-adapter';
import type { DatedRosterDbRow, ScheduleDbRow } from './postgres-row-adapter';

describe('ordinary PostgreSQL read-row projection',()=>{
  it('projects a bounded roster from already supplied rows and retains its next cursor',()=>{
    const rows:DatedRosterDbRow[]=Array.from({length:51},(_,i)=>({participant_id:`P${i}`,name:'架空選手',date_of_birth:null,grade:null,group_ids:[]}));
    const page=rosterRowsToRead('T','2027-01-07',rows,50);
    expect(page.rows).toHaveLength(50);expect(page.nextCursor).toBe('P49');
    expect(page.rows[0]).toEqual({participantId:'P0',name:'架空選手',groupIds:[]});
    expect(rosterRowsToRead('T','2027-01-07',rows.slice(0,50),50).nextCursor).toBeNull();
    expect(rosterRowsToRead('T','2027-01-07',[],50).rows).toEqual([]);
  });
  it('retains exactly the supplied schedule counter values, date and cursor',()=>{
    const rows:ScheduleDbRow[]=[{occurrence_id:'E1',title:'練習',starts_at:'2027-01-07T09:00:00+09:00',ends_at:null,
      target_count:10,answered_count:3,unanswered_count:7,planned_present_count:2}];
    expect(scheduleRowsToRead('T',rows,50)).toEqual({teamId:'T',nextCursor:null,rows:[{occurrenceId:'E1',title:'練習',startsAt:rows[0]!.starts_at,endsAt:null,responseCounts:{target:10,answered:3,unanswered:7,plannedPresent:2}}]});
  });
  it('represents an explicitly supplied no-answer row without inventing a response',()=>{
    expect(answerRowToRead({occurrence_id:'E1',participant_id:'P1',generation:2,response_revision:0,status:null,awaiting_new_answer:false,
      shared_note:null,arrival_at:null,departure_at:null})).toEqual({occurrenceId:'E1',participantId:'P1',generation:2,revision:0,value:null,awaitingNewAnswer:false});
  });
  it('preserves status, timing, note and response revision of the provided value',()=>{
    const read=answerRowToRead({occurrence_id:'E1',participant_id:'P1',generation:1,response_revision:3,status:'late',awaiting_new_answer:false,
      shared_note:'架空備考',arrival_at:'2027-01-07T09:10:00+09:00',departure_at:null});
    expect(read).toEqual({occurrenceId:'E1',participantId:'P1',generation:1,revision:3,awaitingNewAnswer:false,
      value:{status:'late',sharedNote:'架空備考',arrivalAt:'2027-01-07T09:10:00+09:00'}});
  });
});
