import type { AnswerRead,ReadResult,ScheduleRead } from '@/lib/attendance-next/data-port';
import type { ProductScheduleRow } from '@/features/attendance-integration/product-schedule-display';
import type { HomeEventRow } from './home-display';
import {projectConfirmedAnswer} from './confirmed-answer-display';
import { validAnswerRead } from '@/lib/attendance-next/answer-values';
import { answerKey, olderAnswer, type NextAnswerBinding } from './next-answer-form';

/** Only convert rows of an explicitly supplied ordinary data result.
 * No source, access rules or data retrieval are implemented here. */
export function nextScheduleRows(result:ReadResult<ScheduleRead>):ProductScheduleRow[]|null {
  if(result.state!=='ready')return null;
  return result.value.rows.map(row=>({
    id:row.occurrenceId,team_id:result.value.teamId,title:row.title,start_at:row.startsAt,end_at:row.endsAt,
    location:null,teams:null,
    // responseCounts is an ordinary whole-occurrence aggregate, not personal myAttendance.
    responseSummary:row.responseCounts,
  }));
}
export interface HomeConfirmation {
  initial: NextAnswerBinding['initial'];
  read: AnswerRead;
}

/** Use one confirmed read for both the personal count and the editor's initial
 * revision. A schedule's whole-event counts never enter this projection. */
export function projectNextHome(
  rows: readonly HomeEventRow[], supplied: readonly NextAnswerBinding[], confirmations: ReadonlyMap<string, HomeConfirmation>,
) {
  const bindings = new Map<string, NextAnswerBinding | null>();
  for (const binding of supplied) {
    const id = answerKey(binding.key);
    if (bindings.has(id)) { bindings.set(id, null); continue; }
    const saved = confirmations.get(id);
    const incoming = binding.initial;
    const newer = saved && (saved.initial === incoming ||
      (incoming.state === 'ready' && validAnswerRead(incoming.value, binding.key) && olderAnswer(incoming.value, saved.read)));
    bindings.set(id, newer ? { ...binding, initial: { state: 'ready', value: saved.read } } : binding);
  }
  const events = rows.map(event => {
    let answered = 0, unconfirmed = 0, openUnanswered = 0;
    const people = event.rows.map(person => {
      const key = { teamId: event.teamId, occurrenceId: event.id, participantId: person.id };
      const binding = bindings.get(answerKey(key));
      const result = binding?.initial;
      const period = binding?.responsePeriod;
      const responseOpen = period === undefined ? event.responseOpen :
        period === 'open' || (period === 'first-until-start' && result?.state === 'ready' && result.value.revision === 0);
      if (result?.state !== 'ready' || !validAnswerRead(result.value, key)) {
        unconfirmed++;
        return { ...person, status: 'unconfirmed', note: '', responseOpen };
      }
      const display = projectConfirmedAnswer(result.value);
      if (display.status !== 'undecided') answered++;
      else if (responseOpen) openUnanswered++;
      return { ...person, ...display, responseOpen };
    });
    return { ...event, rows: people, responseOpen: people.some(person => person.responseOpen), responseCount: {
      target: people.length, answered, unanswered: people.length - answered - unconfirmed, unconfirmed, openUnanswered,
    } };
  });
  return { events, bindings };
}
