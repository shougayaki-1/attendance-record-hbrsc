import type { AccountId, ParticipantId, ParticipantLink, Response, ResponseStatus, OccurrenceId } from '../../../lib/attendance-web/contracts';
import { demoAccounts, demoLinks, demoOccurrences, demoParticipants, demoResponses, demoTargets, demoTeams, sampleMail } from './fixture';

/** In-memory product walkthrough. It is not a service, API, invite generator, or access decision. */
export type InvitationTargetStatus = 'awaiting-recipient' | 'awaiting-team' | 'shared' | 'cancelled' | 'declined';
export interface SampleInvitation { id: number; from: AccountId; to: AccountId; targets: { participantId: ParticipantId; status: InvitationTargetStatus }[] }
export interface EndRequest { id: number; from: AccountId; to: AccountId; participantId: ParticipantId; status: 'pending' | 'accepted' | 'declined' | 'cancelled' }
export interface NotificationPreference { id: number; participantId: ParticipantId; mailbox: typeof sampleMail[number]; active: boolean }
export interface DeliveryPreview { id: number; occurrenceId: OccurrenceId; recipient: string; participantIds: ParticipantId[]; status: 'pending' | 'success' | 'failed'; attempts: number }
export interface DemoState { links: ParticipantLink[]; invitations: SampleInvitation[]; endRequests: EndRequest[]; notificationPreferences: NotificationPreference[]; deliveries: DeliveryPreview[]; responses: Response[]; sequence: number }
export function newDemoState(): DemoState {
  return {
    links: demoLinks.map(l => ({ ...l })), invitations: [], endRequests: [],
    notificationPreferences: [{ id: 1, participantId: 'haru', mailbox: sampleMail[0], active: true }],
    deliveries: [
      { id: 2, occurrenceId: 'practice', recipient: '保護者A（架空）', participantIds: ['haru'], status: 'success', attempts: 1 },
      { id: 3, occurrenceId: 'practice', recipient: '保護者B（架空）', participantIds: ['haru'], status: 'failed', attempts: 1 },
      { id: 4, occurrenceId: 'practice', recipient: sampleMail[0], participantIds: ['haru'], status: 'pending', attempts: 1 },
    ],
    responses: demoResponses.map(r => ({ ...r })), sequence: 5,
  };
}

export const accountName = (id: AccountId) => demoAccounts.find(a => a.id === id)?.displayName ?? '未設定';
export const participantName = (id: ParticipantId) => demoParticipants.find(p => p.id === id)?.name ?? '未設定';
export const teamName = (id: string) => demoTeams.find(t => t.id === id)?.name ?? '未設定';
export const participantLabel = (id: ParticipantId) => {
  const p = demoParticipants.find(item => item.id === id);
  return p ? `${p.name}（${teamName(p.teamId)}）` : '未設定';
};
export const targetStatusLabel: Record<InvitationTargetStatus, string> = {
  'awaiting-recipient': '招待中', 'awaiting-team': '運営確認待ち', shared: '共有中', cancelled: '取り消し済み', declined: '見送り',
};

/** These are presentation selectors for fixtures, not application authorization. */
export function sampleManagedParticipants(state: DemoState, accountId: AccountId) {
  return demoParticipants.filter(p => state.links.some(l => l.participantId === p.id && l.accountId === accountId && l.status === 'active'));
}
export function displayedSharePeople(state: DemoState, participantId: ParticipantId) {
  return state.links.filter(l => l.participantId === participantId && l.status === 'active');
}
export function displayedInvitationTargets(state: DemoState, participantId: ParticipantId) {
  return state.invitations.flatMap(invite => invite.targets.filter(t => t.participantId === participantId).map(target => ({ invite, target })));
}
export function displayedPreviousRecipients(state: DemoState, accountId: AccountId, participantId: ParticipantId) {
  const otherParticipants = sampleManagedParticipants(state, accountId).filter(p => p.id !== participantId).map(p => p.id);
  return demoAccounts.filter(account => account.id !== accountId && state.links.some(l => l.accountId === account.id && otherParticipants.includes(l.participantId) && l.status === 'active') && !state.links.some(l => l.accountId === account.id && l.participantId === participantId && l.status === 'active'));
}
export function visibleDemoEvents(state: DemoState, accountId: AccountId) {
  const mine = sampleManagedParticipants(state, accountId);
  return demoOccurrences.flatMap(occurrence => {
    const teamParticipants = mine.filter(p => p.teamId === occurrence.teamId);
    const targets = teamParticipants.filter(p => demoTargets.some(t => t.occurrenceId === occurrence.id && t.participantId === p.id && t.state === 'active'));
    if (occurrence.audience === 'response-targets' ? !targets.length : !teamParticipants.length) return [];
    const responses = state.responses.filter(r => r.occurrenceId === occurrence.id && targets.some(p => p.id === r.participantId));
    return [{ occurrence, responseTargetIds: targets.map(p => p.id), answeredIds: responses.map(r => r.participantId), unreadAnswerCount: targets.filter(p => !responses.some(r => r.participantId === p.id)).length }];
  });
}
export function displayedResponseCounts(state: DemoState, occurrenceId: OccurrenceId) {
  const targets = demoTargets.filter(t => t.occurrenceId === occurrenceId && t.state === 'active');
  const responses = targets.flatMap(t => state.responses.filter(r => r.occurrenceId === occurrenceId && r.participantId === t.participantId));
  return { count: targets.length, answered: responses.length, unanswered: targets.length - responses.length, planned: responses.filter(r => r.status !== 'absent').length };
}
export function displayedUnanswered(state: DemoState, occurrenceId: OccurrenceId) {
  return demoParticipants.filter(p => demoTargets.some(t => t.occurrenceId === occurrenceId && t.participantId === p.id && t.state === 'active') && !state.responses.some(r => r.occurrenceId === occurrenceId && r.participantId === p.id));
}
export function displayedSharedList(state: DemoState, occurrenceId: OccurrenceId) {
  return demoTargets.filter(t => t.occurrenceId === occurrenceId && t.state === 'active').map(t => {
    const response = state.responses.find(r => r.occurrenceId === occurrenceId && r.participantId === t.participantId);
    return { name: participantName(t.participantId), status: response?.status ?? ('unanswered' as const), sharedNote: response?.sharedNote ?? '' };
  });
}

export type DemoAction =
  | { type: 'link-sample-participant'; accountId: AccountId }
  | { type: 'prepare-sample-invitation'; from: AccountId; to: AccountId; participantIds: ParticipantId[] }
  | { type: 'review-sample-invitation'; id: number; accept: boolean }
  | { type: 'review-sample-team-step'; id: number; participantId: ParticipantId; approve: boolean }
  | { type: 'cancel-sample-invitation'; id: number; participantId: ParticipantId }
  | { type: 'end-own-sample-share'; accountId: AccountId; participantId: ParticipantId }
  | { type: 'request-sample-end'; from: AccountId; to: AccountId; participantId: ParticipantId }
  | { type: 'finish-sample-end-request'; id: number; decision: 'accepted' | 'declined' | 'cancelled' }
  | { type: 'add-sample-notification'; participantId: ParticipantId; mailbox: NotificationPreference['mailbox'] }
  | { type: 'stop-sample-notification'; id: number }
  | { type: 'save-sample-answer'; occurrenceId: OccurrenceId; participantId: ParticipantId; status: ResponseStatus; sharedNote?: string }
  | { type: 'retry-sample-delivery'; id: number }
  | { type: 'reset' };

function materializeSampleShare(state: DemoState, accountId: AccountId, participantId: ParticipantId): ParticipantLink[] {
  const participant = demoParticipants.find(p => p.id === participantId);
  if (!participant) return state.links;
  const existing = state.links.find(l => l.accountId === accountId && l.participantId === participantId);
  if (existing?.status === 'active') return state.links;
  return [...state.links.filter(l => !(l.accountId === accountId && l.participantId === participantId)), { teamId: participant.teamId, accountId, participantId, relationship: 'shared', status: 'active' }];
}
function closeOwnSampleShare(state: DemoState, accountId: AccountId, participantId: ParticipantId): ParticipantLink[] {
  return state.links.map(l => l.accountId === accountId && l.participantId === participantId ? { ...l, status: 'ended' } : l);
}
/** Pure state transitions for the fixed demo. Nothing is sent, stored outside React, or authorized here. */
export function demoReducer(state: DemoState, action: DemoAction): DemoState {
  switch (action.type) {
    case 'reset': return newDemoState();
    case 'link-sample-participant': return { ...state, links: materializeSampleShare(state, action.accountId, 'natsu') };
    case 'prepare-sample-invitation': {
      const candidates = sampleManagedParticipants(state, action.from).map(p => p.id);
      const targets = [...new Set(action.participantIds)].filter(id => candidates.includes(id) && !state.links.some(l => l.participantId === id && l.accountId === action.to && l.status === 'active') && !state.invitations.some(i => i.to === action.to && i.targets.some(t => t.participantId === id && (t.status === 'awaiting-recipient' || t.status === 'awaiting-team'))));
      if (!targets.length || action.from === action.to || !demoAccounts.some(a => a.id === action.to)) return state;
      return { ...state, sequence: state.sequence + 1, invitations: [...state.invitations, { id: state.sequence, from: action.from, to: action.to, targets: targets.map(participantId => ({ participantId, status: 'awaiting-recipient' })) }] };
    }
    case 'review-sample-invitation': {
      const invitation = state.invitations.find(i => i.id === action.id);
      if (!invitation) return state;
      let nextState = state;
      const targets = invitation.targets.map(target => {
        if (target.status !== 'awaiting-recipient') return target;
        const team = demoTeams.find(t => t.id === demoParticipants.find(p => p.id === target.participantId)?.teamId);
        const status: InvitationTargetStatus = !action.accept ? 'declined' : team?.shareApprovalRequired ? 'awaiting-team' : 'shared';
        if (status === 'shared') nextState = { ...nextState, links: materializeSampleShare(nextState, invitation.to, target.participantId) };
        return { ...target, status };
      });
      return { ...nextState, invitations: state.invitations.map(i => i.id === action.id ? { ...i, targets } : i) };
    }
    case 'review-sample-team-step': {
      const invitation = state.invitations.find(i => i.id === action.id);
      const target = invitation?.targets.find(t => t.participantId === action.participantId);
      if (!invitation || target?.status !== 'awaiting-team') return state;
      const links = action.approve ? materializeSampleShare(state, invitation.to, target.participantId) : state.links;
      return { ...state, links, invitations: state.invitations.map(i => i.id === action.id ? { ...i, targets: i.targets.map(t => t.participantId === action.participantId ? { ...t, status: action.approve ? 'shared' : 'declined' } : t) } : i) };
    }
    case 'cancel-sample-invitation': return { ...state, invitations: state.invitations.map(i => i.id === action.id ? { ...i, targets: i.targets.map(t => t.participantId === action.participantId && (t.status === 'awaiting-recipient' || t.status === 'awaiting-team') ? { ...t, status: 'cancelled' } : t) } : i) };
    case 'end-own-sample-share': return { ...state, links: closeOwnSampleShare(state, action.accountId, action.participantId) };
    case 'request-sample-end': {
      if (action.from === action.to || !displayedSharePeople(state, action.participantId).some(l => l.accountId === action.to) || !sampleManagedParticipants(state, action.from).some(p => p.id === action.participantId) || state.endRequests.some(r => r.status === 'pending' && r.to === action.to && r.participantId === action.participantId)) return state;
      return { ...state, sequence: state.sequence + 1, endRequests: [...state.endRequests, { id: state.sequence, ...action, status: 'pending' }] };
    }
    case 'finish-sample-end-request': {
      const request = state.endRequests.find(r => r.id === action.id);
      if (request?.status !== 'pending') return state;
      return { ...state, links: action.decision === 'accepted' ? closeOwnSampleShare(state, request.to, request.participantId) : state.links, endRequests: state.endRequests.map(r => r.id === request.id ? { ...r, status: action.decision } : r) };
    }
    case 'add-sample-notification': {
      if (!sampleMail.includes(action.mailbox) || state.notificationPreferences.some(n => n.active && n.mailbox === action.mailbox && n.participantId === action.participantId)) return state;
      return { ...state, sequence: state.sequence + 1, notificationPreferences: [...state.notificationPreferences, { id: state.sequence, participantId: action.participantId, mailbox: action.mailbox, active: true }] };
    }
    case 'stop-sample-notification': return { ...state, notificationPreferences: state.notificationPreferences.map(n => n.id === action.id ? { ...n, active: false } : n) };
    case 'save-sample-answer': {
      const target = demoTargets.find(t => t.occurrenceId === action.occurrenceId && t.participantId === action.participantId && t.state === 'active');
      if (!target) return state;
      const old = state.responses.find(r => r.occurrenceId === action.occurrenceId && r.participantId === action.participantId);
      const next: Response = { teamId: target.teamId, occurrenceId: target.occurrenceId, participantId: target.participantId, status: action.status, sharedNote: action.sharedNote ?? old?.sharedNote, revision: (old?.revision ?? 0) + 1, updatedAt: '2027-01-04T12:00:00+09:00' };
      return { ...state, responses: [...state.responses.filter(r => !(r.occurrenceId === next.occurrenceId && r.participantId === next.participantId)), next] };
    }
    case 'retry-sample-delivery': return { ...state, deliveries: state.deliveries.map(d => d.id === action.id && d.status === 'failed' ? { ...d, status: 'pending', attempts: d.attempts + 1 } : d) };
  }
}
