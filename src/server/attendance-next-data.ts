import 'server-only';
import { ordinaryDataBoundary } from '@/lib/attendance-next/ordinary-data-boundary';
import type { AttendanceDataSource } from '@/lib/attendance-next/data-port';

/** Product server integration point. The existing approved server boundary must supply
 * the purpose-specific source after ordinary context selection. The new schema is not
 * provisioned or connected: no default client, service-role fallback, network endpoint,
 * or runtime wiring is enabled here. */
export function attendanceNextData(source?: AttendanceDataSource) {
  return ordinaryDataBoundary(source);
}
