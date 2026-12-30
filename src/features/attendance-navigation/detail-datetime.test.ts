import { describe, expect, it } from 'vitest';
import { eventDateDisplay } from './detail-datetime';

describe('existing event detail date display',()=>{
  it('displays ordinary starts, ends and response deadline in JST',()=>{
    expect(eventDateDisplay({
      start_at:'2027-01-07T00:00:00Z',end_at:'2027-01-07T02:00:00Z',response_deadline:'2027-01-06T14:30:00Z'
    })).toEqual({date:'2027年1月7日 (木)',time:'09:00〜11:00',deadline:'1月6日 (水) 23:30'});
  });
  it('shows the ending date when a session crosses midnight',()=>{
    const value=eventDateDisplay({start_at:'2027-01-07T14:00:00Z',end_at:'2027-01-07T16:00:00Z'});
    expect(value.time).toBe('23:00〜1月8日 (金) 01:00');
  });
  it('keeps date-only legacy display and does not invent an end time',()=>{
    expect(eventDateDisplay({start_at:'2027-01-06T15:00:00Z',end_at:null,response_deadline:null})).toEqual({
      date:'2027年1月7日 (木)',time:'',deadline:''
    });
    expect(eventDateDisplay({start_at:'2027-01-07T01:00:00Z',end_at:null}).time).toBe('10:00');
  });
  it('does not display a fabricated or invalid date',()=>{
    expect(eventDateDisplay({start_at:'bad date',end_at:null,response_deadline:'bad date'})).toEqual({
      date:'日時未設定',time:'',deadline:''
    });
  });
});
