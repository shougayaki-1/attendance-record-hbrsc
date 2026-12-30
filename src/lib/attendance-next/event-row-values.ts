/** Normal record-value conversion for a supplied, complete ordinary business result.
 * This module does not retrieve records, establish identity, choose a viewer, or commit data.
 * The selected product data provider supplies a consistent result as one unit.
 */
import { recordedCounts, summarizeResponseValues, type FinalRecordValues, type AnswerValue, type RecordCounts } from './event-record-values';

export interface TargetRow {
  participantId:string;
  generation:number;
  state:'active'|'excluded';
}
export interface TargetHistoryRow extends TargetRow {
  historySequence:number;
  participantName:string;
  grade?:number|null;
  groupIds:readonly string[];
}
export interface CurrentResponseRow {
  participantId:string;
  generation:number;
  responseRevision:number;
  value:AnswerValue;
}
export interface ResponseHistoryRow extends CurrentResponseRow {
  historySequence:number;
  recordedAt:string;
  reason:'answer'|'change'|'excluded'|'correction';
}
export interface AgainRow { participantId:string; generation:number }
export interface RecordParticipantRow {
  participantId:string;
  targetHistorySequence:number;
  answerHistorySequence:number|null;
}
export interface FinalSelectionData {
  occurrenceId:string;
  recordVersion:number;
  confirmedAt:string;
  recordParticipants:readonly RecordParticipantRow[];
  targetHistory:readonly TargetHistoryRow[];
  answerHistory:readonly ResponseHistoryRow[];
}
export interface CurrentSelectionData {
  occurrenceId:string;
  occurrenceRevision:number;
  targets:readonly TargetRow[];
  answers:readonly CurrentResponseRow[];
  reanswers:readonly AgainRow[];
}
export type SuppliedRecord<T>={state:'provided'; value:T}|{state:'not-loaded'|'unavailable'};
export type OrdinaryRecordResult<T>={state:'available'; value:T}|{state:'unconfirmed'; reason:'not-loaded'|'unavailable'|'inconsistent'};

const unconfirmed=(reason:'not-loaded'|'unavailable'|'inconsistent'):OrdinaryRecordResult<never>=>({state:'unconfirmed',reason});
const validVersion=(value:number)=>Number.isSafeInteger(value)&&value>0;
function uniqueIndex<T extends {participantId:string}>(rows: readonly T[]) {
  const map=new Map(rows.map(r=>[r.participantId,r]));
  return map.size===rows.length?map:null;
}
function historyIndex<T extends {participantId:string;historySequence:number}>(rows:readonly T[]) {
  const index=new Map<string, Map<number,T>>();
  for(const row of rows) {
    if(!validVersion(row.historySequence))return null;
    const existing=index.get(row.participantId)??new Map<number,T>();
    if(existing.has(row.historySequence))return null;
    existing.set(row.historySequence,row);
    index.set(row.participantId,existing);
  }
  return index;
}

/** Convert values for a single already selected persisted record version. History references are
 * exact; the latest target/answer is not a fallback for a missing historical reference.
 */
export function finalRecordFromRows(input:SuppliedRecord<FinalSelectionData>):OrdinaryRecordResult<FinalRecordValues> {
  if(input.state!=='provided')return unconfirmed(input.state);
  const selected=input.value;
  const targets=historyIndex(selected.targetHistory);
  const answers=historyIndex(selected.answerHistory);
  if(!validVersion(selected.recordVersion)||!targets||!answers||!uniqueIndex(selected.recordParticipants))return unconfirmed('inconsistent');
  const record:FinalRecordValues={occurrenceId:selected.occurrenceId,recordVersion:selected.recordVersion,
    confirmedAt:selected.confirmedAt,targets:[],answers:[]};
  const selectedTargets:FinalRecordValues['targets'][number][]=[];
  const selectedAnswers:FinalRecordValues['answers'][number][]=[];
  for(const participant of selected.recordParticipants) {
    const target=targets.get(participant.participantId)?.get(participant.targetHistorySequence);
    if(!target||target.state!=='active'||!validVersion(target.generation))return unconfirmed('inconsistent');
    selectedTargets.push({participantId:target.participantId,generation:target.generation,participantName:target.participantName,
      grade:target.grade??undefined,groupIds:[...target.groupIds]});
    if(participant.answerHistorySequence!==null) {
      const answer=answers.get(participant.participantId)?.get(participant.answerHistorySequence);
      if(!answer||answer.generation!==target.generation||answer.reason==='excluded'||!validVersion(answer.responseRevision))return unconfirmed('inconsistent');
      selectedAnswers.push({participantId:answer.participantId,targetGeneration:answer.generation,answerRevision:answer.responseRevision,
        value:{...answer.value},awaitingNewAnswer:false});
    }
  }
  return {state:'available',value:{...record,targets:selectedTargets,answers:selectedAnswers}};
}

/** Current confirmed counts from the supplied occurrence's target/current-answer rows only.
 * Old answers and excluded targets belong in history. A current result with contradictory
 * relationships remains unconfirmed rather than silently selecting another version.
 */
export function currentCountsFromRows(input:SuppliedRecord<CurrentSelectionData>):OrdinaryRecordResult<RecordCounts> {
  if(input.state!=='provided')return unconfirmed(input.state);
  const {targets,answers,reanswers}=input.value;
  const targetIndex=uniqueIndex(targets);
  const answerIndex=uniqueIndex(answers);
  const againIndex=uniqueIndex(reanswers);
  if(!targetIndex||!answerIndex||!againIndex||targets.some(t=>!validVersion(t.generation)))return unconfirmed('inconsistent');
  const current=targets.filter(row=>row.state==='active');
  const matches=(row:{participantId:string;generation:number})=>{
    const target=targetIndex.get(row.participantId);
    return target?.state==='active'&&target.generation===row.generation;
  };
  if(answers.some(a=>!matches(a)||!validVersion(a.responseRevision))||reanswers.some(a=>!matches(a)))return unconfirmed('inconsistent');
  const summary=summarizeResponseValues(current.map(target=>{
    if(againIndex.has(target.participantId))return 'undecided';
    return answerIndex.get(target.participantId)?.value.status??'undecided';
  }));
  return {state:'available',value:{target:summary.target,answered:summary.answered,
    unanswered:summary.unanswered,plannedPresent:summary.plannedPresent}};
}

export function finalCountsFromRows(input:SuppliedRecord<FinalSelectionData>):OrdinaryRecordResult<RecordCounts> {
  const record=finalRecordFromRows(input);
  return record.state==='available'?{state:'available',value:recordedCounts(record.value)}:record;
}
