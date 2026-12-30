import type { AnswerSaveCommand, AtomicAnswerOutcome } from '@/lib/attendance-next/data-port';
import { ordinaryPostgresSource, type OrdinaryReadFunctions } from '@/lib/attendance-next/postgres-source';
import type { LocalSql } from './database';

// Arguments are bound as psql-quoted JSON. The result is ordinary rows, never
// a client snapshot. Each invocation uses its own session and transaction.
const calls = {
  attendance_next_roster_read: `
    team_id => (q->>'team_id')::uuid, on_date => (q->>'on_date')::date,
    after_participant_id => (q->>'after_participant_id')::uuid, page_limit => (q->>'page_limit')::int`,
  attendance_next_schedule_read: `
    team_id => (q->>'team_id')::uuid, from_time => (q->>'from_time')::timestamptz,
    until_time => (q->>'until_time')::timestamptz,
    after_occurrence_id => (q->>'after_occurrence_id')::uuid, page_limit => (q->>'page_limit')::int`,
  attendance_next_answer_read: `
    team_id => (q->>'team_id')::uuid, occurrence_id => (q->>'occurrence_id')::uuid,
    participant_id => (q->>'participant_id')::uuid`,
} satisfies Record<keyof OrdinaryReadFunctions, string>;

export function localSource(sql: LocalSql) {
  function read<N extends keyof OrdinaryReadFunctions>(name: N) {
    return async (args: OrdinaryReadFunctions[N]['Args']) => {
      const rows = await sql(`
        SELECT coalesce(json_agg(r), '[]') FROM (SELECT :'args'::jsonb AS q) request,
        LATERAL attendance_v2_review.${name}(${calls[name]}) r;
      `, {args: JSON.stringify(args)});
      return {data: JSON.parse(rows) as OrdinaryReadFunctions[N]['Returns'], error: null};
    };
  }

  async function commit(command: AnswerSaveCommand): Promise<AtomicAnswerOutcome> {
    const result = await sql(`
      SELECT attendance_v2_review.attendance_next_answer_commit(
        (q->>'teamId')::uuid, (q->>'occurrenceId')::uuid, (q->>'participantId')::uuid,
        (q->>'generation')::bigint, (q->>'expectedRevision')::bigint,
        q->'value'->>'status', q->'value'->>'sharedNote',
        (q->'value'->>'arrivalAt')::timestamptz, (q->'value'->>'departureAt')::timestamptz)
      FROM (SELECT :'command'::jsonb AS q) request;
    `, {command: JSON.stringify(command)});
    return JSON.parse(result);
  }

  return ordinaryPostgresSource({
    attendance_next_roster_read: read('attendance_next_roster_read'),
    attendance_next_schedule_read: read('attendance_next_schedule_read'),
    attendance_next_answer_read: read('attendance_next_answer_read'),
  }, commit);
}
