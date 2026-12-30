import { describe, expect, it } from 'vitest';
import { demoReducer, displayedPreviousRecipients, displayedResponseCounts, displayedSharedList, displayedUnanswered, newDemoState, sampleManagedParticipants, visibleDemoEvents, type DemoAction, type DemoState } from './model';
import { makeSampleLinks } from './s01-links';
import { sampleMail } from './fixture';

const run = (...actions: DemoAction[]) => actions.reduce(demoReducer, newDemoState());
const share = (participantIds: string[] = ['haru','fuyu']): DemoAction => ({ type:'prepare-sample-invitation', from:'parent-a', to:'parent-c', participantIds });
const inviteId = (state: DemoState) => state.invitations[0]!.id;
const active = (state: DemoState, accountId: string) => sampleManagedParticipants(state, accountId).map(p => p.id);

describe('fixed synthetic family UI state', () => {
  it('adult has own participant without creating a family', () => {
    expect(active(newDemoState(),'adult')).toEqual(['adult-member']);
  });
  it('selects multiple participants and presents separate confirmation states', () => {
    const created = run(share());
    expect(created.invitations[0]?.targets.map(t => t.status)).toEqual(['awaiting-recipient','awaiting-recipient']);
    const received = demoReducer(created,{type:'review-sample-invitation',id:inviteId(created),accept:true});
    expect(received.invitations[0]?.targets.map(t => t.status)).toEqual(['shared','awaiting-team']);
    expect(active(received,'parent-c')).toEqual(['haru']);
  });
  it('shows only selected target after the strict team confirms', () => {
    const created = run(share(['fuyu']));
    const received = demoReducer(created,{type:'review-sample-invitation',id:inviteId(created),accept:true});
    const decided = demoReducer(received,{type:'review-sample-team-step',id:inviteId(created),participantId:'fuyu',approve:true});
    expect(active(decided,'parent-c')).toEqual(['fuyu']);
  });
  it('common share UI works for a second shared account', () => {
    const created = run({type:'prepare-sample-invitation',from:'parent-b',to:'parent-c',participantIds:['haru']});
    expect(created.invitations[0]?.targets).toEqual([{participantId:'haru',status:'awaiting-recipient'}]);
  });
  it('new participant does not expand existing invitations', () => {
    const state = run(share(['haru']),{type:'link-sample-participant',accountId:'parent-a'});
    expect(state.invitations[0]?.targets.map(t => t.participantId)).toEqual(['haru']);
    expect(displayedPreviousRecipients(state,'parent-a','natsu').map(a => a.id)).toContain('parent-b');
  });
  it('cancellation affects only the selected awaiting target', () => {
    const created = run(share());
    const cancelled = demoReducer(created,{type:'cancel-sample-invitation',id:inviteId(created),participantId:'haru'});
    expect(cancelled.invitations[0]?.targets.map(t => t.status)).toEqual(['cancelled','awaiting-recipient']);
    expect(active(cancelled,'parent-a')).toEqual(['haru','fuyu']);
  });
  it('end request keeps the share until the fictional recipient accepts', () => {
    const requested = run({type:'request-sample-end',from:'parent-a',to:'parent-b',participantId:'haru'});
    expect(active(requested,'parent-b')).toEqual(['haru']);
    const accepted = demoReducer(requested,{type:'finish-sample-end-request',id:requested.endRequests[0]!.id,decision:'accepted'});
    expect(active(accepted,'parent-b')).toEqual([]);
    expect(active(accepted,'parent-a')).toEqual(['haru','fuyu']);
  });
  it('declining or cancelling end request keeps the share', () => {
    const requested = run({type:'request-sample-end',from:'parent-a',to:'parent-b',participantId:'haru'});
    for (const decision of ['declined','cancelled'] as const) {
      const next = demoReducer(requested,{type:'finish-sample-end-request',id:requested.endRequests[0]!.id,decision});
      expect(active(next,'parent-b')).toEqual(['haru']);
      expect(next.endRequests[0]?.status).toBe(decision);
    }
  });
  it('own share ends without changing another participant or responses', () => {
    const state = run({type:'end-own-sample-share',accountId:'parent-a',participantId:'haru'});
    expect(active(state,'parent-a')).toEqual(['fuyu']);
    expect(active(state,'parent-b')).toEqual(['haru']);
    expect(state.responses).toEqual(newDemoState().responses);
  });
  it('notification preferences can be added or stopped without changing shares', () => {
    const state = run({type:'add-sample-notification',participantId:'haru',mailbox:sampleMail[1]},{type:'stop-sample-notification',id:1});
    expect(state.notificationPreferences.filter(n=>n.active).map(n=>n.mailbox)).toEqual([sampleMail[1]]);
    expect(state.links).toEqual(newDemoState().links);
  });
  it('fixture displays a team-wide event without any self answer requirement', () => {
    const events = visibleDemoEvents(newDemoState(),'parent-a');
    const tournament = events.find(e=>e.occurrence.id==='tournament')!;
    expect(tournament.responseTargetIds).toEqual([]);
    expect(tournament.unreadAnswerCount).toBe(0);
    expect(events.reduce((sum,e)=>sum+e.unreadAnswerCount,0)).toBe(2);
  });
  it('ordinary shared roster contains just name, attendance state and shared note', () => {
    const rows = displayedSharedList(newDemoState(),'practice');
    expect(rows).toEqual([{name:'春',status:'unanswered',sharedNote:''},{name:'夏',status:'present',sharedNote:'集合時間に到着予定'}]);
  });
  it('single response and signed-in demo show the same participant response state', () => {
    const state = run({type:'save-sample-answer',occurrenceId:'practice',participantId:'haru',status:'present'},{type:'save-sample-answer',occurrenceId:'practice',participantId:'haru',status:'absent'});
    expect(state.responses.filter(r=>r.participantId==='haru')).toHaveLength(1);
    expect(displayedResponseCounts(state,'practice')).toEqual({count:2,answered:2,unanswered:0,planned:1});
    expect(visibleDemoEvents(state,'parent-a').find(e=>e.occurrence.id==='practice')?.answeredIds).toEqual(['haru']);
  });
  it('unanswered target stays in counts without a notification destination', () => {
    const state = run({type:'stop-sample-notification',id:1});
    expect(displayedUnanswered(state,'practice').map(p=>p.id)).toEqual(['haru']);
    expect(displayedResponseCounts(state,'practice')).toEqual({count:2,answered:1,unanswered:1,planned:1});
  });
  it('retry display updates the failed delivery while successful record stays unchanged', () => {
    const state = run({type:'retry-sample-delivery',id:3});
    expect(state.deliveries.find(d=>d.id===3)).toMatchObject({status:'pending',attempts:2});
    expect(state.deliveries.find(d=>d.id===2)).toEqual(newDemoState().deliveries.find(d=>d.id===2));
  });
  it('links P1 self and P2 co-parents using the S01 roster input identity', () => {
    const participants = Array.from({length:10},(_,i)=>({ id:`P${i+1}`,teamId:'synthetic-team-a',name:`架空選手 ${i+1}` }));
    expect(makeSampleLinks(participants)).toEqual([
      {teamId:'synthetic-team-a',participantId:'P1',accountId:'s01-self',relationship:'self',status:'active'},
      {teamId:'synthetic-team-a',participantId:'P2',accountId:'s01-parent',relationship:'shared',status:'active'},
      {teamId:'synthetic-team-a',participantId:'P2',accountId:'s01-co-parent',relationship:'shared',status:'active'},
    ]);
  });
});
