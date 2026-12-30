import type { AnswerRead,AnswerSaveCommand,AnswerSaveResult,AnswerDataKey,ReadResult } from '@/lib/attendance-next/data-port';
import type { AnswerValue,PlannedStatus } from '@/lib/attendance-next/event-record-values';

/** Ordinary component input. The currently approved product must supply these
 * values and operations explicitly. No source is selected by the component. */
export interface NextAnswerBinding {
  key:AnswerDataKey;
  initial:ReadResult<AnswerRead>;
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
export function sameReadKey(read:AnswerRead,key:AnswerDataKey) {
  return read.occurrenceId===key.occurrenceId&&read.participantId===key.participantId;
}
export function formValue(draft:NextAnswerDraft):AnswerValue|null {
  if(!draft.status)return null;
  const arrival=draft.status==='late'?instant(draft.arrivalLocal):undefined;
  const departure=draft.status==='early-leave'?instant(draft.departureLocal):undefined;
  if(draft.status==='late'&&!arrival||draft.status==='early-leave'&&!departure)return null;
  return {status:draft.status,...(draft.note?{sharedNote:draft.note}:{}),
    ...(arrival?{arrivalAt:arrival}:{}),...(departure?{departureAt:departure}:{})};
}
export function sameValue(a:AnswerValue|null,b:AnswerValue|null):boolean {
  return a===null||b===null?a===b:a.status===b.status&&a.sharedNote===b.sharedNote&&a.arrivalAt===b.arrivalAt&&a.departureAt===b.departureAt;
}
export function nextAnswerCommand(key:AnswerDataKey,prior:AnswerRead,draft:NextAnswerDraft):AnswerSaveCommand|null {
  const value=formValue(draft);
  return value&&sameReadKey(prior,key)?{...key,generation:prior.generation,expectedRevision:prior.revision,value}:null;
}
export function verifiedNextAnswer(result:AnswerSaveResult,prior:AnswerRead,command:AnswerSaveCommand):AnswerRead|null {
  if(result.state!=='confirmed'&&result.state!=='unchanged')return null;
  const read=result.value;
  if(!sameReadKey(read,command)||read.generation!==prior.generation||read.awaitingNewAnswer||
    read.revision!==(result.state==='confirmed'?prior.revision+1:prior.revision)||!sameValue(read.value,command.value))return null;
  if(result.state==='unchanged'&&!sameValue(prior.value,read.value))return null;
  return read;
}
