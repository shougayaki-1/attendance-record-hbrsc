/** Pure normal occurrence/response persistence plans. The input is a complete ordinary
 * business state supplied by the eventual atomic transaction; no source, session, API,
 * or database is selected here. A plan is never a committed outcome.
 */
import type { AnswerSaveCommand, AtomicAnswerOutcome, AnswerRead } from './data-port';
import { summarizeResponseValues, type AnswerValue, type RecordCounts, type ResponsePeriod, type TargetPlan } from './event-record-values';
import { sameAnswerValue, validAnswerValue } from './answer-values';
import { validInstant } from './ordinary-datetime';
import { historyIndex, indexCurrentSelection } from './event-row-values';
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
  occurrence: {
    teamId: string; id: string; revision: number; state: 'draft' | 'published' | 'cancelled' | 'finalized';
    title: string; publishedAt: string; startsAt: string; endsAt?: string; deadlineAt?: string;
    latePolicy: 'first-until-start' | 'strict'; targetPlan: TargetPlan; targetMode: 'dynamic' | 'fixed'; capacity?: number;
  };
  targets:readonly TargetFact[];
  targetHistory:readonly TargetHistoryFact[];
  answers:readonly ResponseFact[];
  answerHistory:readonly ResponseHistoryFact[];
  reanswers:readonly AgainRow[];
}
/** Write only the affected participant inside the future atomic operation. Counts
 * are relative changes so unrelated answers are never overwritten by a snapshot. */
export interface AnswerChange {
  teamId: string;
  occurrenceId: string;
  occurrenceRevision: number;
  expectedRevision: number;
  current: ResponseFact;
  history: ResponseHistoryFact;
  clearReanswer: boolean;
  countDelta: Omit<RecordCounts, 'target'>;
}
export type PlannedAnswerResult =
  | {state:'write-required';next:EventBusinessState;change:AnswerChange;expectedOutcome:AtomicAnswerOutcome & {state:'applied'}}
  | {state:'unchanged';expectedOutcome:{state:'unchanged';revision:number}}
  | {state:'conflict'}
  | {state:'rejected';message:string};
type FactPlan<T>={state:'write-required';next:T}|{state:'unchanged'}|{state:'rejected';message:string};
export interface TargetSelection {participantId:string;participantName:string;grade?:number|null;groupIds:readonly string[]}
const validVersion=(n:number)=>Number.isSafeInteger(n)&&n>0;
const nextSequence=(rows: readonly {participantId:string;historySequence:number}[], id:string)=>
  rows.reduce((n,row)=>row.participantId===id?Math.max(n,row.historySequence):n,0)+1;
const sameTarget=(a:TargetSelection,b:TargetSelection)=>a.participantName===b.participantName
  && (a.grade ?? null) === (b.grade ?? null)
  && a.groupIds.length === b.groupIds.length && a.groupIds.every(id => b.groupIds.includes(id));
const invalid=(message:string)=>({state:'rejected' as const,message});
const byId=<T extends {participantId:string}>(rows:readonly T[],id:string)=>rows.find(r=>r.participantId===id);
const replaceById=<T extends {participantId:string}>(rows: readonly T[],next:T)=>byId(rows,next.participantId)?rows.map(r=>r.participantId===next.participantId?next:r):[...rows,next];

function validWindow({ startsAt, endsAt, deadlineAt, publishedAt }: EventBusinessState['occurrence']) {
  return validInstant(startsAt) && validInstant(publishedAt) && Date.parse(publishedAt) < Date.parse(startsAt)
    && (endsAt === undefined || (validInstant(endsAt) && Date.parse(endsAt) > Date.parse(startsAt)))
    && (deadlineAt === undefined || (validInstant(deadlineAt) && Date.parse(deadlineAt) <= Date.parse(startsAt)));
}

function validForOccurrence(value: AnswerValue, occurrence: EventBusinessState['occurrence']) {
  if (!validAnswerValue(value)) return false;
  const time = value.arrivalAt ?? value.departureAt;
  return time === undefined || (Date.parse(time) >= Date.parse(occurrence.startsAt)
    && (!occurrence.endsAt || Date.parse(time) <= Date.parse(occurrence.endsAt)));
}

function latestByParticipant<T extends { participantId: string; historySequence: number }>(rows: readonly T[]) {
  const histories = historyIndex(rows);
  if (!histories) return null;
  const latest = new Map<string, T>();
  for (const [id, history] of histories) {
    for (const row of history.values()) {
      if ((latest.get(id)?.historySequence ?? 0) < row.historySequence) latest.set(id, row);
    }
  }
  return latest;
}

/** Plans consume one complete business result. Never combine old generations or
 * quietly select an earlier history entry when a newer one disagrees. */
function checkedEvent(state: EventBusinessState) {
  const current = indexCurrentSelection(state);
  if (!current || !validWindow(state.occurrence)) return null;
  const targets = latestByParticipant(state.targetHistory);
  const answers = latestByParticipant(state.answerHistory);
  if (!targets || !answers || targets.size !== state.targets.length) return null;
  for (const t of state.targets) {
    const target = targets.get(t.participantId);
    if (!target || target.state !== t.state || target.generation !== t.generation
      || !sameTarget(target, t) || !validInstant(t.sinceAt)) return null;
    const answer = current.answerIndex.get(t.participantId);
    const history = answers.get(t.participantId);
    if (answer) {
      if (!history || history.reason === 'excluded' || history.generation !== t.generation
        || history.responseRevision !== answer.responseRevision || !validAnswerValue(answer.value)
        || !sameAnswerValue(answer.value, history.value)) return null;
    } else if (history && history.generation === t.generation && history.reason !== 'excluded') return null;
  }
  return { ...current, targets, answers };
}

export function currentSelection(state:EventBusinessState):CurrentSelectionData {
  const {occurrence,targets,answers,reanswers}=state;
  return {occurrenceId:occurrence.id,occurrenceRevision:occurrence.revision,targets,answers,reanswers};
}
export function readPlannedAnswer(state:EventBusinessState,participantId:string):AnswerRead|null {
  const checked = checkedEvent(state);
  if (!checked) return null;
  const target=checked.targetIndex.get(participantId);
  if(!target||target.state!=='active')return null;
  const answer=checked.answerIndex.get(participantId);
  return {
    occurrenceId:state.occurrence.id,participantId,generation:target.generation,revision:answer?.responseRevision??0,
    value:answer?{...answer.value}:null,awaitingNewAnswer:checked.againIndex.has(participantId),
  };
}

/** Deadline calculation for a supplied target, including its current generation's first answer. */
export function responsePeriod(current: EventBusinessState, target: TargetFact, now: string): ResponsePeriod {
  const o = current.occurrence;
  if (o.state !== 'published' || !validInstant(now) || !validWindow(o) || !validInstant(target.sinceAt)
    || Date.parse(now) < Date.parse(target.sinceAt) || Date.parse(now) >= Date.parse(o.startsAt)) return 'closed';
  if (!o.deadlineAt || Date.parse(now) < Date.parse(o.deadlineAt)) return 'open';
  const alreadyAnswered = current.answerHistory.some(row =>
    row.participantId === target.participantId && row.generation === target.generation);
  return o.latePolicy === 'first-until-start' && Date.parse(target.sinceAt) >= Date.parse(o.deadlineAt) &&
    Date.parse(target.sinceAt) > Date.parse(o.publishedAt) && !alreadyAnswered ? 'first-until-start' : 'closed';
}

/** The product's declared normal answer calculation, given an already selected ordinary
 * data aggregate. No assumption that a write has happened or that a new service exists.
 */
export function planAnswerCommit(command:AnswerSaveCommand,current:EventBusinessState,now:string):PlannedAnswerResult {
  const {occurrence}=current;
  const checked = checkedEvent(current);
  if (!checked || command.teamId !== occurrence.teamId || command.occurrenceId!==occurrence.id || !validInstant(now)) return invalid('開催回を確認してください。');
  if (occurrence.state!=='published'||Date.parse(now)>=Date.parse(occurrence.startsAt))return invalid('開催回の回答受付は終了しました。');
  const target=checked.targetIndex.get(command.participantId), old=checked.answerIndex.get(command.participantId);
  if(!target||target.state!=='active'||Date.parse(now)<Date.parse(target.sinceAt))return invalid('対象者の開催回を確認してください。');
  if(command.generation!==target.generation||command.expectedRevision!==(old?.responseRevision??0))return {state:'conflict'};
  if (responsePeriod(current, target, now) === 'closed') return invalid('回答締切を過ぎています。');
  const answer=command.value;
  if (!validForOccurrence(answer, occurrence)) return invalid('回答内容と開催時間内の予定時刻を確認してください。');
  const awaiting=checked.againIndex.has(target.participantId);
  if(old&&sameAnswerValue(old.value,answer)&&!awaiting)return {state:'unchanged',expectedOutcome:{state:'unchanged',revision:old.responseRevision}};
  // A new target generation begins with a null current answer and revision zero;
  // response revision counts within that generation. History sequence is independent.
  const nextAnswer:ResponseFact={participantId:target.participantId,generation:target.generation,
    responseRevision:command.expectedRevision+1,value:{...answer},updatedAt:now};
  const history:ResponseHistoryFact={...nextAnswer,historySequence:nextSequence(current.answerHistory,target.participantId),
    recordedAt:now,reason:old?'change':'answer'};
  const previous = summarizeResponseValues([old && !awaiting ? old.value.status : 'undecided']);
  const updated = summarizeResponseValues([answer.status]);
  const change: AnswerChange = {
    teamId: occurrence.teamId, occurrenceId: occurrence.id, occurrenceRevision: occurrence.revision,
    expectedRevision: command.expectedRevision, current: nextAnswer, history, clearReanswer: awaiting,
    countDelta: {
      answered: updated.answered - previous.answered,
      unanswered: updated.unanswered - previous.unanswered,
      plannedPresent: updated.plannedPresent - previous.plannedPresent,
    },
  };
  return {state:'write-required',change,expectedOutcome:{state:'applied',revision:nextAnswer.responseRevision},next:{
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
  if(occurrence.state!=='published'||Date.parse(now)>=Date.parse(occurrence.startsAt)||Date.parse(now)<Date.parse(occurrence.publishedAt)||!validInstant(now)||!checkedEvent(current))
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
    const base={participantId:person.participantId,participantName:person.participantName,
      grade:person.grade ?? undefined,groupIds:[...new Set(person.groupIds)]};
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
  const checked = checkedEvent(current);
  if(!checked||!validVersion(recordVersion)||!validInstant(now)||!['finalized','published'].includes(current.occurrence.state)||
      Date.parse(now)<Date.parse(current.occurrence.startsAt))return invalid('開催確定時点を確認してください。');
  const recordParticipants:RecordParticipantRow[]=[];
  for(const t of current.targets.filter(row=>row.state==='active')){
    const target = checked.targets.get(t.participantId)!;
    const historical = checked.answerIndex.has(t.participantId) && !checked.againIndex.has(t.participantId)
      ? checked.answers.get(t.participantId) : undefined;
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
  const checked = checkedEvent(current);
  if(!checked||occurrence.state!=='finalized'||!validInstant(now)||Date.parse(now)<Date.parse(occurrence.startsAt)||!reason.trim())
    return invalid('開催後の訂正内容と理由を確認してください。');
  const target=checked.targetIndex.get(participantId);
  if(!target||target.state!=='active'||!validForOccurrence(value, occurrence))return invalid('訂正対象と回答内容を確認してください。');
  const prior=checked.answerIndex.get(participantId);
  const row:ResponseFact={participantId,generation:target.generation,responseRevision:(prior?.responseRevision??0)+1,value:{...value},updatedAt:now};
  const history:ResponseHistoryFact={...row,historySequence:nextSequence(current.answerHistory,participantId),recordedAt:now,
    reason:'correction',correctionReason:reason.trim()};
  return {state:'write-required',next:{...current,answers:replaceById(current.answers,row),
    answerHistory:[...current.answerHistory,history],reanswers:current.reanswers.filter(r=>r.participantId!==participantId)}};
}
