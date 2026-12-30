import { ATTENDANCE_STATUS } from '@/lib/constants';
/** Pure display contract for the pre-existing action. No new persistence or authority. */
export type AnswerDisplayValue={status:string;note:string};
export type AnswerPhase='idle'|'saving'|'readback'|'saved'|'unknown';
export const sameAnswer=(a:AnswerDisplayValue,b:AnswerDisplayValue)=>a.status===b.status&&a.note===b.note;
export function normalizeAnswer(status:string,note:string):AnswerDisplayValue {
  return {status:status||ATTENDANCE_STATUS.UNDECIDED,note:note||''};
}
export function requiresExplicitSave(confirmed:AnswerDisplayValue,draft:AnswerDisplayValue){
  return confirmed.status!==ATTENDANCE_STATUS.UNDECIDED||draft.note!==confirmed.note;
}
export function answerDisplayMessage(phase:AnswerPhase,dirty:boolean){
  if(phase==='saving')return '保存を確認中…';
  if(phase==='readback')return '保存処理が完了しました。表示を確認中…';
  if(phase==='unknown')return '保存結果を確認できません。読み直して確認してください。';
  if(dirty)return '未保存の変更があります';
  if(phase==='saved')return '保存処理が完了しました';
  return '';
}
