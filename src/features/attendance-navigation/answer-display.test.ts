import { describe,expect,it } from 'vitest';
import { answerDisplayMessage,normalizeAnswer,requiresExplicitSave,sameAnswer } from './answer-display';
describe('ordinary response UI state',()=>{
  const first=normalizeAnswer('undecided','');
  const present=normalizeAnswer('present','');
  it('first answer can save in one click; edits, cancellation and note save explicitly',()=>{
    expect(requiresExplicitSave(first,present)).toBe(false);
    expect(requiresExplicitSave(present,{...present,status:'absent'})).toBe(true);
    expect(requiresExplicitSave(present,first)).toBe(true);
    expect(requiresExplicitSave(first,{...present,note:'架空メモ'})).toBe(true);
    expect(sameAnswer(present,normalizeAnswer('present',''))).toBe(true);
    expect(sameAnswer(present,{...present,note:'架空'})).toBe(false);
  });
  it('keeps pending, uncertain, dirty and acknowledged distinct',()=>{
    expect(answerDisplayMessage('saving',true)).toBe('保存を確認中…');
    expect(answerDisplayMessage('readback',true)).toContain('表示を確認中');
    expect(answerDisplayMessage('unknown',true)).toContain('読み直して');
    expect(answerDisplayMessage('idle',true)).toBe('未保存の変更があります');
    expect(answerDisplayMessage('saved',false)).toBe('保存処理が完了しました');
  });
});
