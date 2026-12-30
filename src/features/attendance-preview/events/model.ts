import type {
  AccountId, AudienceScope, GroupId, Occurrence, OccurrenceParticipant,
  ParticipantId, ParticipantSummary, Response, ResponseCounts, ResponseRevision,
  ResponseStatus, ResponseTargetPlan, Team
} from "@/lib/attendance-web/contracts";

/** Business calculation only. The caller supplies a dated roster, never raw credentials. */
export interface DatedParticipant extends ParticipantSummary {
  groupIds: GroupId[];
}
export interface RosterProjection {
  candidates: DatedParticipant[];
  knownGroupIds: GroupId[];
  gradeEnabled: boolean;
  knownGrades: number[];
}
export type ProjectRoster = (teamId: string, startsAt: string, asOf: string) => RosterProjection;

export interface PlanOccurrence extends Occurrence {
  meetingAt?: string;
  location?: string;
  capacity?: number;
  /** Explicit initial confirmation of the current year's target is required. */
  publicationAt?: string;
  /** Original conditions describe body visibility independently of the frozen participation set. */
  publishedTargetRule?: ResponseTargetPlan;
}
export type TargetSlot = OccurrenceParticipant & { addedAfterPublication: boolean; participantName: string };
export interface ScheduleAudit {
  at: string;
  action: "publish" | "change" | "cancel" | "finalize" | "correct" | "target-change" | "request-again";
  detail: string;
  actorLabel?: string;
}
export interface AnswerEntry extends Response {
  arrivalAt?: string;
  departureAt?: string;
}
export interface AnswerHistory extends Omit<ResponseRevision, "response"> {
  response: AnswerEntry;
  actionAt: string;
  detail?: string;
  actorLabel?: string;
}
export interface EventRecord {
  occurrence: PlanOccurrence;
  slots: TargetSlot[];
  currentAnswers: AnswerEntry[];
  answerHistory: AnswerHistory[];
  audit: ScheduleAudit[];
  requiresAnswerAgain: ParticipantId[];
}
export type Result<T> = { ok: true; value: T } | { ok: false; message: string };
const success = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = (message: string): Result<never> => ({ ok: false, message });
const ms = (instant: string) => Date.parse(instant);
const valid = (instant: string) => Number.isFinite(ms(instant));
const unique = <T>(items: T[]) => Array.from(new Set(items));
/** The product uses Japanese calendar dates, including the 4/1 fiscal boundary. */
export function japanDate(instant: string) {
  return new Date(ms(instant) + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
export function fiscalYear(instant: string) {
  const [year, month] = japanDate(instant).split("-").map(Number);
  return (year ?? 0) - ((month ?? 0) < 4 ? 1 : 0);
}
export function resolveTargets(plan: ResponseTargetPlan, projection: RosterProjection): Result<DatedParticipant[]> {
  if (plan.mode === "unselected") return fail("参加対象を選んでください。");
  const candidates = projection.candidates;
  if (plan.mode === "all") return success(candidates.slice());
  if (plan.mode === "fixed") {
    if (plan.participantIds.some(id => !candidates.some(p => p.id === id))) {
      return fail("固定する参加者を確認してください。");
    }
    return success(candidates.filter(p => plan.participantIds.includes(p.id)));
  }
  if (plan.conditions.length === 0 && plan.explicitParticipantIds.length === 0) {
    return fail("参加対象を選んでください。");
  }
  if (plan.conditions.some(row => row.grades.length === 0 && row.groupIds.length === 0)) {
    return fail("空の条件を削除するか、学年・グループを選んでください。");
  }
  if (plan.conditions.some(row =>
    row.grades.some(grade => !projection.gradeEnabled || !projection.knownGrades.includes(grade)) ||
    row.groupIds.some(id => !projection.knownGroupIds.includes(id))
  )) return fail("対象条件が未確定です。学年またはグループを確認してください。");
  if (plan.explicitParticipantIds.some(id => !candidates.some(p => p.id === id))) {
    return fail("個別の参加者を確認してください。");
  }
  return success(candidates.filter(p =>
    plan.explicitParticipantIds.includes(p.id) ||
    plan.conditions.some(row =>
      (row.grades.length === 0 || (p.grade !== undefined && row.grades.includes(p.grade))) &&
      (row.groupIds.length === 0 || p.groupIds.some(id => row.groupIds.includes(id)))
    )
  ));
}
export function previewTargets(plan: ResponseTargetPlan, projection: RosterProjection, capacity?: number) {
  const result = resolveTargets(plan, projection);
  if (!result.ok) return result;
  return success({
    participants: result.value,
    count: result.value.length,
    vacancies: capacity === undefined ? undefined : Math.max(0, capacity - result.value.length),
    overflow: capacity === undefined ? 0 : Math.max(0, result.value.length - capacity),
  });
}
function validateOccurrence(o: PlanOccurrence, now: string): string | undefined {
  if (!o.title.trim()) return "予定名を入力してください。";
  if (!valid(o.startsAt) || !valid(now) || ms(o.startsAt) <= ms(now)) return "開催開始は未来の日時を指定してください。";
  if (o.endsAt && (!valid(o.endsAt) || ms(o.endsAt) <= ms(o.startsAt))) return "終了は開始より後にしてください。";
  if (o.meetingAt && (!valid(o.meetingAt) || ms(o.meetingAt) > ms(o.startsAt))) return "集合は開始以前にしてください。";
  if (o.deadlineAt && (!valid(o.deadlineAt) || ms(o.deadlineAt) > ms(o.startsAt))) return "締切は開催開始以前にしてください。";
  if (o.capacity !== undefined && (!Number.isInteger(o.capacity) || o.capacity < 1)) return "定員は1以上の整数を入力してください。";
  if (o.capacity !== undefined && o.targetMode !== "fixed") return "定員を指定する場合は対象者を固定してください。";
  if (o.targetPlan.mode === "fixed" && o.targetMode !== "fixed") return "固定対象の設定を確認してください。";
}
function toSlot(o: PlanOccurrence, p: DatedParticipant, at: string, later: boolean): TargetSlot {
  return { teamId: o.teamId, occurrenceId: o.id, participantId: p.id, since: at,
    state: "active", grade: p.grade, groupIds: p.groupIds.slice(), participantName: p.name, addedAfterPublication: later };
}
export function makeDraft(team: Team, id: string, startsAt: string): PlanOccurrence {
  return { id, teamId: team.id, title: "", startsAt, status: "draft", audience: team.defaultAudience,
    targetPlan: { mode: "unselected" }, targetMode: "dynamic", lateNewTarget: team.defaultLateNewTarget, revision: 0 };
}
export function publishDraft(draft: PlanOccurrence, now: string, project: ProjectRoster): Result<EventRecord> {
  if (draft.status !== "draft") return fail("すでに公開された予定です。");
  const error = validateOccurrence(draft, now);
  if (error) return fail(error);
  const selected = resolveTargets(draft.targetPlan, project(draft.teamId, draft.startsAt, now));
  if (!selected.ok) return selected;
  const people = selected.value;
  if (!people.length && !(draft.targetMode === "dynamic" && fiscalYear(draft.startsAt) > fiscalYear(now))) {
    return fail("参加対象が0人です。対象を確認してください。");
  }
  const o: PlanOccurrence = { ...draft, title: draft.title.trim(),
    targetPlan: draft.targetMode === "fixed" ? { mode: "fixed", participantIds: people.map(p => p.id) } : draft.targetPlan,
    status: "published", publicationAt: now, publishedTargetRule: draft.targetPlan, revision: draft.revision + 1 };
  if (o.capacity !== undefined && people.length > o.capacity) return fail("定員を超えています。対象を確認してください。");
  return success({ occurrence: o, slots: people.map(p => toSlot(o, p, now, false)),
    currentAnswers: [], answerHistory: [], requiresAnswerAgain: [], audit: [{ at: now, action: "publish", detail: "公開" }] });
}
/** A pure state transition. Once started, the dated projection is evaluated at the start, not the time the caller happens to run. */
export function refreshTargets(record: EventRecord, now: string, project: ProjectRoster): Result<EventRecord> {
  const o = record.occurrence;
  if (!valid(now)) return fail("日時を確認してください。");
  if (o.status !== "published") return success(record);
  const started = ms(now) >= ms(o.startsAt);
  const at = started ? o.startsAt : now;
  let next = record;
  if (o.targetMode === "dynamic") {
    const roster = project(o.teamId, o.startsAt, at);
    // Individual selections are stable: a withdrawn individual is omitted from current targets, not guessed/replaced.
    const plan = o.targetPlan.mode === "conditions" ? {
      ...o.targetPlan, explicitParticipantIds: o.targetPlan.explicitParticipantIds.filter(id => roster.candidates.some(p => p.id === id))
    } : o.targetPlan;
    if (plan.mode === "conditions" && !plan.conditions.length && !plan.explicitParticipantIds.length) {
      next = applyTargetSet(record, [], at);
    } else {
      const result = resolveTargets(plan, roster);
      if (!result.ok) return result;
      next = applyTargetSet(record, result.value, at);
    }
  }
  if (started) {
    next = { ...next, occurrence: { ...next.occurrence, status: "finalized", revision: next.occurrence.revision + 1 },
      audit: [...next.audit, { at, action: "finalize", detail: "開催開始の対象を確定" }] };
  }
  return success(next);
}
function applyTargetSet(record: EventRecord, current: DatedParticipant[], at: string): EventRecord {
  const byId = new Map(current.map(p => [p.id, p]));
  const previouslyActive = new Set(record.slots.filter(s => s.state === "active").map(s => s.participantId));
  const nextIds = new Set(byId.keys());
  const excludedIds = new Set([...previouslyActive].filter(id => !nextIds.has(id)));
  const included = current.filter(p => !previouslyActive.has(p.id));
  let changed = excludedIds.size > 0 || included.length > 0;
  const slots = record.slots.map(s => {
    if (s.state === "active" && excludedIds.has(s.participantId)) return { ...s, state: "excluded" as const };
    const same = current.find(p => p.id === s.participantId);
    if (s.state === "active" && same) {
      if (s.grade !== same.grade || s.participantName !== same.name || s.groupIds.join() !== same.groupIds.join()) {
        changed = true;
        return { ...s, grade: same.grade, participantName: same.name, groupIds: same.groupIds.slice() };
      }
    }
    if (same && s.state === "excluded") {
      changed = true;
      return toSlot(record.occurrence, same, at, true);
    }
    return s;
  });
  for (const p of included) {
    if (!slots.some(s => s.participantId === p.id)) slots.push(toSlot(record.occurrence, p, at, true));
  }
  if (!changed) return record;
  const removed = record.currentAnswers.filter(a => excludedIds.has(a.participantId));
  return { ...record, occurrence: { ...record.occurrence, revision: record.occurrence.revision + 1 }, slots,
    currentAnswers: record.currentAnswers.filter(a => !excludedIds.has(a.participantId)),
    requiresAnswerAgain: record.requiresAnswerAgain.filter(id => !excludedIds.has(id)),
    answerHistory: [...record.answerHistory, ...removed.map(response => ({ response, reason: "excluded" as const, actionAt: at }))],
    audit: [...record.audit, { at, action: "target-change", detail: `追加${included.length}人・除外${excludedIds.size}人` }] };
}
export function counts(record: EventRecord): ResponseCounts {
  const targets = new Set(record.slots.filter(s => s.state === "active").map(s => s.participantId));
  const answered = record.currentAnswers.filter(a => targets.has(a.participantId) && !record.requiresAnswerAgain.includes(a.participantId));
  return { target: targets.size, answered: answered.length, unanswered: targets.size - answered.length,
    plannedPresent: answered.filter(a => a.status !== "absent").length };
}
export interface AnswerInput {
  participantId: string;
  status: ResponseStatus;
  sharedNote?: string;
  arrivalAt?: string;
  departureAt?: string;
  expectedRevision?: number;
}
export function responseAvailability(record: EventRecord, participantId: string, now: string): string | undefined {
  const o = record.occurrence;
  if (o.status !== "published" || ms(now) >= ms(o.startsAt)) return "回答受付は終了しました。";
  const slot = record.slots.find(s => s.participantId === participantId && s.state === "active");
  if (!slot) return "この予定は回答対象ではありません。";
  const existing = record.currentAnswers.find(a => a.participantId === participantId);
  if (o.deadlineAt && ms(now) >= ms(o.deadlineAt)) {
    if (!(o.lateNewTarget === "first-until-start" && slot.addedAfterPublication && ms(slot.since) >= ms(o.deadlineAt) &&
      !existing && !record.answerHistory.some(h => h.response.participantId === participantId))) {
      return "回答締切を過ぎています。";
    }
  }
}
function validateAnswer(o: PlanOccurrence, input: AnswerInput): string | undefined {
  if (input.sharedNote && input.sharedNote.length > 500) return "共有備考は500文字以内にしてください。";
  if (input.status === "late") {
    if (!input.arrivalAt || !valid(input.arrivalAt) || ms(input.arrivalAt) < ms(o.startsAt) ||
       (o.endsAt && ms(input.arrivalAt) > ms(o.endsAt))) return "到着予定時刻を開催時間内で指定してください。";
  }
  if (input.status === "early-leave") {
    if (!input.departureAt || !valid(input.departureAt) || ms(input.departureAt) < ms(o.startsAt) ||
       (o.endsAt && ms(input.departureAt) > ms(o.endsAt))) return "早退予定時刻を開催時間内で指定してください。";
  }
}
export function saveAnswer(record: EventRecord, input: AnswerInput, now: string): Result<EventRecord> {
  const reason = responseAvailability(record, input.participantId, now) ?? validateAnswer(record.occurrence, input);
  if (reason) return fail(reason);
  return saveConfirmedAnswer(record, input, now, false);
}
function saveConfirmedAnswer(record: EventRecord, input: AnswerInput, now: string, correction: boolean, detail?: string, actorLabel?: string): Result<EventRecord> {
  const old = record.currentAnswers.find(a => a.participantId === input.participantId);
  if (input.expectedRevision !== undefined && input.expectedRevision !== (old?.revision ?? 0)) {
    return fail("回答が更新されました。最新の回答を確認してください。");
  }
  const o = record.occurrence;
  const normalized = { status: input.status, sharedNote: input.sharedNote?.trim() || undefined,
    arrivalAt: input.status === "late" ? input.arrivalAt : undefined, departureAt: input.status === "early-leave" ? input.departureAt : undefined };
  if (!correction && old && old.status === normalized.status && old.sharedNote === normalized.sharedNote &&
      old.arrivalAt === normalized.arrivalAt && old.departureAt === normalized.departureAt &&
      !record.requiresAnswerAgain.includes(input.participantId)) return success(record);
  const revision = Math.max(old?.revision ?? 0,
    ...record.answerHistory.filter(h => h.response.participantId === input.participantId).map(h => h.response.revision)) + 1;
  const response: AnswerEntry = { teamId: o.teamId, occurrenceId: o.id, participantId: input.participantId, ...normalized, revision, updatedAt: now };
  return success({ ...record, currentAnswers: [...record.currentAnswers.filter(a => a.participantId !== input.participantId), response],
    requiresAnswerAgain: record.requiresAnswerAgain.filter(id => id !== input.participantId),
    answerHistory: [...record.answerHistory, { response, reason: correction ? "correction" : old ? "change" : "answer", actionAt: now, detail, actorLabel }],
    audit: correction ? [...record.audit, { at: now, action: "correct", detail: detail ?? "", actorLabel }] : record.audit });
}
export function correctAnswer(record: EventRecord, input: AnswerInput, reason: string, now: string, actorLabel?: string): Result<EventRecord> {
  if (record.occurrence.status !== "finalized") return fail("開催後の訂正を選択してください。");
  if (!reason.trim()) return fail("訂正理由を入力してください。");
  if (!record.slots.some(s => s.participantId === input.participantId && s.state === "active")) return fail("開催時の対象を確認してください。");
  const error = validateAnswer(record.occurrence, input);
  if (error) return fail(error);
  return saveConfirmedAnswer(record, input, now, true, reason.trim(), actorLabel?.trim()||undefined);
}
/** Change only the selected occurrence. Past answers are retained; a request for re-answer changes current answer status. */
export function amendEvent(record: EventRecord, patch: Partial<Pick<PlanOccurrence, "title"|"startsAt"|"endsAt"|"meetingAt"|"location"|"deadlineAt"|"audience"|"targetPlan"|"targetMode"|"capacity"|"lateNewTarget">>,
  responseMode: "keep" | "request-again", now: string, project: ProjectRoster): Result<EventRecord> {
  if (record.occurrence.status !== "published" || ms(now) >= ms(record.occurrence.startsAt)) return fail("開催後は訂正操作を使用してください。");
  const o = { ...record.occurrence, ...patch, revision: record.occurrence.revision + 1 };
  const invalid = validateOccurrence(o, now);
  if (invalid) return fail(invalid);
  // Fixed rosters may be edited explicitly by an organizer but never follow subsequent roster changes.
  const fixedUnchanged = record.occurrence.targetMode === "fixed" && o.targetMode === "fixed"
    && JSON.stringify(record.occurrence.targetPlan) === JSON.stringify(o.targetPlan);
  const selection = fixedUnchanged ? success(record.slots.filter(s => s.state === "active").map(s => ({
    id: s.participantId, teamId: s.teamId, name: s.participantName, grade: s.grade, groupIds: s.groupIds
  }))) : resolveTargets(o.targetPlan, project(o.teamId, o.startsAt, now));
  if (!selection.ok) return selection;
  if (o.capacity !== undefined && selection.value.length > o.capacity) return fail("定員を超えています。");
  if (!selection.value.length && !(o.targetMode === "dynamic" && fiscalYear(o.startsAt) > fiscalYear(now))) return fail("参加対象が0人です。対象を確認してください。");
  if (!fixedUnchanged) o.publishedTargetRule = o.targetPlan;
  if (o.targetMode === "fixed") o.targetPlan = { mode: "fixed", participantIds: selection.value.map(p => p.id) };
  let next = applyTargetSet({ ...record, occurrence: o }, selection.value, now);
  next = { ...next, audit: [...next.audit, { at: now, action: "change", detail: "予定変更" }] };
  if (responseMode === "request-again") next = {
    ...next, requiresAnswerAgain: unique(next.currentAnswers.map(a => a.participantId)),
    audit: [...next.audit, { at: now, action: "request-again", detail: "再回答を依頼" }]
  };
  return success(next);
}
export function cancelEvent(record: EventRecord, now: string): Result<EventRecord> {
  if (record.occurrence.status !== "published" || ms(now) >= ms(record.occurrence.startsAt)) return fail("開催後は通常中止できません。");
  return success({ ...record, occurrence: { ...record.occurrence, status: "cancelled", revision: record.occurrence.revision + 1 },
    audit: [...record.audit, { at: now, action: "cancel", detail: "中止" }] });
}
export function duplicateEvent(record: EventRecord, id: string, startsAt: string): PlanOccurrence {
  const o = record.occurrence;
  const shift = (time?: string) => time ? new Date(ms(startsAt) + ms(time) - ms(o.startsAt)).toISOString() : undefined;
  return { ...o, id, seriesId: undefined, status: "draft", startsAt, meetingAt: shift(o.meetingAt), endsAt: shift(o.endsAt),
    deadlineAt: shift(o.deadlineAt), publicationAt: undefined, publishedTargetRule: undefined, revision: 0,
    targetPlan: { mode: "unselected" } };
}
export function seriesDrafts(draft: PlanOccurrence, seriesId: string, dates: string[], excludeDates: string[] = [],
  locationOverrides: Record<string, string> = {}): Result<PlanOccurrence[]> {
  if (!dates.length || dates.length > 52 || !valid(draft.startsAt) ||
      dates.some(date => !valid(date) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || new Date(ms(date)).toISOString().slice(0, 10) !== date)) {
    return fail("日付を1～52件指定してください。");
  }
  const baseDate = japanDate(draft.startsAt);
  return success(unique(dates).filter(date => !excludeDates.includes(date)).sort().map(date => {
    const offset = ms(date) - ms(baseDate);
    const shift = (instant?: string) => instant ? new Date(ms(instant) + offset).toISOString() : undefined;
    return { ...draft, id: `${seriesId}:${date}`, seriesId, status: "draft" as const,
      publicationAt: undefined, publishedTargetRule: undefined, revision: 0, startsAt: shift(draft.startsAt)!, endsAt: shift(draft.endsAt),
      meetingAt: shift(draft.meetingAt), deadlineAt: shift(draft.deadlineAt), location: locationOverrides[date] ?? draft.location };
  }));
}
/** Product view selection using an already-resolved synthetic actor context, not an authentication/access-control implementation. */
export interface PreviewPerspective { accountId: AccountId; participantIds: ParticipantId[]; teamParticipant: boolean; operating: boolean }
export function viewForPerspective(record: EventRecord, perspective: PreviewPerspective, bodyEligibleNow: boolean) {
  const activeIds = new Set(record.slots.filter(s => s.state === "active").map(s => s.participantId));
  const responseIds = perspective.participantIds.filter(id => activeIds.has(id));
  return {
    bodyVisible: record.occurrence.status !== "draft" && (perspective.operating ||
      (perspective.teamParticipant && (record.occurrence.audience === "team-all" || bodyEligibleNow))),
    responseIds: record.occurrence.status === "draft" ? [] : responseIds,
    unfinishedIds: record.occurrence.status === "published" ? responseIds.filter(id =>
      !record.currentAnswers.some(a => a.participantId === id) || record.requiresAnswerAgain.includes(id)) : [],
  };
}
export const describeAudience = (audience: AudienceScope) => audience === "team-all" ? "チーム全員" : "回答対象者のみ";
