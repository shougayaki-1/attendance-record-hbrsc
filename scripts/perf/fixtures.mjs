// Shared synthetic cohorts. No imported real data and no network calls.
export const COHORTS = [
  { id:'small', participants:20, occurrences:24 },
  { id:'medium', participants:80, occurrences:24 },
  { id:'large', participants:300, occurrences:120 },
];
export function cohort({id,participants,occurrences}) {
  const players = Array.from({length:participants},(_,index)=>({
    id:`${id}-participant-${index+1}`, name:`架空選手 ${index+1}`,
    grade:index%6+1, groups:[`group-${index%3+1}`,...(index%4===0?['GK']:[])],
    familyId:index<2?'synthetic-siblings':`family-${index+1}`,
    teamId:'synthetic-team',
  }));
  const events = Array.from({length:occurrences},(_,index)=>({
    id:`${id}-event-${index+1}`, name:`架空の練習 ${index+1}`,
    startsAt:new Date(Date.UTC(2027,3,1+index,0)).toISOString(), visibility:'team',
    targetIds:players.filter((p)=>p.grade===6 || p.groups.includes('GK')).map((p)=>p.id),
  }));
  return {cohort:id, participants:players, events};
}
