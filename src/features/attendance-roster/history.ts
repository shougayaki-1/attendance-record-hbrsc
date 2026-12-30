import type { Instant, OccurrenceId, ParticipantId, ResponseStatus, TeamId, GroupId, ResponseCounts } from "@/lib/attendance-web/contracts";

export interface FinalMember {
  participantId:ParticipantId;
  name:string;
  grade?:number;
  groupIds:GroupId[];
  response?:ResponseStatus;
  /** Stored attendance confirmation/actual outcome, distinct from planned response. */
  actual?: "present" | "absent";
  needsConfirmation?: boolean;
}
export interface FinalOccurrence {
  teamId:TeamId;
  occurrenceId:OccurrenceId;
  title:string;
  startsAt:Instant;
  finalizedAt:Instant;
  revision:number;
  members:FinalMember[];
}
export interface FinalCorrection {
  revision:number;
  participantId:string;
  actorLabel:string;
  reason:string;
  at:Instant;
  before:FinalMember;
  after:FinalMember;
}
export interface HistorySummary extends ResponseCounts {
  recheck:number;
  actualPresent:number;
  actualAbsent:number;
  responseRate:number|null;
  plannedPresenceRate:number|null;
}
export function summarizeFinalMembers(rows:readonly FinalMember[]):HistorySummary {
  const target=rows.length;
  const recheck=rows.filter(m=>m.needsConfirmation).length;
  const answered=rows.filter(m=>m.response&&!m.needsConfirmation).length;
  const plannedPresent=rows.filter(m=>m.response&&m.response!=="absent"&&!m.needsConfirmation).length;
  const actualPresent=rows.filter(m=>m.actual==="present").length;
  const actualAbsent=rows.filter(m=>m.actual==="absent").length;
  return {target,answered,plannedPresent,unanswered:target-answered-recheck,recheck,actualPresent,actualAbsent,
    responseRate:target?answered/target:null,plannedPresenceRate:target?plannedPresent/target:null};
}
export function readFinalOccurrence(snapshot:FinalOccurrence):FinalOccurrence {
  return {...snapshot,members:snapshot.members.map(m=>({...m,groupIds:[...m.groupIds]}))};
}
export type CorrectionResult = {state:"confirmed"; snapshot:FinalOccurrence; correction:FinalCorrection}
 | {state:"unchanged"; snapshot:FinalOccurrence} | {state:"rejected"|"conflict"; message:string};
/** Explicit correction path for synthetic finalized rows. Source snapshots are replaced only by a returned value. */
export function correctFinalOccurrence(snapshot: FinalOccurrence, expectedRevision:number, input: {
  participantId:string;
  reason:string;
  actorLabel:string;
  at:Instant;
  response:ResponseStatus | null;
  actual:"present" | "absent" | null;
  needsConfirmation:boolean;
}):CorrectionResult {
  if(expectedRevision!==snapshot.revision) return {state:"conflict",message:"集計が更新されています"};
  if(!input.reason.trim()||!input.actorLabel.trim()||!Number.isFinite(Date.parse(input.at))
    ||Date.parse(input.at)<Date.parse(snapshot.finalizedAt)) return {state:"rejected",message:"訂正日時、操作者と理由を確認してください"};
  const member=snapshot.members.find(m=>m.participantId===input.participantId);
  if(!member) return {state:"rejected",message:"確定済みの対象者を選択してください"};
  const after:FinalMember={participantId:member.participantId,name:member.name,grade:member.grade,groupIds:[...member.groupIds],
    ...(input.response?{response:input.response}:{}),...(input.actual?{actual:input.actual}:{}),
    ...(input.needsConfirmation?{needsConfirmation:true}:{})};
  if(member.response===after.response&&member.actual===after.actual&&!!member.needsConfirmation===!!after.needsConfirmation)
    return {state:"unchanged",snapshot};
  return {state:"confirmed",snapshot:{...snapshot,revision:snapshot.revision+1,members:snapshot.members.map(m=>m.participantId===input.participantId?after:m)},
    correction:{revision:snapshot.revision+1,participantId:member.participantId,actorLabel:input.actorLabel,reason:input.reason.trim(),
      at:input.at,before:{...member,groupIds:[...member.groupIds]},after}};
}
export function sampleFinalOccurrence(teamId:TeamId):FinalOccurrence {
  return {teamId,occurrenceId:"synthetic-past-occurrence",title:"3月の合同練習",startsAt:"2026-03-20T09:00:00+09:00",
    finalizedAt:"2026-03-20T09:00:00+09:00",revision:1,members:[
      {participantId:"P1",name:"選手 1",grade:3,groupIds:["B"],response:"present"},
      {participantId:"P2",name:"選手 2",grade:3,groupIds:["B"],response:"late"},
      {participantId:"P3",name:"選手 3",grade:3,groupIds:["A"],response:"absent"},
      {participantId:"P4",name:"選手 4",grade:3,groupIds:["A","GK"],response:"present"},
      {participantId:"P5",name:"選手 5",grade:2,groupIds:["A"]},
      {participantId:"P6",name:"選手 6",grade:2,groupIds:["A","GK"]},
    ]};
}
