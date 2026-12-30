import {describe,expect,it} from 'vitest';
import {calendarDateKey,dateKeys,mergeDisplayRows,splitDisplayCandidates} from './presentation';
describe('ordinary list presentation',()=>{
  it('does not duplicate a row when data arrives with the same identifier',()=>{
    expect(mergeDisplayRows([{id:'a',title:'作成中'},{id:'a',title:'処理中'}],[{id:'a',title:'保存済み'},{id:'b',title:'次'}]))
      .toEqual([{id:'a',title:'保存済み'},{id:'b',title:'次'}]);
  });
  it('uses Japanese calendar date at midnight and ignores missing dates',()=>{
    expect(calendarDateKey('2027-01-07T15:10:00Z')).toBe('2027-01-08');
    expect([...dateKeys(['2027-01-07T15:10:00Z','2027-01-08T02:00:00Z',null])]).toEqual(['2027-01-08']);
  });
  it('selects unresponded candidates before a presentation slice',()=>{
    const all=Array.from({length:25},(_,i)=>({id:i,pending:i===22}));
    expect(splitDisplayCandidates(all,item=>item.pending).pending.slice(0,5)).toEqual([{id:22,pending:true}]);
  });
});
