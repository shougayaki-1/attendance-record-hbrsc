/** Synthetic, non-networked samples. No production identity, account or data. */
import type { Account, Team, TeamStaff, Participant, ParticipantLink, Enrollment, Occurrence, OccurrenceParticipant, Response, Group, GroupMembership } from '@/lib/attendance-web/contracts';
const t1='north',t2='south';
export const previewAccounts: Account[]=[{id:'account-demo',displayName:'例示ユーザー'},{id:'account-second',displayName:'例示の共有相手'}];
export const previewTeams: Team[]=[{id:t1,name:'北クラブ',gradeEnabled:true,defaultAudience:'response-targets',defaultLateNewTarget:'first-until-start',shareApprovalRequired:false},{id:t2,name:'南クラブ',gradeEnabled:false,defaultAudience:'response-targets',defaultLateNewTarget:'first-until-start',shareApprovalRequired:false}];
export const previewParticipants:Participant[]=[{id:'north-haru',teamId:t1,name:'春',manualGrade:{grade:4,baseYear:2026}},{id:'north-natsu',teamId:t1,name:'夏',manualGrade:{grade:6,baseYear:2026}},{id:'south-fuyu',teamId:t2,name:'冬'}];
export const previewLinks:ParticipantLink[]=[{teamId:t1,participantId:'north-haru',accountId:'account-demo',relationship:'shared',status:'active'},{teamId:t2,participantId:'south-fuyu',accountId:'account-demo',relationship:'shared',status:'active'}];
export const previewStaff:TeamStaff[]=[{teamId:t1,accountId:'account-demo',role:'owner',duties:['roster','schedule','delivery','attendance-review']}];
export const previewEnrollments:Enrollment[]=previewParticipants.map(p=>({teamId:p.teamId,participantId:p.id,from:'2026-04-01'}));
export const previewGroups:Group[]=[{id:'north-a',teamId:t1,name:'A班'},{id:'north-gk',teamId:t1,name:'GK班'}];
export const previewGroupMemberships:GroupMembership[]=[{groupId:'north-a',teamId:t1,participantId:'north-haru',from:'2026-04-01'},{groupId:'north-gk',teamId:t1,participantId:'north-haru',from:'2026-04-01'}];
export const previewOccurrences:Occurrence[]=[
  {id:'north-practice',teamId:t1,title:'合同練習',startsAt:'2027-01-07T00:00:00Z',status:'published',audience:'team-all',targetPlan:{mode:'all'},targetMode:'dynamic',deadlineAt:'2027-01-06T09:00:00Z',lateNewTarget:'first-until-start',revision:1},
  {id:'north-tournament',teamId:t1,title:'6年生大会',startsAt:'2027-01-07T03:00:00Z',status:'published',audience:'team-all',targetPlan:{mode:'fixed',participantIds:['north-natsu']},targetMode:'fixed',deadlineAt:'2027-01-06T09:00:00Z',lateNewTarget:'strict',revision:1},
  {id:'south-practice',teamId:t2,title:'通常練習',startsAt:'2027-01-08T01:00:00Z',status:'published',audience:'response-targets',targetPlan:{mode:'all'},targetMode:'dynamic',deadlineAt:'2027-01-07T09:00:00Z',lateNewTarget:'first-until-start',revision:1}
];
export const previewOccurrenceParticipants:OccurrenceParticipant[]=[
  {teamId:t1,occurrenceId:'north-practice',participantId:'north-haru',since:'2026-12-30T00:00:00Z',state:'active',grade:4,groupIds:['north-a','north-gk']},
  {teamId:t1,occurrenceId:'north-practice',participantId:'north-natsu',since:'2026-12-30T00:00:00Z',state:'active',grade:6,groupIds:[]},
  {teamId:t1,occurrenceId:'north-tournament',participantId:'north-natsu',since:'2026-12-30T00:00:00Z',state:'active',grade:6,groupIds:[]},
  {teamId:t2,occurrenceId:'south-practice',participantId:'south-fuyu',since:'2026-12-30T00:00:00Z',state:'active',groupIds:[]}
];
export const previewResponses:Response[]=[{teamId:t1,occurrenceId:'north-practice',participantId:'north-natsu',status:'present',revision:1,updatedAt:'2026-12-30T00:00:00Z'}];
export const previewSeed={accounts:previewAccounts,teams:previewTeams,staff:previewStaff,participants:previewParticipants,enrollments:previewEnrollments,links:previewLinks,groups:previewGroups,groupMemberships:previewGroupMemberships,occurrences:previewOccurrences,occurrenceParticipants:previewOccurrenceParticipants,responses:previewResponses};
