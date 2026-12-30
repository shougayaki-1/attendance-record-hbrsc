import type { WorkspaceState, WorkspaceStore } from "@/features/attendance-integration/workspace-store";
import { refreshWorkspaceTargets } from "@/features/attendance-preview/events/persisted";
import { changeRoster, newRoster, type RosterCommitRequest, type RosterResult, type RosterState } from "./model";

/** One roster in the initial synthetic workspace. No credentials, live data or production write path. */
export const SYNTHETIC_OWNER = "s01-self";

function createRosterInWorkspace(state:WorkspaceState, input:Extract<RosterCommitRequest,{kind:"create"}>):{
  value:WorkspaceState; roster:RosterState; writes:number;
} {
  if(state.roster) {
    if(state.roster.team.id===input.id && state.roster.applied[input.operationId]===JSON.stringify({name:input.name})) {
      return {value:state,roster:state.roster,writes:0};
    }
    throw new Error("この作業場所には既にチームがあります");
  }
  const roster=newRoster(input.id,input.name);
  // Retain the original operation's identity for retry/read-back without creating any family or participant.
  Object.defineProperty(roster.applied,input.operationId,{
    value:JSON.stringify({name:input.name}), enumerable:true,writable:true,configurable:true,
  });
  const owner={teamId:roster.team.id,accountId:SYNTHETIC_OWNER,role:"owner" as const,
    duties:["roster","schedule","delivery","attendance-review"] as const};
  return {roster,writes:1,value:{...state,roster,selectedTeamId:roster.team.id,
    staff:[...state.staff,{...owner,duties:[...owner.duties]}]}};
}
function applyRosterCommand(state:WorkspaceState,input:Extract<RosterCommitRequest,{kind:"change"}>):{
  value:WorkspaceState;roster:RosterState;writes:number;
} {
  if(!state.roster) throw new Error("チームを作成してください");
  const before=state.roster;
  const result=changeRoster(before,input.operationId,input.expectedRevision,input.commands);
  if(result.state==="rejected"||result.state==="conflict")throw new Error(result.message);
  if(result.state==="unchanged")return {value:state,roster:before,writes:0};
  // Refresh in the same workspace transaction. Events are the sole owner of their target state.
  // This also lets a failure abort the entire change without a roster/event split.
  return {value:refreshWorkspaceTargets(state,result.value,state.simulationNow),roster:result.value,writes:result.writes};
}

/** Commit from the roster UI into the one shared synthetic persistence contract. */
export function applyRosterToStore(store:WorkspaceStore,input:RosterCommitRequest):RosterResult {
  let writes=0;
  const base=store.getSnapshot();
  if(input.kind==="change"&&base.roster&&base.roster.revision!==input.expectedRevision
    && !Object.prototype.hasOwnProperty.call(base.roster.applied,input.operationId)) {
    return {state:"conflict",message:"名簿が更新されています。内容を確認してください"};
  }
  const result=store.update(base.revision,state=>{
    const applied=input.kind==="create"?createRosterInWorkspace(state,input):applyRosterCommand(state,input);
    writes=applied.writes;
    return applied.value;
  });
  if(result.state==="rejected"||result.state==="conflict")return {state:result.state,message:result.message};
  if(!result.value.roster) return {state:"rejected",message:"保存結果の名簿を確認できませんでした。再読込してください"};
  return {state:result.state,value:result.value.roster,writes:result.state==="unchanged"?0:writes};
}
