import { changeRoster, newRoster, type RosterCommand, type RosterState } from "./model";
import type { DateKey } from "@/lib/attendance-web/contracts";

export const SAMPLE_START = "2026-03-01" as DateKey;
export const SAMPLE_DAY = "2026-12-30" as DateKey;
export const DEMO_TEAM_ID = "synthetic-team-a";
export function confirmed(state: RosterState, operation: string, commands: RosterCommand[]): RosterState {
  const result = changeRoster(state, operation, state.revision, commands);
  if (result.state === "confirmed" || result.state === "unchanged") return result.value;
  throw new Error(result.message);
}
/** S01: ten entirely fictional participants, created by the same name-only commands used by the UI. */
export function makeTenPersonRoster(): RosterState {
  const empty = newRoster(DEMO_TEAM_ID, "架空サークル");
  return confirmed(empty, "synthetic-s01", Array.from({ length: 10 }, (_, index) => ({
    kind: "participant-add", id: "P" + (index + 1), input: { name: "参加者 " + (index + 1) }, from: SAMPLE_START,
  })));
}
/** Standard eight-person grade/group scenarios. */
export function makeSchoolRoster(): RosterState {
  let state = newRoster(DEMO_TEAM_ID, "架空クラブ");
  const commands: RosterCommand[] = [
    {kind:"team", name:state.team.name, gradeEnabled:true, defaultAudience:state.team.defaultAudience,
      defaultLateNewTarget:state.team.defaultLateNewTarget, shareApprovalRequired:false},
    {kind:"category",category:{id:"training",name:"練習"}},
    {kind:"group",group:{id:"A",name:"A班",categoryId:"training"}},
    {kind:"group",group:{id:"B",name:"B班",categoryId:"training"}},
    {kind:"group",group:{id:"GK",name:"GK班"}},
  ];
  for(let n=1;n<=8;n++) commands.push({
    kind:"participant-add", id:"P"+n, from:SAMPLE_START,
    input:{name:"選手 "+n,manualGrade:{baseYear:2026,grade:n<=4?4:3}},
    groupIds:[n>=3&&n<=6?"A":"B",...[4,6,7].includes(n)?["GK"]:[]],
  });
  state = confirmed(state,"synthetic-school",commands);
  return state;
}
export function makeSizedRoster(count: 20 | 80 | 300): RosterState {
  const empty = newRoster(DEMO_TEAM_ID, "架空大規模クラブ");
  return confirmed(empty, "synthetic-size-"+count, Array.from({length:count},(_,index)=>({
    kind:"participant-add",id:"P"+String(index+1).padStart(3,"0"),
    input:{name:"参加者"+String(index+1).padStart(3,"0")},from:SAMPLE_START,
  })));
}
