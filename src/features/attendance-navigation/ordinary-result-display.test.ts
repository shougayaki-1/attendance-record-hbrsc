import { describe, expect, it } from 'vitest';
import { summarizeSuppliedResults } from './ordinary-result-display';

describe('ordinary result values from the existing supplied member list',()=>{
  it('shows one answer per visible participant, counts late and early leave as attendance planned',()=>{
    const members=['P1','P2','P3','P4','P5','P6'].map(id=>({id}));
    expect(summarizeSuppliedResults(members,[
      {member_id:'P1',status:'present'},{member_id:'P2',status:'late'},
      {member_id:'P3',status:'early_leave'},{member_id:'P4',status:'absent'},
      {member_id:'P5',status:'undecided'},
    ])).toEqual({counts:{present:1,late:1,'early-leave':1,absent:1,undecided:2},
        target:6,answered:4,plannedPresent:3,unanswered:2});
  });
  it('uses the same first stored row as list/CSV and only counts members in the supplied list',()=>{
    const members=[{id:'P1'},{id:'P2'},{id:'P1'}];
    const rows=[{member_id:'P1',status:'late'},{member_id:'P1',status:'absent'},
      {member_id:'other',status:'present'}] as const;
    const summary=summarizeSuppliedResults(members,rows);
    expect(summary).toMatchObject({target:2,answered:1,plannedPresent:1,unanswered:1});
    expect(summary.counts.absent).toBe(0);
  });
  it('reports an empty supplied list as zero, rather than creating a historical record',()=>{
    expect(summarizeSuppliedResults([],[])).toMatchObject({target:0,answered:0,plannedPresent:0,unanswered:0});
  });
});
