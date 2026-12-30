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
export type DutyScope = { kind: 'team' } | { kind: 'grades'; grades: number[] } | { kind: 'groups'; groupIds: GroupId[] };
/** A duty description, never a grant evaluated by this module. */
export interface StaffAssignment { duty: StaffDuty; scope: DutyScope; year?: number }
export interface TeamStaff { teamId: TeamId; accountId: AccountId; role: TeamRole; duties: StaffDuty[]; assignments?: StaffAssignment[] }
export interface StaffDirectoryEntry extends TeamStaff { displayName: string }
export interface StaffSettingsSnapshot { teamId: TeamId; revision: Revision; entries: StaffDirectoryEntry[]; candidates: Account[]; groups: Group[]; gradeEnabled?: boolean }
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

/** Versioned, purpose-specific product views, separate from private DB records. */
export interface NavigationView {
  account: Account; teams: TeamSummary[]; selectedTeamId: TeamId | null;
}
export interface RosterQuery { teamId: TeamId; query?: string; onDate?: DateKey; cursor?: string; limit?: number }
export interface ScheduleQuery { teamId: TeamId; from: Instant; until: Instant; cursor?: string; limit?: number }
export interface ResponseRosterRow { participant: ParticipantSummary; response: Response | null }
export interface ResponseRosterView { occurrence: OccurrenceSummary; rows: Page<ResponseRosterRow> }
export interface ResponseUpdateView { response: Response; counts: ResponseCounts }
export interface ResponseUpdate {
  key: ResponseKey; status: ResponseStatus; sharedNote?: string;
  expectedRevision: Revision; now: Instant;
}
/** Client-neutral data contract. The eventual authenticated server implementation is separate. */
export interface AttendanceReadModel {
  navigation(accountId: AccountId): Promise<NavigationView>;
  roster(query: RosterQuery): Promise<Page<ParticipantSummary>>;
  schedule(query: ScheduleQuery): Promise<Page<OccurrenceSummary>>;
  responseRoster(key: { teamId: TeamId; occurrenceId: OccurrenceId }, cursor?: string): Promise<ResponseRosterView | null>;
  staffSettings(teamId: TeamId): Promise<StaffSettingsSnapshot | null>;
}
export interface StaffSettingsChange {
  teamId: TeamId; accountId: AccountId; role: Exclude<TeamRole, 'owner'>;
  assignments: StaffAssignment[]; expectedRevision: Revision;
}
export interface StaffSettingsRemoval { teamId: TeamId; accountId: AccountId; expectedRevision: Revision }
/** Mutation contracts do not grant capabilities or modify the current auth system. */
export interface AttendanceMutationModel {
  saveResponse(update: ResponseUpdate): Promise<MutationResult<ResponseUpdateView>>;
  saveStaff(change: StaffSettingsChange): Promise<MutationResult<StaffSettingsSnapshot>>;
  removeStaff(change: StaffSettingsRemoval): Promise<MutationResult<StaffSettingsSnapshot>>;
}
