import type { ParticipantLink } from '@/lib/attendance-web/contracts';
import { S01_ACCOUNTS } from '@/features/attendance-integration/s01';
import type { WorkspaceState, WorkspaceStore } from '@/features/attendance-integration/workspace-store';
import { counts } from '@/features/attendance-preview/events/model';
import { workspaceEventView } from '@/features/attendance-preview/events/persisted';
import { sampleMail } from './fixture';
import type { EndRequest, InvitationTargetStatus, NotificationPreference } from './model';

/** Shared, fictional workspace only. No connection to production accounts, data, invitations or delivery. */
export type FamilyPanel = 'family' | 'events' | 'single' | 'delivery';
export interface FamilyView { accountId: string; page: FamilyPanel; participantId: string | null; occurrenceId: string | null }
export const defaultFamilyView: FamilyView = { accountId: 's01-self', page: 'family', participantId: null, occurrenceId: null };
const active = (state: WorkspaceState, participantId: string, accountId: string) => state.links.some(l=>l.participantId===participantId&&l.accountId===accountId&&l.status==='active');
export const samplePersonName = (state: WorkspaceState, id: string) => state.roster?.participants.find(p=>p.id===id)?.name ?? '参加者';
export const sampleAccountName = (id: string) => S01_ACCOUNTS.find(a=>a.id===id)?.displayName ?? '合成受信者';
export const samplePersonLabel = (state: WorkspaceState,id: string)=>`${samplePersonName(state,id)}（${state.roster?.team.name ?? 'チーム'}）`;
export const managedPeople = (state:WorkspaceState, accountId:string) => state.roster?.participants.filter(p=>active(state,p.id,accountId)) ?? [];
export const linkedAccounts = (state:WorkspaceState,participantId:string)=>state.links.filter(l=>l.participantId===participantId&&l.status==='active');
export const pendingRecipients = (state:WorkspaceState,accountId:string) => state.family.invitations.filter(i=>i.to===accountId&&i.targets.some(t=>t.status==='awaiting-recipient'));
export const pendingEnds = (state:WorkspaceState,accountId:string)=>state.family.endRequests.filter(r=>r.to===accountId&&r.status==='pending');

export type FamilyCommand =
  | { kind:'view'; patch:Partial<FamilyView> }
  | { kind:'link-sample-self'; participantId:string }
  | { kind:'link-sample-parent'; participantId:string }
  | { kind:'prepare-invite'; from:string; to:string; participantIds:string[] }
  | { kind:'review-invite'; id:number; accept:boolean }
  | { kind:'review-team'; id:number; participantId:string; approve:boolean }
  | { kind:'cancel-invite'; id:number; participantId:string }
  | { kind:'end-own'; accountId:string; participantId:string }
  | { kind:'end-request'; from:string; to:string; participantId:string }
  | { kind:'finish-end'; id:number; decision:Exclude<EndRequest['status'],'pending'> }
  | { kind:'notification-add'; participantId:string; mailbox:NotificationPreference['mailbox'] }
  | { kind:'notification-stop'; id:number }
  | { kind:'prepare-delivery-example'; occurrenceId:string }
  | { kind:'retry-delivery-example'; id:number }
  | { kind:'complete-delivery-example'; id:number; success:boolean };

function addedLink(state: WorkspaceState, participantId:string, accountId:string, relationship:ParticipantLink['relationship']='shared'): ParticipantLink[] {
  const participant=state.roster?.participants.find(p=>p.id===participantId);
  if (!participant || active(state,participantId,accountId)) return state.links;
  return [...state.links.filter(l=>!(l.accountId===accountId&&l.participantId===participantId)),{teamId:participant.teamId, participantId,accountId,relationship,status:'active'}];
}
function endedLink(state:WorkspaceState,participantId:string,accountId:string) { return state.links.map(l=>l.participantId===participantId&&l.accountId===accountId?{...l,status:'ended' as const}:l); }
const knownAccount=(id:string)=>S01_ACCOUNTS.some(a=>a.id===id);
const knownPerson=(s:WorkspaceState,id:string)=>s.roster?.participants.some(p=>p.id===id) ?? false;

/** State projection of normal sample UI actions. The fictional relationships are pre-defined product examples, not access policy. */
export function applyFamilyCommand(state:WorkspaceState, command:FamilyCommand):WorkspaceState {
  const f=state.family;
  switch(command.kind) {
    case 'view': return {...state,family:{...f,view:{...defaultFamilyView,...f.view,...command.patch}}};
    case 'link-sample-self': return {...state,links:addedLink(state,command.participantId,'s01-self','self')};
    case 'link-sample-parent': return {...state,links:addedLink(state,command.participantId,'s01-parent')};
    case 'prepare-invite': {
      const ids=[...new Set(command.participantIds)].filter(id=>knownPerson(state,id)&&active(state,id,command.from)&&!active(state,id,command.to)&&!f.invitations.some(i=>i.to===command.to&&i.targets.some(t=>t.participantId===id&&['awaiting-recipient','awaiting-team'].includes(t.status))));
      if(!knownAccount(command.to)||command.to===command.from||!ids.length)return state;
      return {...state,family:{...f,sequence:f.sequence+1,invitations:[...f.invitations,{id:f.sequence,from:command.from,to:command.to,targets:ids.map(participantId=>({participantId,status:'awaiting-recipient'}))}]}};
    }
    case 'review-invite': {
      const invite=f.invitations.find(i=>i.id===command.id);if(!invite)return state;
      let links=state.links;
      const targets=invite.targets.map(t=>{
        if(t.status!=='awaiting-recipient')return t;
        const status:InvitationTargetStatus= !command.accept?'declined':state.roster?.team.shareApprovalRequired?'awaiting-team':'shared';
        if(status==='shared')links=addedLink({...state,links},t.participantId,invite.to);
        return {...t,status};
      });
      return {...state,links,family:{...f,invitations:f.invitations.map(i=>i.id===invite.id?{...i,targets}:i)}};
    }
    case 'review-team': {
      const invite=f.invitations.find(i=>i.id===command.id);
      if(!invite?.targets.some(t=>t.participantId===command.participantId&&t.status==='awaiting-team'))return state;
      return {...state,links:command.approve?addedLink(state,command.participantId,invite.to):state.links,family:{...f,invitations:f.invitations.map(i=>i.id===command.id?{...i,targets:i.targets.map(t=>t.participantId===command.participantId?{...t,status:command.approve?'shared':'declined'}:t)}:i)}};
    }
    case 'cancel-invite': return {...state,family:{...f,invitations:f.invitations.map(i=>i.id===command.id?{...i,targets:i.targets.map(t=>t.participantId===command.participantId&&['awaiting-recipient','awaiting-team'].includes(t.status)?{...t,status:'cancelled'}:t)}:i)}};
    case 'end-own':return {...state,links:endedLink(state,command.participantId,command.accountId)};
    case 'end-request':{
      if(command.from===command.to||!active(state,command.participantId,command.from)||!active(state,command.participantId,command.to)||f.endRequests.some(r=>r.status==='pending'&&r.to===command.to&&r.participantId===command.participantId))return state;
      return {...state,family:{...f,sequence:f.sequence+1,endRequests:[...f.endRequests,{id:f.sequence,from:command.from,to:command.to,participantId:command.participantId,status:'pending'}]}};
    }
    case 'finish-end':{
      const request=f.endRequests.find(r=>r.id===command.id&&r.status==='pending');if(!request)return state;
      return {...state,links:command.decision==='accepted'?endedLink(state,request.participantId,request.to):state.links,family:{...f,endRequests:f.endRequests.map(r=>r.id===request.id?{...r,status:command.decision}:r)}};
    }
    case 'notification-add':{
      if(!knownPerson(state,command.participantId)||!sampleMail.includes(command.mailbox)||f.notificationPreferences.some(n=>n.active&&n.participantId===command.participantId&&n.mailbox===command.mailbox))return state;
      return {...state,family:{...f,sequence:f.sequence+1,notificationPreferences:[...f.notificationPreferences,{id:f.sequence,participantId:command.participantId,mailbox:command.mailbox,active:true}]}};
    }
    case 'notification-stop':return {...state,family:{...f,notificationPreferences:f.notificationPreferences.map(n=>n.id===command.id?{...n,active:false}:n)}};
    case 'prepare-delivery-example':{
      const event=state.events.find(e=>e.occurrence.id===command.occurrenceId&&e.occurrence.status==='published');if(!event)return state;
      const targets=event.slots.filter(s=>s.state==='active').map(s=>s.participantId);
      const recipients=new Map<string,Set<string>>();
      const add=(recipient:string,id:string)=>{if(!recipients.has(recipient))recipients.set(recipient,new Set());recipients.get(recipient)!.add(id);};
      for(const link of state.links)if(link.status==='active'&&targets.includes(link.participantId))add(sampleAccountName(link.accountId),link.participantId);
      for(const dest of f.notificationPreferences)if(dest.active&&targets.includes(dest.participantId))add(dest.mailbox,dest.participantId);
      let sequence=f.sequence;const rows=[...recipients].filter(([recipient])=>!f.deliveries.some(row=>row.occurrenceId===event.occurrence.id&&row.recipient===recipient)).map(([recipient,participantIds])=>({id:sequence++,occurrenceId:event.occurrence.id,recipient,participantIds:[...participantIds],status:'pending' as const,attempts:1}));
      if(!rows.length)return state;
      return {...state,family:{...f,sequence,deliveries:[...f.deliveries,...rows]}};
    }
    case 'retry-delivery-example':return {...state,family:{...f,deliveries:f.deliveries.map(d=>d.id===command.id&&d.status==='failed'?{...d,status:'pending',attempts:d.attempts+1}:d)}};
    case 'complete-delivery-example':return {...state,family:{...f,deliveries:f.deliveries.map(d=>d.id===command.id&&d.status==='pending'?{...d,status:command.success?'success':'failed'}:d)}};
  }
}
export function familyWorkspaceCommand(store:WorkspaceStore,expectedRevision:number,command:FamilyCommand) {
  return store.update(expectedRevision,state=>applyFamilyCommand(state,command));
}

/** Team-visible content and current valid answers are supplied by the event record, not copied into the family store. */
export function familyEventOverview(state:WorkspaceState,accountId:string) {
  return state.events.flatMap(record=>{
    const overview=workspaceEventView(state,record.occurrence.id,accountId);
    return overview?.view.bodyVisible?[{record:overview.record,responseIds:overview.view.responseIds,unfinishedIds:overview.view.unfinishedIds}]:[];
  });
}
export function deliveryOverview(state:WorkspaceState,occurrenceId:string) {
  const record=state.events.find(e=>e.occurrence.id===occurrenceId);
  if(!record)return null;
  const unanswered=record.slots.filter(s=>s.state==='active'&&(!record.currentAnswers.some(a=>a.participantId===s.participantId)||record.requiresAnswerAgain.includes(s.participantId)));
  return {record,counts:counts(record),unanswered,deliveries:state.family.deliveries.filter(d=>d.occurrenceId===occurrenceId)};
}
