import {describe,expect,it} from 'vitest';
import {draftFromRead,formValue,nextAnswerCommand,verifiedNextAnswer,type NextAnswerDraft} from './next-answer-form';
import type {AnswerRead} from '@/lib/attendance-next/data-port';
const key={teamId:'fictional-team',occurrenceId:'fictional-event',participantId:'fictional-person'};
const confirmed:AnswerRead={occurrenceId:key.occurrenceId,participantId:key.participantId,generation:1,revision:3,value:{status:'present',sharedNote:'架空備考'},awaitingNewAnswer:false};
describe('ordinary form wiring for supplied next-source values',()=>{
 it('converts local late/early time to the typed value, retaining existing status and note',()=>{
   const draft=draftFromRead(confirmed);
   expect(draft.note).toBe('架空備考');
   expect(formValue({...draft,status:'late',arrivalLocal:'2027-01-07T09:15'})).toEqual({status:'late',sharedNote:'架空備考',arrivalAt:'2027-01-07T00:15:00.000Z'});
   expect(formValue({...draft,status:'early-leave',departureLocal:'2027-01-07T11:00'})).toEqual({status:'early-leave',sharedNote:'架空備考',departureAt:'2027-01-07T02:00:00.000Z'});
   expect(formValue({...draft,status:'late',arrivalLocal:''})).toBeNull();
   expect(formValue({...draft,status:'late',arrivalLocal:'2027-02-30T09:15'})).toBeNull();
 });
 it('leaves the existing cancellation semantics outside the new command contract',()=>{
   const draft:NextAnswerDraft={...draftFromRead(confirmed),status:null};
   expect(nextAnswerCommand(key,confirmed,draft)).toBeNull();
 });
 it('keeps confirmed, unchanged and unconfirmed results distinct',()=>{
   const command=nextAnswerCommand(key,confirmed,{...draftFromRead(confirmed),status:'absent'})!;
   expect(command.expectedRevision).toBe(3);
   expect(verifiedNextAnswer({state:'confirmed',value:{...confirmed,revision:4,value:command.value}},confirmed,command)?.value?.status).toBe('absent');
   expect(verifiedNextAnswer({state:'unknown'},confirmed,command)).toBeNull();
   expect(verifiedNextAnswer({state:'confirmed',value:{...confirmed,revision:4,value:confirmed.value}},confirmed,command)).toBeNull();
   expect(verifiedNextAnswer({state:'conflict'},confirmed,command)).toBeNull();
 });
});
