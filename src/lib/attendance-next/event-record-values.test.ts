import { describe, expect, it } from 'vitest';
import { recordedCounts, type FinalRecordValues } from './event-record-values';

const original: FinalRecordValues = {
  occurrenceId:'fixture-session',recordVersion:1,confirmedAt:'2027-01-07T00:00:00Z',
  targets:Array.from({length:6},(_,i)=>({participantId:'P'+(i+1),generation:1,
    participantName:'架空選手 '+(i+1),grade:i<4?4:3,groupIds:['練習']})),
  answers:[
    {participantId:'P1',targetGeneration:1,answerRevision:1,value:{status:'present'},awaitingNewAnswer:false},
    {participantId:'P2',targetGeneration:1,answerRevision:1,value:{status:'late',arrivalAt:'2027-01-07T00:30:00Z'},awaitingNewAnswer:false},
    {participantId:'P3',targetGeneration:1,answerRevision:1,value:{status:'absent'},awaitingNewAnswer:false},
    {participantId:'P4',targetGeneration:1,answerRevision:2,value:{status:'present'},awaitingNewAnswer:false},
  ],
};

describe('ordinary finalized record values',()=>{
  it('reports the fixed S15 baseline and an independent correction without modifying the old version',()=>{
    expect(recordedCounts(original)).toEqual({target:6,answered:4,unanswered:2,plannedPresent:3});
    const corrected:FinalRecordValues={...original,recordVersion:2,confirmedAt:'2027-01-09T01:00:00Z',
      answers:original.answers.map(a=>a.participantId==='P2'?{...a,answerRevision:2,value:{status:'absent'}}:a)};
    expect(recordedCounts(corrected)).toEqual({target:6,answered:4,unanswered:2,plannedPresent:2});
    expect(recordedCounts(original)).toEqual({target:6,answered:4,unanswered:2,plannedPresent:3});
    expect(original.answers[1]?.value.arrivalAt).toBe('2027-01-07T00:30:00Z');
  });
  it('counts a newly selected generation and a pending re-answer as different current-answer facts',()=>{
    const next:FinalRecordValues={
      ...original, recordVersion:2,
      targets:original.targets.map(t=>t.participantId==='P4'?{...t,generation:2}:t),
      answers:original.answers.filter(a=>a.participantId!=='P4').map(a=>
        a.participantId==='P1'?{...a,awaitingNewAnswer:true}:a),
    };
    expect(recordedCounts(next)).toEqual({target:6,answered:2,unanswered:4,plannedPresent:1});
  });
  it('does not silently represent another generation or duplicate row as the finalized result',()=>{
    expect(()=>recordedCounts({...original,targets:original.targets.map(t=>t.participantId==='P1'?{...t,generation:2}:t)})).toThrow();
    expect(()=>recordedCounts({...original,answers:[...original.answers,original.answers[0]!]})).toThrow();
  });
});
