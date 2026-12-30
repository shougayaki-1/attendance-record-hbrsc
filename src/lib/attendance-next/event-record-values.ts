/** Ordinary attendance record values for the next Web database design review.
 * No persistence, runtime service, user identity or access decision is defined here.
 * An already selected finalized record must not depend on the current roster.
 */
export type PlannedStatus = 'present' | 'absent' | 'late' | 'early-leave';
export type ResponsePeriod = 'open' | 'closed' | 'first-until-start';
export type TargetPlan =
  | { mode: 'all' }
  | { mode: 'fixed'; participantIds: readonly string[] }
  | { mode: 'conditions'; conditions: readonly { grades: readonly number[]; groupIds: readonly string[] }[];
      explicitParticipantIds: readonly string[] };
export interface AnswerValue {
  status: PlannedStatus;
  sharedNote?: string;
  arrivalAt?: string;
  departureAt?: string;
}
export interface RecordedTargetValue {
  participantId: string;
  /** Increments for each new continuous target relationship, not each edit. */
  generation: number;
  participantName: string;
  grade?: number;
  groupIds: readonly string[];
}
export interface RecordedAnswerValue {
  participantId: string;
  targetGeneration: number;
  answerRevision: number;
  value: AnswerValue;
  /** A prior answer stays in the record even if a new answer is requested. */
  awaitingNewAnswer: boolean;
}
export interface FinalRecordValues {
  occurrenceId: string;
  recordVersion: number;
  confirmedAt: string;
  targets: readonly RecordedTargetValue[];
  answers: readonly RecordedAnswerValue[];
}
export type RecordCounts = {
  target: number; answered: number; unanswered: number; plannedPresent: number;
};

/** A finalized version's ordinary statistics. Target generation is an explicit historical
 * relation value, not a viewer or account field. Histories of previous target generations
 * are never counted as a new current answer by this display helper. */
export function recordedCounts(record: FinalRecordValues): RecordCounts {
  const targets = new Map(record.targets.map(t=>[t.participantId,t.generation]));
  if (targets.size !== record.targets.length || new Set(record.answers.map(a=>a.participantId)).size!==record.answers.length) {
    throw new Error('確定版の重複する記録を確認してください。');
  }
  if (record.answers.some(a=>targets.get(a.participantId)!==a.targetGeneration)) {
    throw new Error('確定版の対象と回答記録の版を確認してください。');
  }
  const answered=record.answers.filter(a=>!a.awaitingNewAnswer).map(a=>a.value.status);
  const summary=summarizeResponseValues(answered, targets.size-answered.length);
  return {target:summary.target,answered:summary.answered,
    unanswered:summary.unanswered,plannedPresent:summary.plannedPresent};
}

/** Presentation of a supplied list of response statuses, not a target selection algorithm.
 * Undecided/missing values remain unanswered; late/early leave are plans to attend.
 */
export type ResponseDisplayStatus = PlannedStatus|'undecided';
export function summarizeResponseValues(statuses: readonly ResponseDisplayStatus[], unrecorded=0) {
  const counts={present:0,absent:0,late:0,'early-leave':0,undecided:unrecorded};
  for(const status of statuses) counts[status]++;
  const target=statuses.length+unrecorded;
  const answered=target-counts.undecided;
  return {counts,target,answered,unanswered:counts.undecided,
    plannedPresent:counts.present+counts.late+counts['early-leave']};
}
