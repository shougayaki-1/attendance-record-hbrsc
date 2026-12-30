import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { AttendanceDataSource, AnswerSaveCommand, AtomicAnswerOutcome } from '@/lib/attendance-next/data-port';
import {
  answerRowToRead, rosterRowsToRead, scheduleRowsToRead,
  type AnswerDbRow, type DatedRosterDbRow, type ScheduleDbRow,
} from '@/lib/attendance-next/postgres-row-adapter';

/** Expected ordinary result relations of the future approved product data provider.
 * This is NOT a claim that these functions are provisioned on the current database.
 * No existing client is cast, changed, or created, and there is no default connection.
 */
export type OrdinaryReadDatabase = {
  public: {
    Tables: Record<never,never>;
    Views: Record<never,never>;
    Enums: Record<never,never>;
    CompositeTypes: Record<never,never>;
    Functions: {
      attendance_next_roster_read: { Args:{team_id:string;on_date:string;after_participant_id:string|null;page_limit:number}; Returns:DatedRosterDbRow[] };
      attendance_next_schedule_read: { Args:{team_id:string;from_time:string;until_time:string;after_occurrence_id:string|null;page_limit:number}; Returns:ScheduleDbRow[] };
      attendance_next_answer_read: { Args:{team_id:string;occurrence_id:string;participant_id:string}; Returns:AnswerDbRow[] };
    };
  };
};
export type OrdinaryReadClient = Pick<SupabaseClient<OrdinaryReadDatabase>, 'rpc'>;
const pageSize=50;

/** Ordinary data adapter for a source already established by the product's approved
 * server boundary. It is dormant until the three read contracts and the single atomic
 * write contract exist and have been reviewed. This function cannot select or widen
 * the caller's authorized data. No route or production initialization invokes it.
 */
export function attendanceNextPostgresSource(
  client: OrdinaryReadClient,
  atomicCommit: (command: AnswerSaveCommand)=>Promise<AtomicAnswerOutcome>,
):AttendanceDataSource {
  return {
    async readRoster(query) {
      const response=await client.rpc('attendance_next_roster_read',{
        team_id:query.teamId,on_date:query.onDate,after_participant_id:query.cursor,page_limit:pageSize+1,
      });
      return response.error||!response.data?null:rosterRowsToRead(query.teamId,query.onDate,response.data,pageSize);
    },
    async readSchedule(query) {
      const response=await client.rpc('attendance_next_schedule_read',{
        team_id:query.teamId,from_time:query.from,until_time:query.until,after_occurrence_id:query.cursor,page_limit:pageSize+1,
      });
      return response.error||!response.data?null:scheduleRowsToRead(query.teamId,response.data,pageSize);
    },
    async readAnswer(query) {
      const response=await client.rpc('attendance_next_answer_read',{
        team_id:query.teamId,occurrence_id:query.occurrenceId,participant_id:query.participantId,
      });
      const row=response.data?.length===1?response.data[0]:undefined;
      return response.error||!row?null:answerRowToRead(row);
    },
    // A real product transaction provider is mandatory. Do not emulate it via ordinary
    // multi-step API requests, fallback to a different client, or pretend successful writes.
    commitAnswer:atomicCommit,
  };
}
