import {describe,it,expect} from 'vitest';
import type {AnswerSaveCommand} from './data-port';
import {currentCountsFromRows,finalCountsFromRows} from './event-row-values';
import {planAnswerCommit,planTargetSet,planFinalAnswerCorrection,finalSnapshot,currentSelection,readPlannedAnswer,type EventBusinessState,type TargetSelection} from './event-persistence-values';

const before='2027-01-01T00:00:00Z',deadline='2027-01-02T00:00:00Z',start='2027-01-07T00:00:00Z';
function blank():EventBusinessState{return {occurrence:{teamId:'fixture-team',id:'fixture',title:'架空予定',publishedAt:before,targetPlan:{mode:'all'},revision:1,state:'published',startsAt:start,endsAt:'2027-01-07T02:00:00Z',deadlineAt:deadline,latePolicy:'first-until-start',targetMode:'dynamic'},
 targets:[],targetHistory:[],answers:[],answerHistory:[],reanswers:[]};}
const people:TargetSelection[]=[{participantId:'P1',participantName:'架空1',grade:4,groupIds:['A']},
 {participantId:'P2',participantName:'架空2',grade:3,groupIds:['B']}];
const cmd=(patch:Partial<AnswerSaveCommand>={}):AnswerSaveCommand=>({teamId:'fixture-team',occurrenceId:'fixture',participantId:'P1',
 generation:1,expectedRevision:0,value:{status:'present'},...patch});
function next<T>(plan:{state:string;next?:T}):T{if(plan.state!=='write-required'||!plan.next)throw new Error('write plan expected');return plan.next;}
function base(){return next(planTargetSet(blank(),people,before));}
describe('ordinary event transaction value plans',()=>{
  it('plans a current answer and the matching history in one unit without reporting commit',()=>{
    const initial=base();
    const plan=planAnswerCommit(cmd(),initial,before);
    expect(plan).toMatchObject({state:'write-required',expectedOutcome:{state:'applied',revision:1}});
    const saved=next(plan);
    expect(readPlannedAnswer(saved,'P1')).toMatchObject({value:{status:'present'},revision:1,generation:1});
    expect(saved.answerHistory).toMatchObject([{participantId:'P1',historySequence:1,responseRevision:1,reason:'answer'}]);
    expect(initial.answers).toHaveLength(0);
    expect(planAnswerCommit(cmd({expectedRevision:1}),saved,before)).toEqual({state:'unchanged',expectedOutcome:{state:'unchanged',revision:1}});
    expect(planAnswerCommit(cmd(),saved,before)).toEqual({state:'conflict'});
  });
  it('rejoining after deadline allows first response for the new target generation, retaining old history',()=>{
    const first=next(planAnswerCommit(cmd(),base(),before));
    const removed=next(planTargetSet(first,[people[1]!],'2027-01-03T00:00:00Z'));
    expect(removed.answers).toHaveLength(0);
    expect(removed.answerHistory.map(r=>[r.generation,r.responseRevision,r.historySequence,r.reason])).toEqual([[1,1,1,'answer'],[1,1,2,'excluded']]);
    const joined=next(planTargetSet(removed,people,'2027-01-04T00:00:00Z'));
    expect(readPlannedAnswer(joined,'P1')).toMatchObject({value:null,revision:0,generation:2});
    expect(planAnswerCommit(cmd(),joined,'2027-01-04T00:00:00Z')).toEqual({state:'conflict'});
    const saved=next(planAnswerCommit(cmd({generation:2}),joined,'2027-01-04T00:00:00Z'));
    expect(saved.answerHistory.map(r=>[r.generation,r.responseRevision,r.historySequence,r.reason])).toEqual([[1,1,1,'answer'],[1,1,2,'excluded'],[2,1,3,'answer']]);
    expect(currentCountsFromRows({state:'provided',value:currentSelection(saved)})).toEqual({state:'available',value:{target:2,answered:1,unanswered:1,plannedPresent:1}});
  });
  it('does not extend existing or strict-deadline responses; a confirmed answer is required before count changes',()=>{
    const first=next(planAnswerCommit(cmd(),base(),before));
    expect(planAnswerCommit(cmd({expectedRevision:1,value:{status:'absent'}}),first,deadline).state).toBe('rejected');
    const strict={...blank(),occurrence:{...blank().occurrence,latePolicy:'strict' as const}};
    const added=next(planTargetSet(strict,people,'2027-01-03T00:00:00Z'));
    expect(planAnswerCommit(cmd(),added,'2027-01-03T00:00:00Z').state).toBe('rejected');
    expect(planAnswerCommit(cmd({value:{status:'late',arrivalAt:'2027-01-07T00:05:00Z'}}),base(),before).state).toBe('write-required');
  });
  it('never changes fixed target sets automatically and checks capacity on explicit selection',()=>{
    const state=blank(),fixed={...state,occurrence:{...state.occurrence,targetMode:'fixed' as const,capacity:1}};
    expect(planTargetSet(fixed,people,before)).toEqual({state:'unchanged'});
    expect(planTargetSet(fixed,people,before,true).state).toBe('rejected');
    const selected=next(planTargetSet(fixed,[people[0]!],before,true));
    expect(selected.targets).toHaveLength(1);
  });
  it('creates exact snapshot references, preserves earlier labels and a pending re-answer is not counted',()=>{
    const first=next(planAnswerCommit(cmd(),base(),before));
    const updated=next(planTargetSet(first,[{...people[0]!,participantName:'開催前訂正'},people[1]!],before));
    const pending={...updated,reanswers:[{participantId:'P1',generation:1}]};
    const historical=next(finalSnapshot(pending,1,start));
    expect(historical.recordParticipants[0]).toEqual({participantId:'P1',targetHistorySequence:2,answerHistorySequence:null});
    expect(finalCountsFromRows({state:'provided',value:historical})).toEqual({state:'available',value:{target:2,answered:0,unanswered:2,plannedPresent:0}});
    expect(pending.answerHistory).toHaveLength(1);
    expect(finalSnapshot(first,1,before).state).toBe('rejected');
  });
  it('creates a new explicit correction and retains the original snapshot and reason',()=>{
    const first=next(planAnswerCommit(cmd(),base(),before));
    const finalized={...first,occurrence:{...first.occurrence,state:'finalized' as const}};
    const old=next(finalSnapshot(finalized,1,start));
    const corrected=next(planFinalAnswerCorrection(finalized,'P1',{status:'absent'},'架空訂正','2027-01-08T00:00:00Z'));
    const latest=next(finalSnapshot(corrected,2,'2027-01-08T00:00:00Z'));
    expect(corrected.answerHistory.at(-1)).toMatchObject({reason:'correction',correctionReason:'架空訂正',responseRevision:2});
    expect(finalCountsFromRows({state:'provided',value:old})).toEqual({state:'available',value:{target:2,answered:1,unanswered:1,plannedPresent:1}});
    expect(finalCountsFromRows({state:'provided',value:latest})).toEqual({state:'available',value:{target:2,answered:1,unanswered:1,plannedPresent:0}});
  });
});

describe('ordinary consistency across reads, changes and snapshots', () => {
  it.each(['answer', 'reanswer', 'duplicate'] as const)('does not use a stale or repeated %s', (problem) => {
    const first = next(planAnswerCommit(cmd(), base(), before));
    const bad = {
      ...first,
      answers: problem === 'answer' ? first.answers.map(row => ({ ...row, generation: 2 }))
        : problem === 'duplicate' ? [...first.answers, ...first.answers] : first.answers,
      reanswers: problem === 'reanswer' ? [{ participantId: 'P1', generation: 2 }] : [],
    };
    expect(readPlannedAnswer(bad, 'P1')).toBeNull();
    expect(planAnswerCommit(cmd({ expectedRevision: 1 }), bad, before).state).toBe('rejected');
    expect(planTargetSet(bad, [], before).state).toBe('rejected');
    expect(finalSnapshot(bad, 1, start).state).toBe('rejected');
    const done = { ...bad, occurrence: { ...bad.occurrence, state: 'finalized' as const } };
    expect(planFinalAnswerCorrection(done, 'P1', { status: 'absent' }, '架空変更', start).state).toBe('rejected');
  });

  it('removes a grade once and snapshots the resulting unknown grade', () => {
    const first = base();
    const noGrade = [{ participantId: 'P1', participantName: '架空1', groupIds: ['A'] }, people[1]!];
    const changed = next(planTargetSet(first, noGrade, before));
    expect(changed.targets[0]?.grade).toBeUndefined();
    expect(first.targets[0]?.grade).toBe(4);
    expect(planTargetSet(changed, noGrade, before)).toEqual({ state: 'unchanged' });
    expect(planTargetSet(changed, [{ ...noGrade[0]!, grade: null }, people[1]!], before).state).toBe('unchanged');
    expect(next(finalSnapshot(changed, 1, start)).recordParticipants[0]?.targetHistorySequence).toBe(2);
  });

  it('does not create an answer revision just because a timestamp is written in JST', () => {
    const late = cmd({ value: { status: 'late', arrivalAt: '2027-01-07T00:10:00.000Z' } });
    const first = next(planAnswerCommit(late, base(), before));
    const repeat = { ...late, expectedRevision: 1, value: { ...late.value, arrivalAt: '2027-01-07T09:10:00+09:00' } };
    expect(planAnswerCommit(repeat, first, before).state).toBe('unchanged');
    expect(first.answerHistory).toHaveLength(1);
  });

  it('does not plan a write with an invalid date, a different team or an invalid event window', () => {
    const initial = base();
    expect(planAnswerCommit(cmd({ teamId: 'T2' }), initial, before).state).toBe('rejected');
    for (const startsAt of ['2027-01-07T00:00:00', '2027-02-30T00:00:00Z', 'invalid']) {
      const broken = { ...initial, occurrence: { ...initial.occurrence, startsAt } };
      expect(planAnswerCommit(cmd(), broken, before).state).toBe('rejected');
      expect(finalSnapshot(broken, 1, start).state).toBe('rejected');
    }
  });

  it('does not finalize by falling back to an older matching history row', () => {
    const saved = next(planAnswerCommit(cmd(), base(), before));
    const changed = next(planAnswerCommit(cmd({ expectedRevision: 1, value: { status: 'absent' } }), saved, before));
    expect(finalSnapshot({ ...changed, answers: saved.answers }, 1, start).state).toBe('rejected');
    expect(finalSnapshot({ ...changed, targetHistory: [...changed.targetHistory, changed.targetHistory[0]!] }, 1, start).state).toBe('rejected');
  });

  it('plans a one-row change and recounts an awaiting answer only when resubmitted', () => {
    const first = next(planAnswerCommit(cmd(), base(), before));
    const waiting = { ...first, reanswers: [{ participantId:'P1', generation:1 }] };
    const plan = planAnswerCommit(cmd({expectedRevision:1}), waiting, before);
    if (plan.state !== 'write-required') throw Error(plan.state);
    expect(plan.change).toMatchObject({
      occurrenceId:'fixture', expectedRevision:1, clearReanswer:true,
      current:{participantId:'P1', generation:1, responseRevision:2},
      history:{participantId:'P1', historySequence:2, reason:'change'},
      countDelta:{answered:1, unanswered:-1, plannedPresent:1},
    });
    expect(plan.next.reanswers).toEqual([]);
    expect(planAnswerCommit(cmd({expectedRevision:2}), plan.next, before).state).toBe('unchanged');
  });
});
