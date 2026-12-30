import {describe,expect,it} from 'vitest';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {NextAnswerControl} from './NextAnswerControl';
import type {NextAnswerBinding} from './next-answer-form';
const key={teamId:'fixture-team',occurrenceId:'fixture-event',participantId:'fixture-person'};
const binding:NextAnswerBinding={
 key,initial:{state:'ready',value:{occurrenceId:key.occurrenceId,participantId:key.participantId,generation:1,revision:1,value:{status:'late',sharedNote:'架空の備考',arrivalAt:'2027-01-07T00:15:00Z'},awaitingNewAnswer:false}},
 save:async()=>({state:'unknown'}),
 read:async()=>({state:'unavailable',message:'fixture only'}),
};
describe('ordinary product next-answer component with supplied in-process values',()=>{
 it('shows only the passed confirmed answer, timing, note and existing planned statuses',()=>{
   const html=renderToStaticMarkup(createElement(NextAnswerControl,{binding}));
   expect(html).toContain('保存済み：遅刻');
   expect(html).toContain('到着予定：1/7 09:15');
   expect(html).toContain('架空の備考');
   expect(html).toContain('早退');
 });
 it('does not display an unconfirmed initial read as a successful answer',()=>{
   const html=renderToStaticMarkup(createElement(NextAnswerControl,{binding:{...binding,initial:{state:'unavailable',message:'fixture'}}}));
   expect(html).toContain('取得未確認');
   expect(html).toContain('読み直してください');
   expect(html).toContain('disabled=""');
 });
});
