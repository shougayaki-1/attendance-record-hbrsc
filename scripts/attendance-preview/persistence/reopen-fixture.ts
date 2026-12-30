/** A local-only process restart proof using a temporary, synthetic fixture. */
import { strict as assert } from 'node:assert';
import { createWorkspaceStore } from '@/features/attendance-integration/workspace-store';
import { fileWorkspaceStorage } from '@/features/attendance-integration/workspace-file';
import { workspaceAttendanceModel } from '@/features/attendance-integration/workspace-model';
import { newRoster, changeRoster } from '@/features/attendance-roster/model';
import { makeDraft, publishDraft } from '@/features/attendance-preview/events/model';
import { projectDatedRoster } from '@/features/attendance-preview/events/fixtures';
import { initialS01Links } from '@/features/attendance-integration/s01';

const [mode, file] = process.argv.slice(2);
if (!file || !['write', 'read'].includes(mode ?? '')) throw Error('Use write or read with a temporary fixture path.');

async function main() {
  const store = createWorkspaceStore(fileWorkspaceStorage(file!));
  const model = workspaceAttendanceModel(store);
  const expectSaved = (result: { state: string }) => assert.equal(result.state, 'confirmed');
  const team = 'persistent-S01-team';
  const event = 'persistent-S01-event';
  if (mode === 'write') {
    assert.equal(store.getSnapshot().revision, 0);
    expectSaved(store.update(0, state => ({
      ...state, roster: newRoster(team, '架空のチーム'), selectedTeamId: team,
      staff: [{ teamId: team, accountId: 's01-self', role: 'owner', duties: ['roster', 'schedule'] }],
    })));
    for (let index = 1; index <= 10; index++) {
      expectSaved(store.update(store.getSnapshot().revision, state => {
        const roster = state.roster!;
        const result = changeRoster(roster, 'register-' + index, roster.revision,
          [{kind:'participant-add',id:'P'+index,input:{name:'架空参加者 '+index},from:'2026-12-30'}]);
        if (result.state !== 'confirmed') throw Error('名簿登録失敗');
        return {...state,roster:result.value};
      }));
    }
    expectSaved(store.update(store.getSnapshot().revision,state=>({...state,links:initialS01Links(state.roster!)})));
    expectSaved(store.update(store.getSnapshot().revision,state=>{
      const draft = {...makeDraft(state.roster!.team,event,'2027-01-07T00:00:00Z'),title:'架空の合同練習',targetPlan:{mode:'all' as const}};
      const published=publishDraft(draft,state.simulationNow,projectDatedRoster(state.roster!));
      if(!published.ok)throw Error(published.message);
      return {...state,events:[published.value]};
    }));
    expectSaved(await model.saveStaff({teamId:team,accountId:'s01-parent',role:'manager',
      assignments:[{duty:'schedule',scope:{kind:'team'}}],expectedRevision:store.getSnapshot().revision}));
    expectSaved(await model.saveResponse({key:{teamId:team,occurrenceId:event,participantId:'P1'},status:'present',
      expectedRevision:0,now:'2026-12-30T00:01:00Z'}));
    console.log(JSON.stringify({phase:'write',revision:store.getSnapshot().revision,participants:10,answers:1}));
  } else {
    const roster=await model.roster({teamId:team});
    const schedule=await model.schedule({teamId:team,from:'2026-12-30T00:00:00Z',until:'2027-02-01T00:00:00Z'});
    const detail=await model.responseRoster({teamId:team,occurrenceId:event});
    assert.equal((await model.navigation('s01-self')).selectedTeamId,team);
    assert.equal(roster.items.length,10);
    assert.equal((await model.staffSettings(team))?.entries.length,2);
    assert.deepEqual(schedule.items[0]?.counts,{target:10,answered:1,unanswered:9,plannedPresent:1});
    assert.deepEqual(detail?.occurrence.counts,schedule.items[0]?.counts);
    assert.equal(detail?.rows.items.find(row=>row.participant.id==='P1')?.response?.status,'present');
    assert.equal(store.getSnapshot().events[0]?.answerHistory.length,1);
    assert.ok(store.getSnapshot().links.some(row=>row.participantId==='P1'));
    const duplicate = await model.saveResponse({key:{teamId:team,occurrenceId:event,participantId:'P1'},status:'present',
      expectedRevision:1,now:'2026-12-30T00:02:00Z'});
    assert.equal(duplicate.state,'unchanged');
    assert.equal(store.getSnapshot().events[0]?.answerHistory.length,1);
    console.log(JSON.stringify({phase:'read',revision:store.getSnapshot().revision,participants:roster.items.length,
      staff:(await model.staffSettings(team))?.entries.length,counts:schedule.items[0]?.counts,answerHistory:1,
      duplicate:duplicate.state}));
  }
}
main().catch(error => { console.error(error); process.exitCode=1; });
