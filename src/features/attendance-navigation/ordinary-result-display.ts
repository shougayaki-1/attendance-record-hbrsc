import { indexFirstAttendance } from '@/lib/attendance-utils';
import { summarizeResponseValues, type ResponseDisplayStatus } from '@/lib/attendance-next/event-record-values';
import type { Attendance } from '@/types/app';

/** Values already supplied to the existing ordinary results screen. No target selection, data
 * requests or persisted history. Existing list/CSV first-row semantics remain the source.
 */
type LegacyStatus=Attendance['status'];
export function legacyDisplayStatus(status:LegacyStatus|undefined):ResponseDisplayStatus {
  if(status==='early_leave')return 'early-leave';
  return status??'undecided';
}
export function summarizeSuppliedResults(members:readonly {id:string}[], attendances:readonly Pick<Attendance,'member_id'|'status'>[]) {
  const attendanceIndex=indexFirstAttendance(attendances);
  return summarizeIndexedResults(members,attendanceIndex);
}
export function summarizeIndexedResults(members:readonly {id:string}[],attendanceIndex:ReadonlyMap<string,Pick<Attendance,'status'>>){
  return summarizeResponseValues([
    ...new Set(members.map(m=>m.id)),
  ].map(id=>legacyDisplayStatus(attendanceIndex.get(id)?.status)));
}
