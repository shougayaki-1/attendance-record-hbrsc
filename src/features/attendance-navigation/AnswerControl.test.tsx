import {describe,expect,it} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {AnswerControl} from './AnswerControl';
const render=(status:string,disabled=false)=>renderToStaticMarkup(<AnswerControl initialStatus={status} initialNote="架空備考" disabled={disabled} disabledMessage="回答受付外" onSave={async()=>{}} onReadAgain={()=>{}}/>);
describe('ordinary response component initial render',()=>{
  it('renders known initial status, explicit choices and cancellation control',()=>{
    const text=render('present');
    expect(text).toContain('保存済み：出席');
    expect(text).toContain('未回答に戻す');
    expect(text).toContain('備考（任意）');
    expect(text).toContain('aria-pressed="true"');
  });
  it('keeps disabled display and hides cancellation',()=>{
    const text=render('present',true);
    expect(text).toContain('回答受付外');
    expect(text).toContain('disabled=""');
    expect(text).not.toContain('未回答に戻す');
  });
});
