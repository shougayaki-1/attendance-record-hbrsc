/** Shared Attendance Web redesign terminology. Data-only; no runtime access decision. */
export type AccountId = string;
export type TeamId = string;
export type ParticipantId = string;
export type GroupId = string;
export type OccurrenceId = string;
export type DateKey = string;
export type Instant = string;
export type Revision = number;
export type TeamRole = 'owner' | 'admin' | 'manager' | 'coach';
export type AudienceScope = 'response-targets' | 'team-all';
export type NewTargetDeadlinePolicy = 'first-until-start' | 'strict';
export type StaffDuty = 'roster' | 'schedule' | 'delivery' | 'attendance-review';
export interface Team {
  id: TeamId; name: string; gradeEnabled: boolean;
  defaultAudience: AudienceScope; defaultLateNewTarget: NewTargetDeadlinePolicy;
  shareApprovalRequired: boolean;
}
export interface Account { id: AccountId; displayName: string }
/** Staff assignments describe intended duties. They are not credentials or access authorization. */
export interface TeamStaff { teamId: TeamId; accountId: AccountId; role: TeamRole; duties: StaffDuty[] }
export interface ManualGrade { baseYear: number; grade: number }
export interface Participant { id: ParticipantId; teamId: TeamId; name: string; dateOfBirth?: DateKey; manualGrade?: ManualGrade }
export interface Enrollment { teamId: TeamId; participantId: ParticipantId; from: DateKey; until?: DateKey }
export interface GroupCategory { teamId: TeamId; id: string; name: string }
export interface Group { id: GroupId; teamId: TeamId; name: string; categoryId?: string }
export interface GroupMembership { teamId: TeamId; groupId: GroupId; participantId: ParticipantId; from: DateKey; until?: DateKey }
export interface ParticipantLink { teamId: TeamId; participantId: ParticipantId; accountId: AccountId; relationship: 'self' | 'shared'; status: 'active' | 'pending' | 'ended' }
export interface TargetCondition { grades: number[]; groupIds: GroupId[] }
export type ResponseTargetPlan =
  | { mode: 'unselected' }
  | { mode: 'all' }
  | { mode: 'conditions'; conditions: TargetCondition[]; explicitParticipantIds: ParticipantId[] }
  | { mode: 'fixed'; participantIds: ParticipantId[] };
export interface Occurrence {
  id: OccurrenceId; teamId: TeamId; seriesId?: string; title: string; startsAt: Instant; endsAt?: Instant;
  status: 'draft' | 'published' | 'cancelled' | 'finalized';
  audience: AudienceScope; targetPlan: ResponseTargetPlan; targetMode: 'dynamic' | 'fixed';
  deadlineAt?: Instant; lateNewTarget: NewTargetDeadlinePolicy; revision: Revision;
}
export interface OccurrenceParticipant { teamId: TeamId; occurrenceId: OccurrenceId; participantId: ParticipantId; since: Instant; state: 'active' | 'excluded'; grade?: number; groupIds: GroupId[] }
export type ResponseStatus = 'present' | 'absent' | 'late' | 'early-leave';
export interface Response { teamId: TeamId; occurrenceId: OccurrenceId; participantId: ParticipantId; status: ResponseStatus; sharedNote?: string; revision: Revision; updatedAt: Instant }
export interface ResponseRevision { response: Response; reason: 'answer' | 'change' | 'excluded' | 'correction' }
export interface ResponseCounts { target: number; answered: number; unanswered: number; plannedPresent: number }
export interface TeamSummary { id: TeamId; name: string }
export interface ParticipantSummary { id: ParticipantId; teamId: TeamId; name: string; grade?: number }
export interface OccurrenceSummary { id: OccurrenceId; teamId: TeamId; title: string; startsAt: Instant; audience: AudienceScope; counts: ResponseCounts }
export interface ResponseKey { teamId: TeamId; occurrenceId: OccurrenceId; participantId: ParticipantId }
export interface Page<T> { items: T[]; nextCursor: string | null }
export type MutationResult<T> = { state: 'confirmed'; value: T } | { state: 'unchanged'; value: T } | { state: 'conflict'; current?: T } | { state: 'unknown' } | { state: 'rejected'; message: string };
