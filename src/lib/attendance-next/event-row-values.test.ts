import {describe,it,expect} from 'vitest';
import {currentCountsFromRows, finalCountsFromRows, finalRecordFromRows, type CurrentSelectionData, type FinalSelectionData} from './event-row-values';

const targetHistory:FinalSelectionData['targetHistory']=[
  {participantId:'P1',generation:1,historySequence:1,state:'active',participantName:'当時の選手1',grade:4,groupIds:['A']},
  {participantId:'P1',generation:2,historySequence:2,state:'active',participantName:'現在の選手1',grade:5,groupIds:['B']},
  {participantId:'P2',generation:1,historySequence:1,state:'active',participantName:'当時の選手2',groupIds:[]},
];
const answerHistory:FinalSelectionData['answerHistory']=[
  {participantId:'P1',generation:1,responseRevision:1,historySequence:1,recordedAt:'2027-01-01T00:00Z',reason:'answer',value:{status:'late',arrivalAt:'2027-01-07T00:30Z'}},
  {participantId:'P1',generation:1,responseRevision:1,historySequence:2,recordedAt:'2027-01-02T00:00Z',reason:'excluded',value:{status:'late',arrivalAt:'2027-01-07T00:30Z'}},
  {participantId:'P1',generation:1,responseRevision:2,historySequence:3,recordedAt:'2027-01-08T00:00Z',reason:'correction',value:{status:'absent'}},
];
const original:FinalSelectionData={occurrenceId:'fixture',recordVersion:1,confirmedAt:'2027-01-07T00:00Z',
  recordParticipants:[
    {participantId:'P1',targetHistorySequence:1,answerHistorySequence:1},
    {participantId:'P2',targetHistorySequence:1,answerHistorySequence:null},
  ],targetHistory,answerHistory};
const current:CurrentSelectionData={occurrenceId:'upcoming',occurrenceRevision:7,
  targets:[
    {participantId:'P1',generation:2,state:'active'},
    {participantId:'P2',generation:1,state:'active'},
    {participantId:'P3',generation:1,state:'excluded'},
    {participantId:'P4',generation:1,state:'active'},
  ],
  answers:[{participantId:'P2',generation:1,responseRevision:1,value:{status:'present'}},
    {participantId:'P4',generation:1,responseRevision:1,value:{status:'late'}}],
  reanswers:[{participantId:'P4',generation:1}],
};
describe('ordinary persisted row-value conversion',()=>{
  it('uses exact historical target and immutable response revision, not the latest history or roster',()=>{
    expect(finalRecordFromRows({state:'provided',value:original})).toMatchObject({state:'available',value:{
      recordVersion:1,targets:[{participantName:'当時の選手1',groupIds:['A']},{participantName:'当時の選手2'}],
      answers:[{answerRevision:1,value:{status:'late',arrivalAt:'2027-01-07T00:30Z'}}],
    }});
    expect(finalCountsFromRows({state:'provided',value:original})).toEqual({state:'available',value:{target:2,answered:1,unanswered:1,plannedPresent:1}});
    const corrected={...original,recordVersion:2,recordParticipants:original.recordParticipants.map(r=>r.participantId==='P1'?{...r,answerHistorySequence:3}:r)};
    expect(finalCountsFromRows({state:'provided',value:corrected})).toEqual({state:'available',value:{target:2,answered:1,unanswered:1,plannedPresent:0}});
  });
  it('keeps not-loaded, confirmed empty and inconsistent apart',()=>{
    expect(finalCountsFromRows({state:'not-loaded'})).toEqual({state:'unconfirmed',reason:'not-loaded'});
    expect(finalCountsFromRows({state:'unavailable'})).toEqual({state:'unconfirmed',reason:'unavailable'});
    expect(finalCountsFromRows({state:'provided',value:{...original,recordParticipants:[]}})).toEqual({state:'available',value:{target:0,answered:0,unanswered:0,plannedPresent:0}});
    expect(finalCountsFromRows({state:'provided',value:{...original,answerHistory:[]}})).toEqual({state:'unconfirmed',reason:'inconsistent'});
    expect(finalCountsFromRows({state:'provided',value:{...original,targetHistory:targetHistory.slice(1)}})).toEqual({state:'unconfirmed',reason:'inconsistent'});
  });
  it('does not aggregate a newly substituted target with the former answer generation',()=>{
    const wrong={...original,recordParticipants:original.recordParticipants.map(r=>r.participantId==='P1'?{...r,targetHistorySequence:2}:r)};
    expect(finalCountsFromRows({state:'provided',value:wrong})).toEqual({state:'unconfirmed',reason:'inconsistent'});
  });
  it('keeps currently excluded, unanswered, and pending re-answer distinct from recorded history',()=>{
    expect(currentCountsFromRows({state:'provided',value:current})).toEqual({state:'available',value:{target:3,answered:1,plannedPresent:1,unanswered:2}});
    const completed={...current,reanswers:[]};
    expect(currentCountsFromRows({state:'provided',value:completed})).toEqual({state:'available',value:{target:3,answered:2,plannedPresent:2,unanswered:1}});
    expect(currentCountsFromRows({state:'not-loaded'})).toEqual({state:'unconfirmed',reason:'not-loaded'});
  });
  it('requires consistent supplied ordinary row generation and a unique current response',()=>{
    expect(currentCountsFromRows({state:'provided',value:{...current,answers:[...current.answers,current.answers[0]!]}})).toEqual({state:'unconfirmed',reason:'inconsistent'});
    expect(currentCountsFromRows({state:'provided',value:{...current,answers:[...current.answers,{participantId:'P1',generation:1,responseRevision:1,value:{status:'present'}}]}})).toEqual({state:'unconfirmed',reason:'inconsistent'});
  });
});
