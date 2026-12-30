'use client';
import { useRouter } from 'next/navigation';
import { updateAttendance } from '@/actions/family-actions';
import { AnswerControl } from '@/features/attendance-navigation/AnswerControl';

type Props = {
  eventId:string;memberId:string;initialStatus:string;initialNote:string;
  disabled?:boolean;disabledMessage?:string;
};
/** The existing server action resolves void. Keep one ordinary refresh after completion
 * to update the saved values, counts and other consumers; no fabricated confirmed value.
 */
export function AttendanceToggle({eventId,memberId,initialStatus,initialNote,disabled,disabledMessage}:Props) {
  const router=useRouter();
  return <AnswerControl key={eventId+':'+memberId} initialStatus={initialStatus} initialNote={initialNote}
    disabled={disabled} disabledMessage={disabledMessage}
    onSave={async value=>{await updateAttendance(eventId,memberId,value.status,value.note);router.refresh();}}
    onReadAgain={()=>window.location.reload()}/>;
}
