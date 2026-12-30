import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { AttendanceDataSource, AnswerSaveCommand, AtomicAnswerOutcome } from '@/lib/attendance-next/data-port';
import { ordinaryPostgresSource, type OrdinaryReadFunctions } from '@/lib/attendance-next/postgres-source';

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
    Functions: OrdinaryReadFunctions;
  };
};
export type OrdinaryReadClient = Pick<SupabaseClient<OrdinaryReadDatabase>, 'rpc'>;

/** Ordinary data adapter for a source already established by the product's approved
 * server boundary. It is dormant until the three read contracts and the single atomic
 * write contract exist and have been reviewed. This function cannot select or widen
 * the caller's authorized data. No route or production initialization invokes it.
 */
export function attendanceNextPostgresSource(
  client: OrdinaryReadClient,
  atomicCommit: (command: AnswerSaveCommand)=>Promise<AtomicAnswerOutcome>,
):AttendanceDataSource {
  return ordinaryPostgresSource({
    attendance_next_roster_read: args => client.rpc('attendance_next_roster_read', args),
    attendance_next_schedule_read: args => client.rpc('attendance_next_schedule_read', args),
    attendance_next_answer_read: args => client.rpc('attendance_next_answer_read', args),
  }, atomicCommit);
}
