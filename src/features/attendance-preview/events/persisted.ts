/**
 * Integration port for the disconnected, synthetic workspace.
 * EventRecord remains the sole owner of occurrence target and response history.
 * This intentionally uses no application database, credentials or session.
 */
import type { WorkspaceState, WorkspaceStore } from "@/features/attendance-integration/workspace-store";
import type { RosterState } from "@/features/attendance-roster/model";
import { projectDatedRoster } from "./fixtures";
import {
  amendEvent, cancelEvent, correctAnswer, counts, publishDraft, refreshTargets, resolveTargets,
  saveAnswer, seriesDrafts, viewForPerspective, type AnswerInput, type EventRecord,
  type PlanOccurrence, type PreviewPerspective, type Result
} from "./model";

export type EventWorkspaceCommand =
  | {kind:"draft-save"; draft:PlanOccurrence}
  | {kind:"publish"; draft:PlanOccurrence; dates?:string[]; excludedDates?:string[]; locationOverrides?:Record<string,string>}
  | {kind:"amend"; occurrenceId:string; patch:Partial<Pick<PlanOccurrence,"title"|"startsAt"|"endsAt"|"meetingAt"|"location"|"deadlineAt"|"audience"|"targetPlan"|"targetMode"|"capacity"|"lateNewTarget">>; responseMode:"keep"|"request-again"}
  | {kind:"answer"; occurrenceId:string; input:AnswerInput}
  | {kind:"cancel"; occurrenceId:string}
  | {kind:"correct"; occurrenceId:string; input:AnswerInput; reason:string; actorLabel?:string}
  | {kind:"clock"; now:string};

function value<T>(result:Result<T>):T { if (!result.ok) throw new Error(result.message); return result.value; }
function selectedRoster(state:WorkspaceState) {
  if (!state.roster) throw new Error("チームを作成してください。");
  return state.roster;
}
function replaceRecord(state:WorkspaceState, result:EventRecord):WorkspaceState {
  const previous=state.events.find(record=>record.occurrence.id===result.occurrence.id);
  if(previous===result)return state;
  return {...state,events:state.events.map(record=>record.occurrence.id===result.occurrence.id?result:record)};
}

/** One transaction with a roster update: no observer sees an updated roster and old future targets. */
export function refreshWorkspaceTargets(
  state:WorkspaceState,
  nextRoster:RosterState|null=state.roster,
  at:string=state.simulationNow,
):WorkspaceState {
  if (!nextRoster) {
    if (state.events.length) throw new Error("開催回がある状態で名簿を解除できません。");
    return {...state,roster:nextRoster,simulationNow:at};
  }
  if (!Number.isFinite(Date.parse(at))||Date.parse(at)<Date.parse(state.simulationNow)) throw new Error("確認時刻を前へ進めてください。");
  const project=projectDatedRoster(nextRoster);
  // Any incomplete target determination rejects the entire roster mutation. A finalized record
  // is returned unchanged, and existing history lives in the same EventRecord.
  const events=state.events.map(record=> record.occurrence.teamId!==nextRoster.team.id?record:value(refreshTargets(record,at,project)));
  if (state.roster===nextRoster&&state.simulationNow===at&&events.every((r,i)=>state.events[i]===r))return state;
  return {...state,roster:nextRoster,simulationNow:at,events};
}

/** Pure transition shared by all synthetic views. Revision checking and persistence belong to the store. */
export function applyEventWorkspaceCommand(state:WorkspaceState, command:EventWorkspaceCommand):WorkspaceState {
  if(command.kind==="clock")return refreshWorkspaceTargets(state,state.roster,command.now);
  const roster=selectedRoster(state);
  const now=state.simulationNow;
  const project=projectDatedRoster(roster);
  if(command.kind==="draft-save") {
    const {draft}=command;
    if(draft.teamId!==roster.team.id||draft.status!=="draft")throw new Error("下書きのチームを確認してください。");
    if(state.events.some(e=>e.occurrence.id===draft.id))throw new Error("公開済みの予定は変更操作を使用してください。");
    const existing=state.drafts.find(p=>p.id===draft.id);
    if(existing&&JSON.stringify(existing)===JSON.stringify(draft))return state;
    return {...state,drafts:[...state.drafts.filter(p=>p.id!==draft.id),draft]};
  }
  if(command.kind==="publish"){
    const {draft}=command;
    if(draft.teamId!==roster.team.id)throw new Error("チームを確認してください。");
    const requested=command.dates?.length?value(seriesDrafts(draft,draft.id,command.dates,command.excludedDates,command.locationOverrides)):[draft];
    if(!requested.length)throw new Error("開催日を選んでください。");
    const already=requested.filter(d=>state.events.some(e=>e.occurrence.id===d.id));
    if(already.length)throw new Error("同じ公開操作は処理済みです。一覧で確認してください。");
    const records=requested.map(d=>value(publishDraft(d,now,project)));
    return {...state,events:[...state.events,...records],drafts:state.drafts.filter(p=>p.id!==draft.id)};
  }
  const p=state.events.find(r=>r.occurrence.id===command.occurrenceId&&r.occurrence.teamId===roster.team.id);
  if(!p)throw new Error("予定が見つかりません。");
  const record=value(refreshTargets(p,now,project));
  // A refresh is part of determining the current event. Mutation failure does not overwrite
  // any stored data. The clock and roster actions already persist event transitions.
  if(command.kind==="amend")return replaceRecord(state,value(amendEvent(record,command.patch,command.responseMode,now,project)));
  if(command.kind==="answer")return replaceRecord(state,value(saveAnswer(record,command.input,now)));
  if(command.kind==="cancel")return replaceRecord(state,value(cancelEvent(record,now)));
  return replaceRecord(state,value(correctAnswer(record,command.input,command.reason,now,command.actorLabel)));
}

export function eventWorkspaceCommand(store:WorkspaceStore,expectedRevision:number,command:EventWorkspaceCommand) {
  return store.update(expectedRevision,state=>applyEventWorkspaceCommand(state,command));
}

/** Deterministic synthetic presenter; account IDs are fixture selector inputs, not identities. */
export function workspaceEventView(state:WorkspaceState,occurrenceId:string,accountId:string,operating=false) {
  const occurrence=state.events.find(record=>record.occurrence.id===occurrenceId);
  const roster=state.roster;
  if(!occurrence||!roster)return undefined;
  const teamId=occurrence.occurrence.teamId;
  const participantIds=Array.from(new Set(state.links.filter(link=>link.accountId===accountId&&link.teamId===teamId&&link.status==="active").map(link=>link.participantId)));
  const perspective:PreviewPerspective={accountId,participantIds,teamParticipant:participantIds.length>0,operating};
  let eligible=occurrence.slots.some(slot=>slot.state==="active"&&participantIds.includes(slot.participantId));
  if(occurrence.occurrence.status==="finalized") {
    const projection=projectDatedRoster(roster)(teamId,state.simulationNow,state.simulationNow);
    const plan=occurrence.occurrence.publishedTargetRule??occurrence.occurrence.targetPlan;
    // The current qualifying group determines only the body; frozen targets and
    // past answers still belong to the original occurrence snapshot.
    const currentPlan=plan.mode==="conditions"?{...plan,explicitParticipantIds:plan.explicitParticipantIds.filter(id=>projection.candidates.some(p=>p.id===id))}:plan;
    if(currentPlan.mode==="fixed"){
      eligible=projection.candidates.some(p=>currentPlan.participantIds.includes(p.id)&&participantIds.includes(p.id));
    } else if(currentPlan.mode==="conditions"&&!currentPlan.conditions.length&&!currentPlan.explicitParticipantIds.length) {
      eligible=false;
    } else {
      const resolved=resolveTargets(currentPlan,projection);
      eligible=resolved.ok&&resolved.value.some(p=>participantIds.includes(p.id));
    }
  }
  return {record:occurrence,counts:counts(occurrence),view:viewForPerspective(occurrence,perspective,eligible)};
}
