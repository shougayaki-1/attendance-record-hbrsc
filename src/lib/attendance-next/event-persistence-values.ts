/** Pure normal occurrence/response persistence plans. The input is a complete ordinary
 * business state supplied by the eventual atomic transaction; no source, session, API,
 * or database is selected here. A plan is never a committed outcome.
 */
import type { AnswerSaveCommand, AtomicAnswerOutcome, AnswerRead } from './data-port';
import type { AnswerValue } from './event-record-values';
import type { TargetRow, TargetHistoryRow, CurrentResponseRow, ResponseHistoryRow, AgainRow, CurrentSelectionData, FinalSelectionData, RecordParticipantRow } from './event-row-values';

export interface TargetFact extends TargetRow {
  participantName:string; grade?:number|null; groupIds:readonly string[]; sinceAt:string;
}
export interface TargetHistoryFact extends TargetHistoryRow {
  recordedAt:string;
  reason:'included'|'excluded'|'finalized'|'correction'|'classification';
}
export interface ResponseHistoryFact extends ResponseHistoryRow {
  updatedAt:string;
  correctionReason?:string;
}
export interface ResponseFact extends CurrentResponseRow { updatedAt:string }
export interface EventBusinessState {
  occurrence:{id:string;revision:number;state:'draft'|'published'|'cancelled'|'finalized';startsAt:string;endsAt?:string;deadlineAt?:string;latePolicy:'first-until-start'|'strict';targetMode:'dynamic'|'fixed';capacity?:number};
  targets:readonly TargetFact[];
  targetHistory:readonly TargetHistoryFact[];
  answers:readonly ResponseFact[];
  answerHistory:readonly ResponseHistoryFact[];
  reanswers:readonly AgainRow[];
}
export type PlannedAnswerResult =
  | {state:'write-required';next:EventBusinessState;expectedOutcome:AtomicAnswerOutcome & {state:'applied'}}
  | {state:'unchanged';expectedOutcome:{state:'unchanged';revision:number}}
  | {state:'conflict'}
  | {state:'rejected';message:string};
type FactPlan<T>={state:'write-required';next:T}|{state:'unchanged'}|{state:'rejected';message:string};
export interface TargetSelection {participantId:string;participantName:string;grade?:number|null;groupIds:readonly string[]}
const validInstant=(t:string)=>Number.isFinite(Date.parse(t));
const validVersion=(n:number)=>Number.isSafeInteger(n)&&n>0;
const nextSequence=(rows: readonly {participantId:string;historySequence:number}[], id:string)=>
  rows.reduce((n,row)=>row.participantId===id?Math.max(n,row.historySequence):n,0)+1;
const sameAnswer=(l:AnswerValue,r:AnswerValue)=>l.status===r.status&&l.sharedNote===r.sharedNote&&l.arrivalAt===r.arrivalAt&&l.departureAt===r.departureAt;
const sameGroup=(a:readonly string[],b:readonly string[])=>a.length===b.length&&a.every((id,i)=>id===b[i]);
const sameTarget=(a:TargetFact,b:TargetSelection)=>a.participantName===b.participantName&&a.grade===b.grade&&sameGroup(a.groupIds,b.groupIds);
const invalid=(message:string)=>({state:'rejected' as const,message});
const byId=<T extends {participantId:string}>(rows:readonly T[],id:string)=>rows.find(r=>r.participantId===id);
const replaceById=<T extends {participantId:string}>(rows: readonly T[],next:T)=>byId(rows,next.participantId)?rows.map(r=>r.participantId===next.participantId?next:r):[...rows,next];

export function currentSelection(state:EventBusinessState):CurrentSelectionData {
  const {occurrence,targets,answers,reanswers}=state;
  return {occurrenceId:occurrence.id,occurrenceRevision:occurrence.revision,targets,answers,reanswers};
}
export function readPlannedAnswer(state:EventBusinessState,participantId:string):AnswerRead|null {
  const target=byId(state.targets,participantId);
  if(!target||target.state!=='active')return null;
  const answer=byId(state.answers,participantId);
  return {
    occurrenceId:state.occurrence.id,participantId,generation:target.generation,revision:answer?.responseRevision??0,
    value:answer?{...answer.value}:null,awaitingNewAnswer:state.reanswers.some(r=>r.participantId===participantId),
  };
}

/** The product's declared normal answer calculation, given an already selected ordinary
 * data aggregate. No assumption that a write has happened or that a new service exists.
 */
export function planAnswerCommit(command:AnswerSaveCommand,current:EventBusinessState,now:string):PlannedAnswerResult {
  const {occurrence}=current;
  if (command.occurrenceId!==occurrence.id || !validInstant(now)) return invalid('開催回を確認してください。');
  if (occurrence.state!=='published'||Date.parse(now)>=Date.parse(occurrence.startsAt))return invalid('開催回の回答受付は終了しました。');
  const target=byId(current.targets,command.participantId), old=byId(current.answers,command.participantId);
  if(!target||target.state!=='active')return invalid('対象者の開催回を確認してください。');
  if(command.generation!==target.generation||command.expectedRevision!==(old?.responseRevision??0))return {state:'conflict'};
  const nowMs=Date.parse(now);
  if(occurrence.deadlineAt&&nowMs>=Date.parse(occurrence.deadlineAt)) {
    const currentHistory=current.answerHistory.some(a=>a.participantId===target.participantId&&a.generation===target.generation);
    if(occurrence.latePolicy==='strict'||Date.parse(target.sinceAt)<Date.parse(occurrence.deadlineAt)||old||currentHistory) return invalid('回答締切を過ぎています。');
  }
  const answer=command.value;
  if(!['present','absent','late','early-leave'].includes(answer.status)||
      (answer.sharedNote!==undefined&&answer.sharedNote.length>500))return invalid('回答内容を確認してください。');
  const time=answer.status==='late'?answer.arrivalAt:answer.status==='early-leave'?answer.departureAt:undefined;
  if ((answer.status==='late'||answer.status==='early-leave')&&
    (!time||!validInstant(time)||Date.parse(time)<Date.parse(occurrence.startsAt)|| (occurrence.endsAt&&Date.parse(time)>Date.parse(occurrence.endsAt))))return invalid('到着または早退の時刻を開催時間内で指定してください。');
  if ((answer.status!=='late'&&answer.arrivalAt!==undefined)||(answer.status!=='early-leave'&&answer.departureAt!==undefined))return invalid('回答と時刻の組合せを確認してください。');
  const awaiting=current.reanswers.some(row=>row.participantId===target.participantId);
  if(old&&sameAnswer(old.value,answer)&&!awaiting)return {state:'unchanged',expectedOutcome:{state:'unchanged',revision:old.responseRevision}};
  // A new target generation begins with a null current answer and revision zero;
  // response revision counts within that generation. History sequence is independent.
  const nextAnswer:ResponseFact={participantId:target.participantId,generation:target.generation,
    responseRevision:command.expectedRevision+1,value:{...answer},updatedAt:now};
  const history:ResponseHistoryFact={...nextAnswer,historySequence:nextSequence(current.answerHistory,target.participantId),
    recordedAt:now,reason:old?'change':'answer'};
  return {state:'write-required',expectedOutcome:{state:'applied',revision:nextAnswer.responseRevision},next:{
    ...current,answers:replaceById(current.answers,nextAnswer),answerHistory:[...current.answerHistory,history],
    reanswers:current.reanswers.filter(r=>r.participantId!==target.participantId),
  }};
}

/** Given the full ordinary target selection at a date, plan its relationship changes.
 * Rejoining creates a distinct generation. Excluded answers stay in history only.
 * Selection logic and DB commit do not belong in this value converter.
 */
export function planTargetSet(current:EventBusinessState, selection:readonly TargetSelection[], now:string,
  explicitFixedChange=false):FactPlan<EventBusinessState> {
  const {occurrence}=current;
  if(occurrence.state!=='published'||Date.parse(now)>=Date.parse(occurrence.startsAt)||!validInstant(now))
    return invalid('開催前の対象を確認してください。');
  if(occurrence.targetMode==='fixed'&&!explicitFixedChange)return {state:'unchanged'};
  const selectedIds=new Set(selection.map(r=>r.participantId));
  if(selectedIds.size!==selection.length||(occurrence.capacity!==undefined&&selection.length>occurrence.capacity))return invalid('対象人数または定員を確認してください。');
  let targets=[...current.targets],answers=[...current.answers],reanswers=[...current.reanswers];
  const targetHistory=[...current.targetHistory],answerHistory=[...current.answerHistory];
  let changed=false;
  function add(row:TargetFact,reason:TargetHistoryFact['reason']){
    targets=replaceById(targets,row);changed=true;
    targetHistory.push({...row,historySequence:nextSequence(targetHistory,row.participantId),recordedAt:now,reason});
  }
  for(const target of current.targets){
    if(target.state!=='active'||selectedIds.has(target.participantId))continue;
    add({...target,state:'excluded'},'excluded');
    const answer=byId(answers,target.participantId);
    if(answer)answerHistory.push({...answer,recordedAt:now,historySequence:nextSequence(answerHistory,target.participantId),reason:'excluded'});
    answers=answers.filter(a=>a.participantId!==target.participantId);
    reanswers=reanswers.filter(a=>a.participantId!==target.participantId);
  }
  for(const person of selection){
    const target=byId(targets,person.participantId);
    const base={...person,groupIds:[...person.groupIds]};
    if(!target||target.state==='excluded'){
      add({...base,generation:(target?.generation??0)+1,state:'active',sinceAt:now},'included');
    }else if(!sameTarget(target,base)){
      add({...target,...base},'classification');
    }
  }
  return changed?{state:'write-required',next:{...current,occurrence:{...occurrence,revision:occurrence.revision+1},targets,targetHistory,answers,answerHistory,reanswers}}:{state:'unchanged'};
}

/** Exact references for a new historical finalized record; the commit layer supplies the
 * record version and the already reconciled start-time values as one ordinary transaction.
 */
export function finalSnapshot(current:EventBusinessState,recordVersion:number,now:string):FactPlan<FinalSelectionData>{
  if(!validVersion(recordVersion)||!validInstant(now)||!['finalized','published'].includes(current.occurrence.state)||
      Date.parse(now)<Date.parse(current.occurrence.startsAt))return invalid('開催確定時点を確認してください。');
  const recordParticipants:RecordParticipantRow[]=[];
  for(const t of current.targets.filter(row=>row.state==='active')){
    const target=current.targetHistory.filter(row=>row.participantId===t.participantId&&row.generation===t.generation&&row.state==='active')
      .reduce<TargetHistoryFact|undefined>((last,row)=>!last||last.historySequence<row.historySequence?row:last,undefined);
    if(!target||target.participantName!==t.participantName||target.grade!==t.grade||!sameGroup(target.groupIds,t.groupIds))return invalid('開催時の対象記録を確認してください。');
    const answer=byId(current.answers,t.participantId);
    const pending=current.reanswers.some(row=>row.participantId===t.participantId);
    const historical=answer&&!pending?current.answerHistory.filter(row=>row.participantId===t.participantId&&row.generation===answer.generation
      &&row.responseRevision===answer.responseRevision&&row.reason!=='excluded')
      .reduce<ResponseHistoryFact|undefined>((last,row)=>!last||last.historySequence<row.historySequence?row:last,undefined):undefined;
    if(answer&&!pending&&(!historical||historical.generation!==t.generation||!sameAnswer(answer.value,historical.value)))return invalid('開催時の回答記録を確認してください。');
    recordParticipants.push({participantId:t.participantId,targetHistorySequence:target.historySequence,answerHistorySequence:historical?.historySequence??null});
  }
  return {state:'write-required',next:{occurrenceId:current.occurrence.id,recordVersion,confirmedAt:now,recordParticipants,
    targetHistory:current.targetHistory,answerHistory:current.answerHistory}};
}

/** Plan a new history revision for a selected ordinary correction of a finalized answer.
 * The next record version is a separate explicit snapshot. The previous snapshot keeps
 * references to the older history rows. No identity or access decision is made here.
 */
export function planFinalAnswerCorrection(current:EventBusinessState,participantId:string,value:AnswerValue,
  reason:string,now:string):FactPlan<EventBusinessState>{
  const occurrence=current.occurrence;
  if(occurrence.state!=='finalized'||!validInstant(now)||!reason.trim())return invalid('開催後の訂正内容と理由を確認してください。');
  const target=byId(current.targets,participantId);
  if(!target||target.state!=='active'||!['present','absent','late','early-leave'].includes(value.status)||
    (value.sharedNote!==undefined&&value.sharedNote.length>500))return invalid('訂正対象と回答内容を確認してください。');
  const time=value.status==='late'?value.arrivalAt:value.status==='early-leave'?value.departureAt:undefined;
  if((value.status==='late'||value.status==='early-leave')&&(!time||!validInstant(time)||
    Date.parse(time)<Date.parse(occurrence.startsAt)||(occurrence.endsAt&&Date.parse(time)>Date.parse(occurrence.endsAt))))return invalid('訂正する時刻を確認してください。');
  if((value.status!=='late'&&value.arrivalAt!==undefined)||(value.status!=='early-leave'&&value.departureAt!==undefined))return invalid('回答と時刻の組合せを確認してください。');
  const prior=byId(current.answers,participantId);
  const row:ResponseFact={participantId,generation:target.generation,responseRevision:(prior?.responseRevision??0)+1,value:{...value},updatedAt:now};
  const history:ResponseHistoryFact={...row,historySequence:nextSequence(current.answerHistory,participantId),recordedAt:now,
    reason:'correction',correctionReason:reason.trim()};
  return {state:'write-required',next:{...current,answers:replaceById(current.answers,row),
    answerHistory:[...current.answerHistory,history],reanswers:current.reanswers.filter(r=>r.participantId!==participantId)}};
}
