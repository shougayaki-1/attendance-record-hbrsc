import type { AnswerRead,AnswerSaveResult } from '@/lib/attendance-next/data-port';
import { normalizeAnswer,sameAnswer,type AnswerDisplayValue } from './answer-display';

/** Render only the value presented by a future ordinary confirmed-answer port.
 * Readback has already happened at the caller's data boundary. This is UI consistency,
 * not an identity, permission, or service connection implementation.
 */
export function projectConfirmedAnswer(read:AnswerRead): AnswerDisplayValue {
  if(!read.value||read.awaitingNewAnswer)return normalizeAnswer('undecided','');
  return normalizeAnswer(read.value.status==='early-leave'?'early_leave':read.value.status,read.value.sharedNote??'');
}
export type ConfirmedDisplayOutcome =
 | {kind:'legacy'}
 | {kind:'confirmed';display:AnswerDisplayValue;read:AnswerRead}
 | {kind:'readback';message:string};

/** A future caller must supply the pre-operation confirmed read together with the result.
 * The old void action has no confirmable metadata, so it follows the existing route reload.
 * A conflict or failure never replaces a previously displayed saved value.
 */
export function confirmAnswerDisplay(result:void|AnswerSaveResult, prior:AnswerRead|undefined, requested:AnswerDisplayValue):ConfirmedDisplayOutcome {
  if(result===undefined)return {kind:'legacy'};
  if(result.state==='unknown')return {kind:'readback',message:'保存結果を確認できません。読み直して確認してください。'};
  if(result.state==='conflict')return {kind:'readback',message:'保存済みの回答が更新されています。読み直して確認してください。'};
  if(result.state==='rejected')return {kind:'readback',message:'保存は確認できませんでした。保存済みの状態を確認してください。'};
  if(!prior||!('value' in result))return {kind:'readback',message:'保存結果の版を確認できません。読み直してください。'};
  const read=result.value;
  const sameTarget=prior.occurrenceId===read.occurrenceId&&prior.participantId===read.participantId&&prior.generation===read.generation;
  const expectedRevision=result.state==='confirmed'?prior.revision+1:prior.revision;
  const validRevision=Number.isSafeInteger(read.revision)&&read.revision>=0&&read.revision===expectedRevision;
  const display=projectConfirmedAnswer(read);
  if(!sameTarget||!validRevision||read.awaitingNewAnswer||!sameAnswer(display,requested)||
    (result.state==='unchanged'&&!sameAnswer(display,projectConfirmedAnswer(prior))))return {kind:'readback',message:'保存結果が現在の回答と一致しません。読み直してください。'};
  return {kind:'confirmed',display,read};
}
