import type { AttendanceDataSource } from './data-port';
import {
  answerRowToRead, rosterRowsToRead, scheduleRowsToRead,
  type AnswerDbRow, type DatedRosterDbRow, type ScheduleDbRow,
} from './postgres-row-adapter';

export type OrdinaryReadFunctions = {
  attendance_next_roster_read: {
    Args: {team_id:string; on_date:string; after_participant_id:string|null; page_limit:number};
    Returns: DatedRosterDbRow[];
  };
  attendance_next_schedule_read: {
    Args: {team_id:string; from_time:string; until_time:string; after_occurrence_id:string|null; page_limit:number};
    Returns: ScheduleDbRow[];
  };
  attendance_next_answer_read: {
    Args: {team_id:string; occurrence_id:string; participant_id:string};
    Returns: AnswerDbRow[];
  };
};

export type PostgresReads = {
  [N in keyof OrdinaryReadFunctions]: (args: OrdinaryReadFunctions[N]['Args']) =>
    PromiseLike<{data: OrdinaryReadFunctions[N]['Returns'] | null; error: unknown}>;
};

const pageSize = 50;

/** Transport-independent row projections. This does not choose a database or a client. */
export function ordinaryPostgresSource(
  reads: PostgresReads, commitAnswer: AttendanceDataSource['commitAnswer'],
): AttendanceDataSource {
  return {
    async readRoster(query) {
      const {data, error} = await reads.attendance_next_roster_read({
        team_id: query.teamId, on_date: query.onDate, after_participant_id: query.cursor, page_limit: pageSize + 1,
      });
      return error || !data ? null : rosterRowsToRead(query.teamId, query.onDate, data, pageSize);
    },
    async readSchedule(query) {
      const {data, error} = await reads.attendance_next_schedule_read({
        team_id: query.teamId, from_time: query.from, until_time: query.until,
        after_occurrence_id: query.cursor, page_limit: pageSize + 1,
      });
      return error || !data ? null : scheduleRowsToRead(query.teamId, data, pageSize);
    },
    async readAnswer(query) {
      const {data, error} = await reads.attendance_next_answer_read({
        team_id: query.teamId, occurrence_id: query.occurrenceId, participant_id: query.participantId,
      });
      const row = data?.length === 1 ? data[0] : undefined;
      return error || !row ? null : answerRowToRead(row);
    },
    commitAnswer,
  };
}
