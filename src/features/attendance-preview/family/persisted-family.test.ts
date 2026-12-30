import { describe, expect, it } from 'vitest';
import { createWorkspaceStore, newWorkspace, type WorkspaceStorage, type WorkspaceState } from '@/features/attendance-integration/workspace-store';
import { makeTenPersonRoster } from '@/features/attendance-roster/fixtures';
import { eventWorkspaceCommand } from '@/features/attendance-preview/events/persisted';
import { sampleDraft } from '@/features/attendance-preview/events/fixtures';
import { applyFamilyCommand, deliveryOverview, familyEventOverview, familyWorkspaceCommand, managedPeople, type FamilyCommand } from './persisted-family';
import { sampleMail } from './fixture';

function workspace(strict=false){
  let data:string|null=null;
  const storage:WorkspaceStorage={read:()=>data,write:json=>{data=json;}};
  const store=createWorkspaceStore(storage);
  const roster=makeTenPersonRoster();
  roster.team.shareApprovalRequired=strict;
  expect(store.update(0,current=>({...current,roster,selectedTeamId:roster.team.id})).state).toBe('confirmed');
  return {store,storage};
}
function link(state:WorkspaceState){return applyFamilyCommand(applyFamilyCommand(state,{kind:'link-sample-self',participantId:'P1'}),{kind:'link-sample-parent',participantId:'P2'});}
function pub(store:ReturnType<typeof createWorkspaceStore>,id='PRACTICE',fixed?:string[]){
  const roster=store.getSnapshot().roster!;
  const draft={...sampleDraft(roster.team,id),title:'練習',targetPlan:fixed?{mode:'fixed' as const,participantIds:fixed}:{mode:'all' as const},audience:'team-all' as const,targetMode:fixed?'fixed' as const:'dynamic' as const};
  const result=eventWorkspaceCommand(store,store.getSnapshot().revision,{kind:'publish',draft});
  expect(result.state).toBe('confirmed');
}
function apply(store:ReturnType<typeof createWorkspaceStore>,cmd:FamilyCommand){return familyWorkspaceCommand(store,store.getSnapshot().revision,cmd);}
const people=(state:WorkspaceState,accountId:string)=>managedPeople(state,accountId).map(p=>p.id);

describe('single persisted synthetic family and event state',()=>{
  it('starts without links; participant linkage is explicit and IDs match S01 roster',()=>{
    const {store,storage}=workspace();
    expect(store.getSnapshot().links).toHaveLength(0);
    apply(store,{kind:'link-sample-self',participantId:'P1'});apply(store,{kind:'link-sample-parent',participantId:'P2'});
    const restored=createWorkspaceStore(storage).getSnapshot();
    expect(people(restored,'s01-self')).toEqual(['P1']);expect(people(restored,'s01-parent')).toEqual(['P2']);
    expect(restored.roster?.participants).toHaveLength(10);
    expect(restored.family).not.toHaveProperty('links');expect(restored.family).not.toHaveProperty('responses');
  });
  it('one invite is confirmed in normal team and second shared account can invite',()=>{
    const {store,storage}=workspace();store.update(store.getSnapshot().revision,link);
    apply(store,{kind:'prepare-invite',from:'s01-parent',to:'s01-co-parent',participantIds:['P2']});
    const id=store.getSnapshot().family.invitations[0]!.id;
    apply(store,{kind:'review-invite',id,accept:true});
    const reopened=createWorkspaceStore(storage);expect(people(reopened.getSnapshot(),'s01-co-parent')).toEqual(['P2']);
    apply(reopened,{kind:'prepare-invite',from:'s01-co-parent',to:'s01-self',participantIds:['P2']});
    expect(reopened.getSnapshot().family.invitations).toHaveLength(2);
  });
  it('strict approval is read from roster settings and persists pending state',()=>{
    const {store,storage}=workspace(true);store.update(store.getSnapshot().revision,link);
    apply(store,{kind:'prepare-invite',from:'s01-parent',to:'s01-co-parent',participantIds:['P2']});
    const id=store.getSnapshot().family.invitations[0]!.id;apply(store,{kind:'review-invite',id,accept:true});
    const reopened=createWorkspaceStore(storage);expect(reopened.getSnapshot().family.invitations[0]?.targets[0]?.status).toBe('awaiting-team');
    expect(people(reopened.getSnapshot(),'s01-co-parent')).toEqual([]);
    apply(reopened,{kind:'review-team',id,participantId:'P2',approve:true});expect(people(reopened.getSnapshot(),'s01-co-parent')).toEqual(['P2']);
  });
  it('two siblings can be selected together and one child can be shared separately',()=>{
    const {store,storage}=workspace();store.update(store.getSnapshot().revision,link);apply(store,{kind:'link-sample-parent',participantId:'P3'});
    apply(store,{kind:'prepare-invite',from:'s01-parent',to:'s01-co-parent',participantIds:['P2']});
    const invite=store.getSnapshot().family.invitations[0]!;apply(store,{kind:'review-invite',id:invite.id,accept:true});
    expect(people(store.getSnapshot(),'s01-co-parent')).toEqual(['P2']);
    apply(store,{kind:'prepare-invite',from:'s01-parent',to:'s01-self',participantIds:['P2','P3']});
    const restored=createWorkspaceStore(storage).getSnapshot();expect(restored.family.invitations[1]?.targets.map(t=>t.participantId)).toEqual(['P2','P3']);
    expect(people(restored,'s01-self')).toEqual(['P1']);
  });
  it('newly linked member does not automatically expand pending or shared invitations',()=>{
    const {store}=workspace();store.update(store.getSnapshot().revision,link);
    apply(store,{kind:'prepare-invite',from:'s01-parent',to:'s01-co-parent',participantIds:['P2']});
    apply(store,{kind:'link-sample-parent',participantId:'P3'});
    expect(store.getSnapshot().family.invitations[0]?.targets.map(t=>t.participantId)).toEqual(['P2']);
  });
  it('P6 pending end request reloads; refusal and cancellation preserve co-parent link',()=>{
    const {store,storage}=workspace();store.update(store.getSnapshot().revision,link);
    apply(store,{kind:'prepare-invite',from:'s01-parent',to:'s01-co-parent',participantIds:['P2']});
    apply(store,{kind:'review-invite',id:store.getSnapshot().family.invitations[0]!.id,accept:true});
    apply(store,{kind:'end-request',from:'s01-parent',to:'s01-co-parent',participantId:'P2'});
    const restored=createWorkspaceStore(storage);const request=restored.getSnapshot().family.endRequests[0]!;expect(request.status).toBe('pending');expect(people(restored.getSnapshot(),'s01-co-parent')).toEqual(['P2']);
    apply(restored,{kind:'finish-end',id:request.id,decision:'declined'});expect(people(restored.getSnapshot(),'s01-co-parent')).toEqual(['P2']);
    apply(restored,{kind:'end-request',from:'s01-parent',to:'s01-co-parent',participantId:'P2'});const req=restored.getSnapshot().family.endRequests[1]!;
    apply(restored,{kind:'finish-end',id:req.id,decision:'cancelled'});expect(people(restored.getSnapshot(),'s01-co-parent')).toEqual(['P2']);
  });
  it('P6 acceptance ends exactly one relation; own ending and invite cancel leave answers',()=>{
    const {store,storage}=workspace();store.update(store.getSnapshot().revision,link);pub(store);
    apply(store,{kind:'prepare-invite',from:'s01-parent',to:'s01-co-parent',participantIds:['P2']});apply(store,{kind:'review-invite',id:store.getSnapshot().family.invitations[0]!.id,accept:true});
    eventWorkspaceCommand(store,store.getSnapshot().revision,{kind:'answer',occurrenceId:'PRACTICE',input:{participantId:'P2',status:'present',expectedRevision:0}});
    const answer=structuredClone(store.getSnapshot().events[0]!.currentAnswers);
    apply(store,{kind:'end-request',from:'s01-parent',to:'s01-co-parent',participantId:'P2'});apply(store,{kind:'finish-end',id:store.getSnapshot().family.endRequests[0]!.id,decision:'accepted'});
    apply(store,{kind:'prepare-invite',from:'s01-parent',to:'s01-co-parent',participantIds:['P2']});apply(store,{kind:'cancel-invite',id:store.getSnapshot().family.invitations[1]!.id,participantId:'P2'});
    apply(store,{kind:'end-own',accountId:'s01-parent',participantId:'P2'});
    const reopened=createWorkspaceStore(storage).getSnapshot();expect(people(reopened,'s01-parent')).toEqual([]);expect(people(reopened,'s01-co-parent')).toEqual([]);expect(people(reopened,'s01-self')).toEqual(['P1']);expect(reopened.events[0]!.currentAnswers).toEqual(answer);
  });
  it('single-view and family answer dispatch share one EventRecord after revisit',()=>{
    const {store,storage}=workspace();store.update(store.getSnapshot().revision,link);pub(store);
    const save=eventWorkspaceCommand(store,store.getSnapshot().revision,{kind:'answer',occurrenceId:'PRACTICE',input:{participantId:'P1',status:'present',expectedRevision:0}});expect(save.state).toBe('confirmed');
    const restored=createWorkspaceStore(storage);expect(familyEventOverview(restored.getSnapshot(),'s01-self')[0]?.record.currentAnswers[0]?.status).toBe('present');
    const edited=eventWorkspaceCommand(restored,restored.getSnapshot().revision,{kind:'answer',occurrenceId:'PRACTICE',input:{participantId:'P1',status:'absent',expectedRevision:1}});expect(edited.state).toBe('confirmed');
    expect(deliveryOverview(restored.getSnapshot(),'PRACTICE')?.counts).toMatchObject({target:10,answered:1,unanswered:9});
    expect(restored.getSnapshot().events[0]?.currentAnswers).toHaveLength(1);expect(restored.getSnapshot().events[0]?.answerHistory).toHaveLength(2);
  });
  it('team-visible event may have no answer row for a linked person',()=>{
    const {store}=workspace();store.update(store.getSnapshot().revision,link);pub(store,'FIXED',['P2']);
    const rows=familyEventOverview(store.getSnapshot(),'s01-self');expect(rows).toHaveLength(1);expect(rows[0]?.responseIds).toEqual([]);expect(rows[0]?.unfinishedIds).toEqual([]);
  });
  it('notification preferences and synthetic delivery status persist without adding links',()=>{
    const {store,storage}=workspace();store.update(store.getSnapshot().revision,link);pub(store);
    apply(store,{kind:'notification-add',participantId:'P2',mailbox:sampleMail[0]});
    const linked=structuredClone(store.getSnapshot().links);
    apply(store,{kind:'prepare-delivery-example',occurrenceId:'PRACTICE'});const records=store.getSnapshot().family.deliveries;
    const first=records[0]!;const second=records[1]!;apply(store,{kind:'complete-delivery-example',id:first.id,success:true});apply(store,{kind:'complete-delivery-example',id:second.id,success:false});
    const reopened=createWorkspaceStore(storage);apply(reopened,{kind:'retry-delivery-example',id:second.id});apply(reopened,{kind:'notification-stop',id:reopened.getSnapshot().family.notificationPreferences[0]!.id});
    expect(reopened.getSnapshot().family.deliveries.find(d=>d.id===first.id)?.status).toBe('success');expect(reopened.getSnapshot().family.deliveries.find(d=>d.id===second.id)).toMatchObject({status:'pending',attempts:2});
    expect(reopened.getSnapshot().links).toEqual(linked);expect(deliveryOverview(reopened.getSnapshot(),'PRACTICE')?.counts.unanswered).toBe(10);
  });
  it('view selection reopens with the same account, participant and event; empty default contains no duplicate records',()=>{
    const {store,storage}=workspace();store.update(store.getSnapshot().revision,link);pub(store);
    apply(store,{kind:'view',patch:{accountId:'s01-parent',page:'delivery',participantId:'P2',occurrenceId:'PRACTICE'}});
    expect(createWorkspaceStore(storage).getSnapshot().family.view).toEqual({accountId:'s01-parent',page:'delivery',participantId:'P2',occurrenceId:'PRACTICE'});
    expect(newWorkspace().family).not.toHaveProperty('responses');
  });
});
