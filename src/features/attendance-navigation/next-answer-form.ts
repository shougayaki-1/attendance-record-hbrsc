import type { AnswerRead,AnswerSaveCommand,AnswerSaveResult,AnswerDataKey,ReadResult } from '@/lib/attendance-next/data-port';
import type { AnswerValue,PlannedStatus,ResponsePeriod } from '@/lib/attendance-next/event-record-values';
import { sameAnswerValue, validAnswerRead, validAnswerValue } from '@/lib/attendance-next/answer-values';

/** Ordinary component input. The currently approved product must supply these
 * values and operations explicitly. No source is selected by the component. */
export interface NextAnswerBinding {
  key:AnswerDataKey;
  initial:ReadResult<AnswerRead>;
  /** Supplied ordinary deadline state for this target generation. */
  responsePeriod?: ResponsePeriod;
  save:(command:AnswerSaveCommand)=>Promise<AnswerSaveResult>;
  read:(key:AnswerDataKey)=>Promise<ReadResult<AnswerRead>>;
}
export interface NextAnswerDraft {
  status:PlannedStatus|null;
  note:string;
  arrivalLocal:string;
  departureLocal:string;
}
function localTime(value:string|undefined):string {
  if(!value||!Number.isFinite(Date.parse(value)))return '';
  return new Date(Date.parse(value)+9*3600000).toISOString().slice(0,16);
}
function instant(value:string):string|undefined {
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))return undefined;
  const parsed=new Date(value+':00+09:00');
  return Number.isFinite(parsed.valueOf())&&localTime(parsed.toISOString())===value?parsed.toISOString():undefined;
}
export function draftFromRead(read:AnswerRead):NextAnswerDraft {
  const value=read.value;
  return {status:read.awaitingNewAnswer?null:value?.status??null,note:read.awaitingNewAnswer?'':value?.sharedNote??'',
    arrivalLocal:read.awaitingNewAnswer?'':localTime(value?.arrivalAt),departureLocal:read.awaitingNewAnswer?'':localTime(value?.departureAt)};
}
export function answerKey(key: AnswerDataKey) {
  return JSON.stringify([key.teamId, key.occurrenceId, key.participantId]);
}
export function olderAnswer(read: AnswerRead, current: AnswerRead) {
  return read.generation < current.generation
    || (read.generation === current.generation && read.revision < current.revision);
}
export function sameRead(a: AnswerRead, b: AnswerRead) {
  return a.generation === b.generation && a.revision === b.revision
    && a.awaitingNewAnswer === b.awaitingNewAnswer && sameAnswerValue(a.value, b.value);
}
export function formValue(draft:NextAnswerDraft):AnswerValue|null {
  if(!draft.status)return null;
  const arrival=draft.status==='late'?instant(draft.arrivalLocal):undefined;
  const departure=draft.status==='early-leave'?instant(draft.departureLocal):undefined;
  if(draft.status==='late'&&!arrival||draft.status==='early-leave'&&!departure)return null;
  const value = {status:draft.status,...(draft.note?{sharedNote:draft.note}:{}),
    ...(arrival?{arrivalAt:arrival}:{}),...(departure?{departureAt:departure}:{})};
  return validAnswerValue(value) ? value : null;
}
export function nextAnswerCommand(key:AnswerDataKey,prior:AnswerRead,draft:NextAnswerDraft):AnswerSaveCommand|null {
  const value=formValue(draft);
  return value&&validAnswerRead(prior,key)?{...key,generation:prior.generation,expectedRevision:prior.revision,value}:null;
}
export function verifiedNextAnswer(result:AnswerSaveResult,prior:AnswerRead,command:AnswerSaveCommand):AnswerRead|null {
  if(result.state!=='confirmed'&&result.state!=='unchanged')return null;
  const read=result.value;
  if(!validAnswerRead(prior,command)||!validAnswerRead(read,command)||read.generation!==prior.generation
    ||command.generation!==prior.generation||command.expectedRevision!==prior.revision||read.awaitingNewAnswer||
    read.revision!==(result.state==='confirmed'?prior.revision+1:prior.revision)||!sameAnswerValue(read.value,command.value))return null;
  if(result.state==='unchanged'&&!sameRead(prior,read))return null;
  return read;
}
