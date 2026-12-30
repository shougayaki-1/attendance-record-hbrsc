import { formatJst, shouldHideTime } from '@/lib/date-utils';

interface EventDateFields {
  start_at: string;
  end_at: string | null;
  response_deadline?: string | null;
}

/** Presentation only, for already-loaded event fields. Do not determine response availability. */
export function eventDateDisplay(event: EventDateFields) {
  const startDate = formatJst(event.start_at, 'yyyy年M月d日 (E)');
  const startKey = formatJst(event.start_at, 'yyyy-MM-dd');
  const endKey = formatJst(event.end_at, 'yyyy-MM-dd');
  const allDay = shouldHideTime(event.start_at,event.end_at);
  const startTime = formatJst(event.start_at,'HH:mm');
  const endTime = !event.end_at || !endKey ? '' :
    startKey === endKey ? formatJst(event.end_at,'HH:mm') : formatJst(event.end_at,'M月d日 (E) HH:mm');
  return {
    date: startDate || '日時未設定',
    time: !startTime || allDay ? '' : endTime ? startTime + '〜' + endTime : startTime,
    deadline: formatJst(event.response_deadline,'M月d日 (E) HH:mm'),
  };
}
