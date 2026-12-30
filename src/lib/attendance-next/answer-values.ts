import type { AnswerDataKey, AnswerRead } from './data-port';
import type { AnswerValue } from './event-record-values';
import { validInstant } from './ordinary-datetime';

export const maxSharedNoteLength = 500;

export function validAnswerValue(value: AnswerValue): boolean {
  if (!value || (value.sharedNote !== undefined &&
    (typeof value.sharedNote !== 'string' || value.sharedNote.length > maxSharedNoteLength))) return false;
  switch (value.status) {
    case 'present':
    case 'absent':
      return value.arrivalAt === undefined && value.departureAt === undefined;
    case 'late':
      return value.departureAt === undefined && value.arrivalAt !== undefined && validInstant(value.arrivalAt);
    case 'early-leave':
      return value.arrivalAt === undefined && value.departureAt !== undefined && validInstant(value.departureAt);
    default:
      return false;
  }
}

export function validAnswerRead(
  read: AnswerRead | null, key: Pick<AnswerDataKey, 'occurrenceId' | 'participantId'>,
): read is AnswerRead {
  return !!read && read.occurrenceId === key.occurrenceId && read.participantId === key.participantId
    && Number.isSafeInteger(read.generation) && read.generation > 0
    && Number.isSafeInteger(read.revision) && typeof read.awaitingNewAnswer === 'boolean'
    && (read.value === null ? read.revision === 0 : read.revision > 0 && validAnswerValue(read.value));
}

function sameInstant(a?: string, b?: string): boolean {
  if (a === undefined || b === undefined) return a === b;
  return validInstant(a) && validInstant(b) && Date.parse(a) === Date.parse(b);
}

/** A database offset or fractional-second spelling must not create another revision. */
export function sameAnswerValue(a: AnswerValue | null, b: AnswerValue | null): boolean {
  if (a === null || b === null) return a === b;
  return a.status === b.status && a.sharedNote === b.sharedNote
    && sameInstant(a.arrivalAt, b.arrivalAt) && sameInstant(a.departureAt, b.departureAt);
}
