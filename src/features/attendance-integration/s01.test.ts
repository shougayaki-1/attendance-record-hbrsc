import { describe, expect, it } from 'vitest';
import { newRoster, queryRoster } from '@/features/attendance-roster/model';
import { confirmed } from '@/features/attendance-roster/fixtures';
import { makeDraft, publishDraft, saveAnswer, counts } from '@/features/attendance-preview/events/model';
import { projectDatedRoster } from '@/features/attendance-preview/events/fixtures';
import { initialS01Links, readS01, S01Counts } from './s01';

describe('cross-feature synthetic S01 read-back', () => {
  it('creates one team and ten name-only members, links one, publishes one occurrence and reads confirmed answer in both DTOs', async () => {
    let roster = newRoster('sample-team', 'S01 架空チーム');
    for (let index = 1; index <= 10; index++) {
      roster = confirmed(roster, 'registration-' + index, [{kind:'participant-add',id:'P'+index,input:{name:'架空 '+index},from:'2026-12-30'}]);
    }
    expect(roster.team.gradeEnabled).toBe(false);
    expect(queryRoster(roster,{on:'2026-12-30'}).total).toBe(10);
    const links = initialS01Links(roster);
    const p = publishDraft({...makeDraft(roster.team,'S01','2027-01-07T00:00:00Z'),title:'S01 合同練習',targetPlan:{mode:'all'}},'2026-12-30T00:00:00Z',projectDatedRoster(roster));
    if (!p.ok) throw Error(p.message);
    const r = saveAnswer(p.value,{participantId:'P1',status:'present',expectedRevision:0},'2026-12-30T00:01:00Z');
    if (!r.ok) throw Error(r.message);
    const result = await readS01(roster,links,r.value);
    expect(result.navigation.teams.map(team=>team.id)).toEqual(['sample-team']);
    expect(result.members.items).toHaveLength(10);
    expect(result.detail?.rows.items.find(row=>row.participant.id==='P1')?.response?.status).toBe('present');
    expect(S01Counts(r.value,result)).toBe(true);
    expect(counts(r.value)).toEqual({target:10,answered:1,unanswered:9,plannedPresent:1});
  });
});
