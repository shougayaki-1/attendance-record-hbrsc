import {describe,expect,it} from 'vitest';
import type {AnswerRead} from '@/lib/attendance-next/data-port';
import {confirmAnswerDisplay,projectConfirmedAnswer} from './confirmed-answer-display';
const initial:AnswerRead={occurrenceId:'fictional-event',participantId:'fictional-person',generation:1,revision:0,value:null,awaitingNewAnswer:false};
const present={status:'present',note:'架空メモ'};
const matching:AnswerRead={...initial,revision:1,value:{status:'present',sharedNote:present.note}};
describe('ordinary confirmed response display',()=>{
 it('keeps void action on the legacy readback path',()=>expect(confirmAnswerDisplay(undefined,undefined,present)).toEqual({kind:'legacy'}));
 it('renders a coherent confirmed value, retaining no-op semantics',()=>{
   expect(confirmAnswerDisplay({state:'confirmed',value:matching},initial,present)).toMatchObject({kind:'confirmed',display:present});
   expect(confirmAnswerDisplay({state:'unchanged',value:matching},matching,present)).toMatchObject({kind:'confirmed',display:present});
 });
 it('never replaces display with an unrelated generation, an out-of-date result or unconfirmed status',()=>{
   expect(confirmAnswerDisplay({state:'confirmed',value:{...matching,generation:2}},initial,present).kind).toBe('readback');
   expect(confirmAnswerDisplay({state:'confirmed',value:{...matching,revision:0}},initial,present).kind).toBe('readback');
   expect(confirmAnswerDisplay({state:'confirmed',value:{...matching,value:{status:'absent'}}},initial,present).kind).toBe('readback');
   expect(confirmAnswerDisplay({state:'confirmed',value:matching},undefined,present).kind).toBe('readback');
   expect(confirmAnswerDisplay({state:'unchanged',value:matching},initial,present).kind).toBe('readback');
 });
 it('keeps conflict, unknown, rejection and re-answer pending distinct from saved',()=>{
   expect(confirmAnswerDisplay({state:'conflict',current:matching},initial,present).kind).toBe('readback');
   expect(confirmAnswerDisplay({state:'unknown'},initial,present).kind).toBe('readback');
   expect(confirmAnswerDisplay({state:'rejected',message:'架空'},initial,present).kind).toBe('readback');
   expect(confirmAnswerDisplay({state:'confirmed',value:{...matching,awaitingNewAnswer:true}},initial,present).kind).toBe('readback');
 });
 it('maps confirmed cancellation and early leave only for display',()=>{
   expect(projectConfirmedAnswer({...matching,value:{status:'early-leave',departureAt:'2027-01-01T00:00:00Z'}}).status).toBe('early_leave');
   expect(confirmAnswerDisplay({state:'confirmed',value:{...matching,revision:2,value:null}},matching,{status:'undecided',note:''})).toMatchObject({kind:'confirmed',display:{status:'undecided',note:''}});
 });
});
it('does not accept confirmed rows when there is no prior confirmed version',()=>{
 expect(confirmAnswerDisplay({state:'confirmed',value:matching},undefined,present).kind).toBe('readback');
});
