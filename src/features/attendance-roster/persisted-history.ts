import type { ResponseStatus } from "@/lib/attendance-web/contracts";
import type { WorkspaceStore } from "@/features/attendance-integration/workspace-store";
import { eventWorkspaceCommand } from "@/features/attendance-preview/events/persisted";
import type { EventRecord, AnswerInput } from "@/features/attendance-preview/events/model";
import { summarizeFinalMembers, type FinalOccurrence, type FinalMember, type FinalCorrection } from "./history";

/** Derived only: no roster read, no separate persisted history or duplicate write path. */
export function projectFinalHistory(record:EventRecord): {snapshot:FinalOccurrence;corrections:FinalCorrection[]} | undefined {
  if(record.occurrence.status!=="finalized")return undefined;
  const members:FinalMember[]=record.slots.filter(slot=>slot.state==="active").map(slot=>{
    const answer=record.currentAnswers.find(row=>row.participantId===slot.participantId);
    return {
      participantId:slot.participantId,name:slot.participantName,grade:slot.grade,groupIds:[...slot.groupIds],
      response:answer?.status,needsConfirmation:record.requiresAnswerAgain.includes(slot.participantId),
    };
  });
  const snapshot:FinalOccurrence={
    teamId:record.occurrence.teamId, occurrenceId:record.occurrence.id,title:record.occurrence.title,
    startsAt:record.occurrence.startsAt,
    finalizedAt:record.audit.find(entry=>entry.action==="finalize")?.at??record.occurrence.startsAt,
    revision:record.occurrence.revision,members,
  };
  const previousAnswer=new Map<string,ResponseStatus>();
  const corrections:FinalCorrection[]=[];
  // Reconstruct before/after from the canonical event history. Exclusion clears the previous current answer.
  for(const [index,item] of record.answerHistory.entries()){
    const id=item.response.participantId;
    const member=members.find(row=>row.participantId===id);
    if(item.reason==="excluded"){previousAnswer.delete(id);continue;}
    if(item.reason==="correction"&&member){
      corrections.push({
        revision:index+1,participantId:id,actorLabel:item.actorLabel??"合成運営者",
        reason:item.detail??"訂正",at:item.actionAt,
        before:{...member,response:previousAnswer.get(id)},after:{...member,response:item.response.status,needsConfirmation:false},
      });
    }
    previousAnswer.set(id,item.response.status);
  }
  return {snapshot,corrections};
}

export function persistedFinalCounts(record:EventRecord){
  const projected=projectFinalHistory(record);
  return projected?summarizeFinalMembers(projected.snapshot.members):undefined;
}
export interface FinalHistoryInput {
  occurrenceId:string;
  input:AnswerInput;
  reason:string;
}
export type FinalHistoryResult =
  | {state:"confirmed"} | {state:"unchanged"}
  | {state:"rejected";message:string} | {state:"conflict";message:string};
/** All persisted corrections use eventWorkspaceCommand; no independent history state is written. */
export function correctPersistedHistory(store:WorkspaceStore,input:FinalHistoryInput):FinalHistoryResult {
  const base=store.getSnapshot();
  const result=eventWorkspaceCommand(store,base.revision,{
    kind:"correct",occurrenceId:input.occurrenceId,input:input.input,reason:input.reason,actorLabel:"合成運営者",
  });
  return "message" in result?{state:result.state,message:result.message}:{state:result.state};
}
