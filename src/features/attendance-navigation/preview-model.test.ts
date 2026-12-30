import { describe, expect, it } from 'vitest';
import { previewSeed } from './fixture';
import { pendingViews, previewViews, previewAnswer, previewCounts, visibleViews } from './preview-model';
describe('isolated navigation presentation sample',()=>{
  it('separates visible-only event from pending answers and permits review alongside own rows',()=>{
    const views=previewViews(previewSeed,previewSeed.responses);
    expect(pendingViews(views).map(v=>v.occurrence.id)).toEqual(['north-practice','south-practice']);
    expect(visibleViews(views,'north','2027-01-07').map(v=>v.occurrence.id)).toEqual(['north-practice','north-tournament']);
    expect(views[1]?.mine).toEqual([]); expect(views[0]?.review).toHaveLength(2);
    expect(views[2]?.review).toBeUndefined();
  });
  it('local first answer updates only its row, review count and pending homes',()=>{
    const views=previewViews(previewSeed,previewSeed.responses);const v=views[0]!;
    const saved=previewAnswer(previewSeed.responses,v,'north-haru','present');
    const next=previewViews(previewSeed,saved);
    expect(pendingViews(next).map(v=>v.occurrence.id)).toEqual(['south-practice']);
    expect(previewCounts(next[0]!)).toEqual({target:2,answered:2,unanswered:0,plannedPresent:2});
    const changed=previewAnswer(saved,next[0]!,'north-haru','absent');
    expect(changed.filter(r=>r.participantId==='north-haru')).toHaveLength(1);
    expect(previewCounts(previewViews(previewSeed,changed)[0]!)?.plannedPresent).toBe(1);
  });
});
