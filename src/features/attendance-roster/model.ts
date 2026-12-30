import type {
  DateKey, Enrollment, Group, GroupCategory, GroupMembership, ManualGrade, Participant,
  ParticipantId, Team, ParticipantSummary, Page, AudienceScope, NewTargetDeadlinePolicy, ParticipantLink,
} from "@/lib/attendance-web/contracts";
import { academicYear, gradeAt, isActiveAt, validDate } from "./grade";

export interface RosterState {
  team: Team;
  participants: Participant[];
  enrollments: Enrollment[];
  groups: Group[];
  categories: GroupCategory[];
  memberships: GroupMembership[];
  revision: number;
  /** Operation ledger for the in-memory reference implementation; real persistence is supplied at integration. */
  applied: Record<string, string>;
}
export interface ParticipantInput {
  name: string;
  dateOfBirth?: DateKey;
  manualGrade?: ManualGrade;
}
export interface RosterRow extends ParticipantSummary {
  active: boolean;
  groupIds: string[];
  linked?: boolean;
}
export interface RosterQuery {
  on: DateKey;
  search?: string;
  grade?: number | "unknown";
  group?: string;
  status?: "active" | "inactive" | "all";
  cursor?: string | null;
  limit?: number;
  links?: readonly ParticipantLink[];
  linkStatus?: "linked" | "unlinked";
}
export interface RosterPage extends Page<RosterRow> {
  total: number;
  revision: number;
}
export type RosterCommand =
  | { kind: "team"; name: string; gradeEnabled: boolean; defaultAudience: AudienceScope; defaultLateNewTarget: NewTargetDeadlinePolicy; shareApprovalRequired: boolean }
  | { kind: "participant-add"; id: string; input: ParticipantInput; from: DateKey; groupIds?: string[] }
  | { kind: "participant-edit"; id: string; input: ParticipantInput }
  | { kind: "participant-enroll"; id: string; from: DateKey }
  | { kind: "participant-leave"; id: string; until: DateKey }
  | { kind: "group"; group: Pick<Group, "id" | "name" | "categoryId"> }
  | { kind: "category"; category: Pick<GroupCategory, "id" | "name"> }
  | { kind: "membership"; id: string; groupIds: string[]; effective: DateKey };
export type RosterCommitRequest =
  | {kind:"create";operationId:string;id:string;name:string}
  | {kind:"change";operationId:string;expectedRevision:number;commands:RosterCommand[]};
export type RosterResult =
  | { state: "confirmed"; value: RosterState; writes: number }
  | { state: "unchanged"; value: RosterState; writes: number }
  | { state: "conflict"; message: string }
  | { state: "rejected"; message: string };

const clean = (name: string) => name.normalize("NFKC").trim().replace(/\s+/g, " ");
function nameValue(value: string): string {
  const name = clean(value);
  if (!name || name.length > 100) throw new Error("名前は1〜100文字で入力してください");
  return name;
}
function identifier(value: string) {
  if (!value || value.length > 150 || (/\s/.test(value) || Array.from(value).some(c=>c.charCodeAt(0)<32))) throw new Error("識別子を確認してください");
  return value;
}
function day(value: DateKey) {
  if (!validDate(value)) throw new Error("日付を確認してください");
  return value;
}
function same<T>(a: T, b: T) { return JSON.stringify(a) === JSON.stringify(b); }
function asError(error: unknown): string { return error instanceof Error ? error.message : "処理を完了できませんでした"; }
function participantOf(state: RosterState, id: string) {
  const participant = state.participants.find(p => p.id === id && p.teamId === state.team.id);
  if (!participant) throw new Error("参加者が見つかりません");
  return participant;
}
function validParticipantInput(input: ParticipantInput): ParticipantInput {
  const name = nameValue(input.name);
  if (input.dateOfBirth) day(input.dateOfBirth);
  if (input.manualGrade && (!Number.isInteger(input.manualGrade.grade) || input.manualGrade.grade < 1
      || input.manualGrade.grade > 100 || !Number.isInteger(input.manualGrade.baseYear)
      || input.manualGrade.baseYear < 1900 || input.manualGrade.baseYear > 9999))
    throw new Error("学年または基準年度を確認してください");
  return { name, ...(input.dateOfBirth ? { dateOfBirth: input.dateOfBirth } : {}),
    ...(input.manualGrade ? { manualGrade: { ...input.manualGrade } } : {}) };
}
export function newRoster(id: string, name: string): RosterState {
  return {
    team: { id: identifier(id), name: nameValue(name), gradeEnabled: false,
      defaultAudience: "response-targets", defaultLateNewTarget: "first-until-start", shareApprovalRequired: false },
    participants: [], enrollments: [], groups: [], categories: [], memberships: [], revision: 0, applied: {},
  };
}
export function activeParticipant(state: RosterState, id: ParticipantId, on: DateKey) {
  return state.enrollments.some(p => p.teamId === state.team.id && p.participantId === id && isActiveAt(p, on));
}
export function activeGroups(state: RosterState, id: ParticipantId, on: DateKey): string[] {
  const groups = new Set(state.groups.filter(g => g.teamId === state.team.id).map(g => g.id));
  return [...new Set(state.memberships.filter(m => m.teamId === state.team.id && m.participantId === id
    && groups.has(m.groupId) && isActiveAt(m, on)).map(m => m.groupId))].sort();
}
function groupSet(state: RosterState, ids: string[]) {
  const unique = [...new Set(ids)].sort();
  if (unique.some(id => !state.groups.some(g => g.id === id && g.teamId === state.team.id)))
    throw new Error("存在しないグループがあります");
  return unique;
}
/** Apply an effective-date membership diff; done without rewriting unchanged history. */
function applyMembership(state: RosterState, id: string, groupIds: string[], effective: DateKey): number {
  participantOf(state, id);
  day(effective);
  if (!activeParticipant(state, id, effective)) throw new Error("指定日時点では在籍していません");
  const requested = groupSet(state, groupIds);
  const current = activeGroups(state, id, effective);
  const add = requested.filter(g => !current.includes(g));
  const remove = current.filter(g => !requested.includes(g));
  let writes = 0;
  for (const groupId of remove) {
    const index = state.memberships.findIndex(m => m.teamId === state.team.id && m.participantId === id
      && m.groupId === groupId && isActiveAt(m, effective));
    if (index < 0) continue;
    const row = state.memberships[index]!;
    if (row.from === effective) state.memberships.splice(index, 1);
    else state.memberships[index] = { ...row, until: effective };
    writes++;
  }
  for (const groupId of add) {
    const future = state.memberships.filter(m => m.teamId === state.team.id && m.participantId === id
      && m.groupId === groupId && m.from > effective).sort((a,b)=>a.from.localeCompare(b.from))[0];
    const enrollment = state.enrollments.find(e => e.teamId === state.team.id && e.participantId === id && isActiveAt(e, effective));
    const until = [future?.from, enrollment?.until].filter((x): x is string => !!x).sort()[0];
    state.memberships.push({ teamId: state.team.id, participantId: id, groupId, from: effective, ...(until ? { until } : {}) });
    writes++;
  }
  return writes;
}
/** Pure atomic reference port. All writes are to a new synthetic state. */
export function changeRoster(state: RosterState, operationId: string, expectedRevision: number, commands: RosterCommand[]): RosterResult {
  try {
    identifier(operationId);
    if (!commands.length) return { state: "unchanged", value: state, writes: 0 };
    const fingerprint = JSON.stringify(commands);
    if (Object.prototype.hasOwnProperty.call(state.applied, operationId)) {
      return state.applied[operationId] === fingerprint
        ? { state: "unchanged", value: state, writes: 0 }
        : { state: "conflict", message: "同じ操作に異なる内容が指定されました" };
    }
    if (state.revision !== expectedRevision) return { state: "conflict", message: "名簿が更新されています。内容を確認してください" };
    const next: RosterState = {
      ...state, team: { ...state.team }, participants: [...state.participants], enrollments: [...state.enrollments],
      groups: [...state.groups], categories: [...state.categories], memberships: [...state.memberships], applied: {...state.applied},
    };
    let writes = 0;
    for (const command of commands) {
      switch (command.kind) {
        case "team": {
          const updated = { ...next.team, name: nameValue(command.name), gradeEnabled: command.gradeEnabled,
            defaultAudience: command.defaultAudience, defaultLateNewTarget: command.defaultLateNewTarget,
            shareApprovalRequired: command.shareApprovalRequired };
          if (!same(next.team, updated)) { next.team = updated; writes++; } break;
        }
        case "participant-add": {
          identifier(command.id); day(command.from); const input = validParticipantInput(command.input);
          if (next.participants.some(p => p.id === command.id)) throw new Error("参加者の識別子が重複しています");
          if (input.dateOfBirth && input.dateOfBirth > command.from) throw new Error("生年月日が在籍開始日より後です");
          next.participants.push({ id: command.id, teamId: next.team.id, ...input });
          next.enrollments.push({ teamId: next.team.id, participantId: command.id, from: command.from });
          writes += 2;
          writes += applyMembership(next, command.id, command.groupIds ?? [], command.from);
          break;
        }
        case "participant-edit": {
          const person = participantOf(next, command.id);
          const input = validParticipantInput(command.input);
          const changed = { id: person.id, teamId: person.teamId, ...input };
          if (person.name!==changed.name || person.dateOfBirth!==changed.dateOfBirth
            || person.manualGrade?.baseYear!==changed.manualGrade?.baseYear || person.manualGrade?.grade!==changed.manualGrade?.grade) {
            next.participants = next.participants.map(p => p.id === person.id && p.teamId === person.teamId ? changed : p);
            writes++;
          }
          break;
        }
        case "participant-enroll": {
          participantOf(next, command.id); day(command.from);
          const existing = next.enrollments.filter(e => e.teamId === next.team.id && e.participantId === command.id);
          if (existing.some(e => isActiveAt(e, command.from))) break;
          if (existing.some(e => e.from >= command.from)) throw new Error("後の在籍期間があります。期間を確認してください");
          next.enrollments.push({teamId: next.team.id, participantId: command.id, from: command.from}); writes++; break;
        }
        case "participant-leave": {
          participantOf(next, command.id); day(command.until);
          const index = next.enrollments.findIndex(e => e.teamId === next.team.id && e.participantId === command.id && isActiveAt(e, command.until));
          if (index < 0) throw new Error("適用日時点の在籍期間がありません");
          const enrollment = next.enrollments[index]!;
          if (command.until === enrollment.from) throw new Error("終了日は在籍開始日より後にしてください");
          next.enrollments[index] = {...enrollment, until: command.until};
          writes++;
          next.memberships = next.memberships.flatMap(m => {
            if (m.teamId !== next.team.id || m.participantId !== command.id || (m.until && m.until <= command.until)) return [m];
            if (m.from >= command.until && (!enrollment.until || m.from < enrollment.until)) { writes++; return []; }
            if (m.from < command.until && isActiveAt(m, command.until)) { writes++; return [{ ...m, until: command.until }]; }
            return [m];
          }); break;
        }
        case "group": {
          identifier(command.group.id);
          if (command.group.categoryId && !next.categories.some(c => c.id === command.group.categoryId && c.teamId === next.team.id))
            throw new Error("分類が見つかりません");
          const value = { id: command.group.id, teamId: next.team.id, name: nameValue(command.group.name),
            ...(command.group.categoryId ? {categoryId:command.group.categoryId}: {}) };
          const index = next.groups.findIndex(g => g.id === value.id && g.teamId === next.team.id);
          if (index < 0) { next.groups.push(value); writes++; }
          else if (!same(next.groups[index], value)) { next.groups[index] = value; writes++; }
          break;
        }
        case "category": {
          identifier(command.category.id);
          const value = { id: command.category.id, teamId: next.team.id, name: nameValue(command.category.name) };
          const index = next.categories.findIndex(c => c.id === value.id && c.teamId === value.teamId);
          if (index < 0) {next.categories.push(value); writes++;}
          else if (!same(next.categories[index], value)) {next.categories[index] = value; writes++;}
          break;
        }
        case "membership": writes += applyMembership(next, command.id, command.groupIds, command.effective); break;
      }
    }
    if (!writes) return { state: "unchanged", value: state, writes };
    next.revision++; Object.defineProperty(next.applied, operationId, {value:fingerprint, writable:true, enumerable:true, configurable:true});
    return { state: "confirmed", value: next, writes };
  } catch (error: unknown) { return { state: "rejected", message: asError(error) }; }
}
/** Small read model: filters first, pages after. A durable adapter will execute the same contract server-side. */
export function queryRoster(state: RosterState, q: RosterQuery): RosterPage {
  day(q.on);
  const query = clean(q.search ?? "").toLocaleLowerCase("ja");
  const active = new Set(state.enrollments.filter(e=>e.teamId===state.team.id&&isActiveAt(e,q.on)).map(e=>e.participantId));
  const groupIds = new Set(state.groups.filter(g=>g.teamId===state.team.id).map(g=>g.id));
  const memberGroups = new Map<string,Set<string>>();
  for(const membership of state.memberships) {
    if(membership.teamId!==state.team.id||!groupIds.has(membership.groupId)||!isActiveAt(membership,q.on)) continue;
    if(!memberGroups.has(membership.participantId)) memberGroups.set(membership.participantId,new Set());
    memberGroups.get(membership.participantId)!.add(membership.groupId);
  }
  const linked = q.links && new Set(q.links.filter(link=>link.teamId===state.team.id&&link.status==="active").map(link=>link.participantId));
  const data = state.participants.filter(p => p.teamId === state.team.id).map(p => ({
    id: p.id, teamId: p.teamId, name: p.name,
    grade: state.team.gradeEnabled ? gradeAt(p, q.on) : undefined,
    active: active.has(p.id),
    groupIds: [...(memberGroups.get(p.id)??[])].sort(),
    linked: linked?.has(p.id),
  })).filter(row => clean(row.name).toLocaleLowerCase("ja").includes(query)
    && (q.status === "all" || (q.status === "inactive" ? !row.active : row.active))
    && (q.grade === undefined || (q.grade === "unknown" ? row.grade === undefined : q.grade === row.grade))
    && (!q.group || row.groupIds.includes(q.group))
    && (!q.linkStatus || (q.linkStatus==="linked"?row.linked===true:row.linked===false)))
    .sort((a,b) => a.name.localeCompare(b.name,"ja") || a.id.localeCompare(b.id));
  const limit = Math.max(1, Math.min(50, Math.trunc(q.limit ?? 50)));
  const offset = q.cursor ? Math.max(0, data.findIndex(row => row.id === q.cursor) + 1) : 0;
  const items = data.slice(offset, offset+limit);
  return {items, total:data.length, nextCursor: offset+items.length < data.length ? items.at(-1)?.id ?? null : null, revision:state.revision};
}

export interface YearPreview {
  currentYear: number;
  futureYear: number;
  progression: { id: string; name: string; before?: number; after?: number; graduationCandidate: boolean }[];
  enrollmentChanges: { id: string; name: string; before: boolean; after: boolean }[];
}
/** Read-only preview: ordinary progression is calculated, never bulk-written. */
export function previewYear(state: RosterState, current: DateKey, future: DateKey): YearPreview {
  const currentYear = academicYear(current);
  const futureYear = academicYear(future);
  if (future <= current || futureYear <= currentYear) throw new Error("次の年度の日付を選んでください");
  const progression= state.participants.filter(p => p.teamId === state.team.id && state.team.gradeEnabled
    && (activeParticipant(state,p.id,current) || activeParticipant(state,p.id,future))).map(p => {
    const before=gradeAt(p,current),after=gradeAt(p,future);
    return {id:p.id,name:p.name,before,after,graduationCandidate: before!==undefined && [6,9,12,16].includes(before) && after!==undefined && after>before};
  });
  const enrollmentChanges=state.participants.filter(p=>p.teamId===state.team.id).map(p=>({
    id:p.id,name:p.name,before:activeParticipant(state,p.id,current),after:activeParticipant(state,p.id,future),
  })).filter(x=>x.before!==x.after);
  return {currentYear,futureYear,progression,enrollmentChanges};
}
