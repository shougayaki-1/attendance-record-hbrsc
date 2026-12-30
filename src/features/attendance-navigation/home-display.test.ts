import { describe,expect,it } from 'vitest';
import { projectHomeEvent, splitHomeRows,homeAnswerLabel,homeResponseMemberIds,HOME_EVENT_COLUMNS,HOME_EVENT_WITH_ANSWERS,type HomeCandidate,type HomeParticipant } from './home-display';
const participants:HomeParticipant[]=[
  {id:'A',name:'架空A',team_id:'T',graduation_year:2030,group_members:[{group_id:'G1'}]},
  {id:'B',name:'架空B',team_id:'T',graduation_year:2031,group_members:[{group_id:'G2'}]},
  {id:'C',name:'架空C',team_id:'other'},
];
const now=new Date('2026-12-30T00:00:00Z');
const baseline:HomeCandidate={
 id:'event',team_id:'T',title:'架空練習',start_at:'2027-01-07T00:00:00Z',end_at:null,location:null,
 response_deadline:null,allow_late_answer:false,scheduled_at:null,target_grad_years:[],target_group_ids:[],
 attendances:[],teams:{name:'架空チーム'},
};
describe('ordinary home presentation',()=>{
 it('projects only required display fields and personal answers into a compact row',()=>{
   const result=projectHomeEvent({...baseline,attendances:[{member_id:'B',status:'present',note:'確認済み'},{member_id:'unrelated',status:'absent',note:'この表示には不要'}]},participants,now);
   expect(result.rows.map(row=>row.id)).toEqual(['A','B']);
   expect(result.responseCount).toEqual({target:2,answered:1,unanswered:1});
   expect(result.rows[1]?.note).toBe('確認済み');
   expect(result).not.toHaveProperty('attendances');
   expect(result).not.toHaveProperty('target_grad_years');
 });
 it('renders the existing supplied rule without reclassifying unrelated teams',()=>{
   expect(projectHomeEvent({...baseline,target_grad_years:[2030],target_group_ids:['G2']},participants,now).rows.map(r=>r.id)).toEqual(['A','B']);
   const closed=projectHomeEvent({...baseline,response_deadline:'2026-12-01T00:00:00Z'},participants,now);
   expect(splitHomeRows([closed]).pending).toEqual([]);
   expect(homeAnswerLabel(closed.rows[0]!,closed.responseOpen)).toBe('回答受付外');
   expect(projectHomeEvent({...baseline,id:'temp-1'},participants,now).rows).toEqual([]);
 });
 it('reduces the product display payload when a supplied event has other response rows',()=>{
   const rows=Array.from({length:100},(_,i)=>({member_id:`unrelated-${i}`,status:'present' as const,note:'架空の補足情報'.repeat(8)}));
   const input={...baseline,attendances:rows};
   const projected=projectHomeEvent(input,participants,now);
   expect(Buffer.byteLength(JSON.stringify(projected))).toBeLessThan(Buffer.byteLength(JSON.stringify({events:[input],familyMembers:participants}))/6);
   expect(projected.rows).toHaveLength(2);
 });
 it('uses only required parent and related fields for ordinary Home rows',()=>{
   expect(HOME_EVENT_COLUMNS.split(', ').sort()).toEqual([
     'id','team_id','title','start_at','end_at','location','response_deadline','allow_late_answer',
     'scheduled_at','target_grad_years','target_group_ids','teams(name)',
   ].sort());
   expect(HOME_EVENT_WITH_ANSWERS).toBe(HOME_EVENT_COLUMNS+', attendances(status, note, member_id)');
   expect(homeResponseMemberIds([])).toEqual([]);
   expect(homeResponseMemberIds([participants[0]!,participants[1]!,participants[0]!])).toEqual(['A','B']);
 });
 it('retains the same rendered rows with the narrower ordinary response data',()=>{
   const answers:HomeCandidate['attendances']=[{member_id:'A',status:'absent',note:'変更'},
     {member_id:'B',status:'present',note:'済み'}, {member_id:'other-person',status:'present',note:'別行'}];
   const original={...baseline,attendances:answers};
   const ids=new Set(homeResponseMemberIds(participants));
   const reduced={...original,attendances:answers.filter(answer=>ids.has(answer.member_id))};
   for (const group of [participants, participants.slice(0,1), []]) {
     expect(projectHomeEvent(reduced,group,now)).toEqual(projectHomeEvent(original,group,now));
   }
   expect(projectHomeEvent({...baseline,attendances:[]},[],now)).toEqual(projectHomeEvent(original,[],now));
 });
 it('prioritizes the later pending record before display limiting and preserves totals',()=>{
   const events=Array.from({length:24},(_,i)=>projectHomeEvent({...baseline,id:`E${String(i).padStart(2,'0')}`,
     attendances:i<21?[{member_id:'A',status:'present',note:null},{member_id:'B',status:'absent',note:null}]:[]},participants,now));
   const result=splitHomeRows(events);
   expect(result.pending.map(e=>e.id)).toEqual(['E21','E22','E23']);
   expect(result.pendingCount).toBe(6);
   expect(result.upcoming).toHaveLength(21);
 });
});
