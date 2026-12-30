'use client';
import { useRouter } from 'next/navigation';
import { updateAttendance } from '@/actions/family-actions';
import { NextAnswerControl } from '@/features/attendance-navigation/NextAnswerControl';
import type { NextAnswerBinding } from '@/features/attendance-navigation/next-answer-form';
import type { AnswerRead } from '@/lib/attendance-next/data-port';
import { AnswerControl } from '@/features/attendance-navigation/AnswerControl';

type Props = {
  eventId:string;memberId:string;initialStatus:string;initialNote:string;
  disabled?:boolean;disabledMessage?:string;
  nextAnswer?:NextAnswerBinding;
  onNextConfirmed?:(read:AnswerRead)=>void;
};
/** The existing server action resolves void. Keep one ordinary refresh after completion
 * to update the saved values, counts and other consumers; no fabricated confirmed value.
 */
export function AttendanceToggle({eventId,memberId,initialStatus,initialNote,disabled,disabledMessage,nextAnswer,onNextConfirmed}:Props) {
  const router=useRouter();
  if(nextAnswer){
    if(nextAnswer.key.occurrenceId!==eventId||nextAnswer.key.participantId!==memberId)return <p role="alert">回答の表示対象を確認できません。</p>;
    return <NextAnswerControl key={eventId+':'+memberId} binding={nextAnswer} disabled={disabled} disabledMessage={disabledMessage} onConfirmed={onNextConfirmed}/>;
  }
  return <AnswerControl key={eventId+':'+memberId} initialStatus={initialStatus} initialNote={initialNote}
    disabled={disabled} disabledMessage={disabledMessage}
    onSave={async value=>{await updateAttendance(eventId,memberId,value.status,value.note);router.refresh();}}
    onReadAgain={()=>window.location.reload()}/>;
}
