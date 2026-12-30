/** Shared synthetic cohort construction, using the existing workspace/roster/event contracts. */
import { newWorkspace, type WorkspaceState } from '@/features/attendance-integration/workspace-store';
import { initialS01Links } from '@/features/attendance-integration/s01';
import { confirmed, SAMPLE_START } from '@/features/attendance-roster/fixtures';
import { newRoster, type RosterCommand } from '@/features/attendance-roster/model';
import { makeDraft } from '@/features/attendance-preview/events/model';
import { applyEventWorkspaceCommand } from '@/features/attendance-preview/events/persisted';
import { COHORTS } from './fixtures.mjs';
export const WORKSPACE_COHORTS = COHORTS;
export const FIRST_START = '2027-01-07T00:00:00Z';
export const FIRST_EVENT = 'perf-event-001';
export const FIRST_PERSON = 'P001';
export const FIRST_NAME = '参加者 001';
export const FIRST_TITLE = '架空の練習 001';
const pad = (index:number) => String(index).padStart(3, '0');

export function buildWorkspaceCohort(spec: typeof WORKSPACE_COHORTS[number]): WorkspaceState {
  const team = newRoster('perf-team', '性能計測用チーム');
  const commands: RosterCommand[] = [
    {kind:'team',name:team.team.name,gradeEnabled:true,defaultAudience:team.team.defaultAudience,
      defaultLateNewTarget:team.team.defaultLateNewTarget,shareApprovalRequired:false},
    {kind:'group',group:{id:'GK',name:'GK'}},
    ...Array.from({length:3},(_,index)=>({kind:'group' as const,group:{id:`group-${index+1}`,name:`班 ${index+1}`}})),
  ];
  for(let index=0;index<spec.participants;index++) commands.push({
    kind:'participant-add',id:`P${pad(index+1)}`,input:{name:`参加者 ${pad(index+1)}`,manualGrade:{baseYear:2026,grade:index%6+1}},
    from:SAMPLE_START,groupIds:[`group-${index%3+1}`,...(index%4===0?['GK']:[])],
  });
  const roster=confirmed(team,'perf-roster',commands);
  let state: WorkspaceState={...newWorkspace(),roster,selectedTeamId:roster.team.id,links:initialS01Links(roster),staff:[{teamId:roster.team.id,accountId:'s01-self',role:'owner',duties:['roster','schedule','attendance-review']}]};
  for(let index=0;index<spec.occurrences;index++) {
    // Preserve the grade-6 OR GK cohort shape within a single Japanese school year.
    const startsAt=new Date(Date.parse(FIRST_START)+index*4*60*60*1000).toISOString();
    const draft={...makeDraft(roster.team,`perf-event-${pad(index+1)}`,startsAt),title:`架空の練習 ${pad(index+1)}`,
      targetPlan:{mode:'conditions' as const,conditions:[{grades:[6],groupIds:[]},{grades:[],groupIds:['GK']}],explicitParticipantIds:[]}};
    state=applyEventWorkspaceCommand(state,{kind:'publish',draft});
  }
  return state;
}
