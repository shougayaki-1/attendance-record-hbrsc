import type { AnswerValue, RecordCounts } from './event-record-values';

/** Ordinary, purpose-specific product data. These are not identity or access claims. */
export interface OrdinaryRosterRow {
  participantId: string; name: string; dateOfBirth?: string; grade?: number;
  groupIds: readonly string[];
}
export interface RosterRead {
  teamId: string; onDate: string; rows: readonly OrdinaryRosterRow[]; nextCursor: string | null;
}
export interface OccurrenceRow {
  occurrenceId: string; title: string; startsAt: string; endsAt: string | null;
  responseCounts: RecordCounts;
}
export interface ScheduleRead {
  teamId: string; rows: readonly OccurrenceRow[]; nextCursor: string | null;
}
export interface AnswerRead {
  occurrenceId: string; participantId: string; generation: number; revision: number;
  value: AnswerValue | null; awaitingNewAnswer: boolean;
}
export type AnswerSaveResult =
  | { state: 'confirmed' | 'unchanged'; value: AnswerRead }
  | { state: 'conflict'; current?: AnswerRead }
  | { state: 'rejected'; message: string }
  | { state: 'unknown' };
export type ReadResult<T> = { state: 'ready'; value: T } | { state: 'unavailable' | 'unconfirmed'; message: string };
export interface RosterReadRequest { teamId: string; onDate: string; cursor: string | null }
export interface ScheduleReadRequest { teamId: string; from: string; until: string; cursor: string | null }
export interface AnswerDataKey { teamId: string; occurrenceId: string; participantId: string }
export interface AnswerSaveCommand extends AnswerDataKey {
  generation: number; expectedRevision: number; value: AnswerValue;
}
/** The eventual ordinary transaction returns a committed outcome. Never emulate
 * this contract with multiple writes to unconnected tables. */
export type AtomicAnswerOutcome =
  | { state: 'applied' | 'unchanged'; revision: number }
  | { state: 'conflict' }
  | { state: 'rejected'; message: string }
  | { state: 'unknown' };
export interface AttendanceDataSource {
  readRoster(query: RosterReadRequest): Promise<RosterRead | null>;
  readSchedule(query: ScheduleReadRequest): Promise<ScheduleRead | null>;
  readAnswer(query: AnswerDataKey): Promise<AnswerRead | null>;
  commitAnswer(command: AnswerSaveCommand): Promise<AtomicAnswerOutcome>;
}
