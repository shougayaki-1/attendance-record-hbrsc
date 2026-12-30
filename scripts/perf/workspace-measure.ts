import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { createWorkspaceStore, type WorkspaceStorage } from '@/features/attendance-integration/workspace-store';
import { fileWorkspaceStorage } from '@/features/attendance-integration/workspace-file';
import { workspaceAttendanceModel } from '@/features/attendance-integration/workspace-model';
import { eventWorkspaceCommand } from '@/features/attendance-preview/events/persisted';
import { WORKSPACE_COHORTS, buildWorkspaceCohort, FIRST_EVENT, FIRST_PERSON } from './workspace-cohort';

function stats(values:number[]) {
  const sorted=values.slice().sort((a,b)=>a-b), rounded=(n:number)=>Math.round(n*100)/100;
  return {n:values.length,min:rounded(sorted[0]!),p50:rounded(sorted[Math.floor(sorted.length/2)]!),p75:rounded(sorted[Math.ceil(sorted.length*.75)-1]!),max:rounded(sorted.at(-1)!)};
}
const run = async () => {
  const directory=mkdtempSync(join(tmpdir(),'attendance-synthetic-perf-'));
  const results=[];
  try {
    for(const spec of WORKSPACE_COHORTS) {
      const seed=buildWorkspaceCohort(spec), teamId=seed.roster!.team.id;
      const wanted=seed.roster!.participants.filter((p,index)=>index%6===5||index%4===0).length;
      assert.equal(seed.events.length,spec.occurrences);
      assert.equal(seed.events.every(record=>record.slots.length===wanted),true);
      const file=fileWorkspaceStorage(join(directory,`${spec.id}.json`));
      let reads=0,writes=0,readBytes=0,writeBytes=0;
      const storage:WorkspaceStorage={read(){reads++;const value=file.read();readBytes+=Buffer.byteLength(value??'');return value;},write(value){writes++;writeBytes+=Buffer.byteLength(value);file.write(value);}};
      let store=createWorkspaceStore(storage);
      const initial=store.update(0,()=>seed);
      assert.equal(initial.state,'confirmed');
      const reset=()=>{reads=0;writes=0;readBytes=0;writeBytes=0;};
      const measure=()=>({reads,writes,readBytes,writeBytes});
      const samples=[];
      for(let index=0;index<20;index++) {
        // Reconstruct the same shared store from an actual temporary JSON file each time.
        reset();let start=performance.now();store=createWorkspaceStore(storage);const revisit=performance.now()-start;
        const reloaded=measure();reset();
        const r=store.getSnapshot().events.find(record=>record.occurrence.id===FIRST_EVENT)!;
        const existing=r.currentAnswers.find(response=>response.participantId===FIRST_PERSON);
        const status=existing?.status==='present'?'absent':'present';
        start=performance.now();
        const saved=eventWorkspaceCommand(store,store.getSnapshot().revision,{kind:'answer',occurrenceId:FIRST_EVENT,input:{participantId:FIRST_PERSON,status,expectedRevision:existing?.revision??0}});
        const save=performance.now()-start,saveStorage=measure();
        assert.equal(saved.state,'confirmed');
        assert.equal(saveStorage.reads,2);assert.equal(saveStorage.writes,1);
        reset();start=performance.now();
        const readModel=workspaceAttendanceModel(store);
        const navigation=await readModel.navigation('s01-self');
        const schedule=await readModel.schedule({teamId,from:'2027-01-07T00:00:00Z',until:'2027-03-01T00:00:00Z'});
        const detail=await readModel.responseRoster({teamId,occurrenceId:FIRST_EVENT});
        const readback=performance.now()-start,projectionStorage=measure();
        assert.equal(navigation.teams[0]?.id,teamId);
        assert.equal(schedule.items[0]?.counts.answered,1);
        assert.equal(detail?.occurrence.counts.target,wanted);
        assert.equal(detail?.rows.items.find(row=>row.participant.id===FIRST_PERSON)?.response?.status,status);
        assert.equal(projectionStorage.reads,0);assert.equal(projectionStorage.writes,0);
        samples.push({revisit,save,readback,reloaded,saveStorage,projectionStorage});
      }
      results.push({...spec,targetPerOccurrence:wanted,initialStateBytes:Buffer.byteLength(JSON.stringify(seed)),
        save:stats(samples.map(x=>x.save)),revisit:stats(samples.map(x=>x.revisit)),threeModelReads:stats(samples.map(x=>x.readback)),
        logicalStorage:{reopen:samples[0]!.reloaded,save:samples[0]!.saveStorage,readModel:samples[0]!.projectionStorage},
        dbSql:'unmeasured',apiHttp:'unmeasured',network:'none in this isolated adapter',fullPageRefresh:'not-applicable in Node test'});
    }
    console.log(JSON.stringify({scope:'synthetic Node file workspace, 20 alternating answers per cohort',platform:process.platform,arch:process.arch,node:process.version,results},null,2));
  } finally { rmSync(directory,{recursive:true,force:true}); }
};
run().catch(error=>{console.error(error);process.exitCode=1;});
