import { describe, expect, it, vi } from 'vitest';
import type { AnswerRead, AnswerSaveCommand, AttendanceDataSource, RosterRead, ScheduleRead } from './data-port';
import { ordinaryDataBoundary } from './ordinary-data-boundary';

const roster: RosterRead={teamId:'fictional-team',onDate:'2027-01-07',rows:[{participantId:'P1',name:'架空選手',groupIds:[]}],nextCursor:null};
const schedule: ScheduleRead={teamId:roster.teamId,rows:[{occurrenceId:'E1',title:'練習',startsAt:'2027-01-07T09:00:00+09:00',endsAt:null,
  responseCounts:{target:1,answered:0,unanswered:1,plannedPresent:0}}],nextCursor:null};
const command: AnswerSaveCommand={teamId:roster.teamId,occurrenceId:'E1',participantId:'P1',generation:1,expectedRevision:0,value:{status:'present'}};
const confirmed: AnswerRead={occurrenceId:'E1',participantId:'P1',generation:1,revision:1,value:{status:'present'},awaitingNewAnswer:false};
function source() {
  return {readRoster:vi.fn<AttendanceDataSource['readRoster']>().mockResolvedValue(roster),
    readSchedule:vi.fn<AttendanceDataSource['readSchedule']>().mockResolvedValue(schedule),
    readAnswer:vi.fn<AttendanceDataSource['readAnswer']>().mockResolvedValue(confirmed),
    commitAnswer:vi.fn<AttendanceDataSource['commitAnswer']>().mockResolvedValue({state:'applied',revision:1})};
}
describe('ordinary product data source contract',()=>{
  it('does not return empty/successful data when the new data source is not configured',async()=>{
    const data=ordinaryDataBoundary();
    expect(await data.readRoster({teamId:roster.teamId,onDate:roster.onDate,cursor:null})).toMatchObject({state:'unavailable'});
    expect(await data.saveAnswer(command)).toMatchObject({state:'rejected'});
  });
  it('returns the ordinary selected roster and schedule without unrelated fields',async()=>{
    const s=source(),data=ordinaryDataBoundary(s);
    expect(await data.readRoster({teamId:roster.teamId,onDate:roster.onDate,cursor:null})).toEqual({state:'ready',value:roster});
    expect(await data.readSchedule({teamId:roster.teamId,from:'2027-01-01',until:'2027-02-01',cursor:null})).toEqual({state:'ready',value:schedule});
  });
  it('does not present an incomplete or inconsistent ordinary result as an empty result',async()=>{
    const s=source(),data=ordinaryDataBoundary(s);
    s.readRoster.mockResolvedValue(null);
    expect(await data.readRoster({teamId:roster.teamId,onDate:roster.onDate,cursor:null})).toMatchObject({state:'unconfirmed'});
    s.readSchedule.mockRejectedValue(new Error('fixture failure'));
    expect(await data.readSchedule({teamId:roster.teamId,from:'2027-01-01',until:'2027-02-01',cursor:null})).toMatchObject({state:'unconfirmed'});
  });
  it('requires ordinary atomic commit followed by matching independent confirmed read',async()=>{
    const s=source(),data=ordinaryDataBoundary(s);
    expect(await data.saveAnswer(command)).toEqual({state:'confirmed',value:confirmed});
    expect(s.commitAnswer).toHaveBeenCalledTimes(1);
    expect(s.readAnswer).toHaveBeenCalledTimes(1);
  });
  it('distinguishes already-unchanged, conflict, rejected and unresolved outcomes without retrying',async()=>{
    const s=source(),data=ordinaryDataBoundary(s);
    const existing={...command, expectedRevision:1};
    s.commitAnswer.mockResolvedValueOnce({state:'unchanged',revision:1});
    expect(await data.saveAnswer(existing)).toEqual({state:'unchanged',value:confirmed});
    s.commitAnswer.mockResolvedValueOnce({state:'conflict'});
    expect(await data.saveAnswer(command)).toEqual({state:'conflict',current:confirmed});
    s.commitAnswer.mockResolvedValueOnce({state:'rejected',message:'入力を確認してください。'});
    expect(await data.saveAnswer(command)).toMatchObject({state:'rejected'});
    s.commitAnswer.mockResolvedValueOnce({state:'unknown'});
    expect(await data.saveAnswer(command)).toEqual({state:'unknown'});
    expect(s.commitAnswer).toHaveBeenCalledTimes(4);
    expect(s.readAnswer).toHaveBeenCalledTimes(2);
  });
  it('does not treat a successful transport response as a saved ordinary result when readback is unavailable',async()=>{
    const s=source(),data=ordinaryDataBoundary(s);
    s.readAnswer.mockResolvedValueOnce(null);
    expect(await data.saveAnswer(command)).toEqual({state:'unknown'});
    expect(s.commitAnswer).toHaveBeenCalledTimes(1);
  });
});

describe('ordinary answer readback and input checks', () => {
  it('accepts an equivalent returned timestamp and rejects a different instant', async () => {
    const s = source(), data = ordinaryDataBoundary(s);
    const request: AnswerSaveCommand = { ...command, value: { status: 'late', arrivalAt: '2027-01-07T00:10:00.000Z' } };
    const read: AnswerRead = { ...confirmed, value: { status: 'late', arrivalAt: '2027-01-07T09:10:00+09:00' } };
    s.readAnswer.mockResolvedValueOnce(read);
    expect(await data.saveAnswer(request)).toEqual({ state: 'confirmed', value: read });
    s.readAnswer.mockResolvedValueOnce({ ...read, value: { status: 'late', arrivalAt: '2027-01-07T09:11:00+09:00' } });
    expect(await data.saveAnswer(request)).toEqual({ state: 'unknown' });
  });

  it('checks the same answer shape before a write and when accepting a read', async () => {
    const s = source(), data = ordinaryDataBoundary(s);
    const invalid: AnswerSaveCommand['value'][] = [
      { status: 'present', sharedNote: '架'.repeat(501) },
      { status: 'late' }, { status: 'early-leave', departureAt: '2027-02-30T10:00:00+09:00' },
      { status: 'present', arrivalAt: '2027-01-07T00:10Z' },
    ];
    for (const value of invalid) {
      expect(await data.saveAnswer({ ...command, value })).toMatchObject({ state: 'rejected' });
      s.readAnswer.mockResolvedValueOnce({ ...confirmed, value });
      expect(await data.readAnswer(command)).toMatchObject({ state: 'unconfirmed' });
    }
    expect(s.commitAnswer).not.toHaveBeenCalled();
  });

  it('keeps a known conflict distinct if the new value cannot be read', async () => {
    const s = source();
    s.commitAnswer.mockResolvedValueOnce({ state: 'conflict' });
    s.readAnswer.mockRejectedValueOnce(new Error('fixture unavailable'));
    expect(await ordinaryDataBoundary(s).saveAnswer(command)).toEqual({ state: 'conflict' });
    expect(s.commitAnswer).toHaveBeenCalledTimes(1);
  });
  it('normalizes date bounds at JST midnight and checks the exclusive end', async () => {
    const s = source(), data = ordinaryDataBoundary(s);
    const request = {teamId:roster.teamId, from:'2027-01-01', until:'2027-02-01', cursor:null};
    const at = (startsAt: string) => ({...schedule, rows:[{...schedule.rows[0]!, startsAt}]});
    s.readSchedule.mockResolvedValueOnce(at('2026-12-31T15:00:00Z')).mockResolvedValueOnce(at('2027-01-31T15:00:00Z'));
    expect(await data.readSchedule(request)).toMatchObject({state:'ready'});
    expect(s.readSchedule).toHaveBeenCalledWith({...request, from:'2027-01-01T00:00:00+09:00', until:'2027-02-01T00:00:00+09:00'});
    expect(await data.readSchedule(request)).toMatchObject({state:'unconfirmed'});
    expect(await data.readSchedule({...request, from:'2027-02-30'})).toMatchObject({state:'unconfirmed'});
    expect(s.readSchedule).toHaveBeenCalledTimes(2);
  });
});
