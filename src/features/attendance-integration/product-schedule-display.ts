import type { RecordCounts } from '@/lib/attendance-next/event-record-values';
import type { EventWithMyAttendance, EventWithTeam } from '@/types/app';

/** Presentation-only projection of rows supplied by the existing product route.
 * The caller retains its existing selection rules and data sources. No new
 * audience, target, effective enrollment, or response history is inferred. */
export type ProductScheduleRow = Pick<EventWithMyAttendance,
  'id' | 'team_id' | 'title' | 'start_at' | 'end_at' | 'location' | 'teams' | 'myAttendance'> & {responseSummary?:RecordCounts};
export type ProductCalendarMarker = Pick<Partial<EventWithTeam>, 'id' | 'team_id' | 'start_at'>;

export function projectScheduleRows(rows: readonly ProductScheduleRow[]): ProductScheduleRow[] {
  return rows.map(({ id, team_id, title, start_at, end_at, location, teams, myAttendance, responseSummary }) => ({
    id, team_id, title, start_at, end_at, location,
    teams: teams ? { name: teams.name, logo_url: teams.logo_url } : null,
    ...(responseSummary === undefined ? {} : { responseSummary:{...responseSummary} }),
    ...(myAttendance === undefined ? {} : { myAttendance: {
      required: myAttendance.required, completed: myAttendance.completed,
    } }),
  }));
}

/** Calendar markers do not need the complete matching event or answer details. */
export function projectCalendarMarkers(rows: readonly ProductCalendarMarker[]): ProductCalendarMarker[] {
  return rows.map(({ id, team_id, start_at }) => ({ id, team_id, start_at }));
}
