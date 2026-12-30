import type { Participant, ParticipantLink } from '../../../lib/attendance-web/contracts';

/** Adapter for the S01 ten-participant synthetic roster, not an account-linking API. */
export function makeSampleLinks(participants: readonly Participant[]): ParticipantLink[] {
  const [first, second] = participants;
  const links: ParticipantLink[] = [];
  if (first) links.push({ teamId: first.teamId, participantId: first.id, accountId: 's01-self', relationship: 'self', status: 'active' });
  if (second) links.push(
    { teamId: second.teamId, participantId: second.id, accountId: 's01-parent', relationship: 'shared', status: 'active' },
    { teamId: second.teamId, participantId: second.id, accountId: 's01-co-parent', relationship: 'shared', status: 'active' },
  );
  return links;
}
