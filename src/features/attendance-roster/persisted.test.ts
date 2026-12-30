import { describe,expect,it } from "vitest";
import { mkdtempSync,readFileSync,rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileWorkspaceStorage } from "@/features/attendance-integration/workspace-file";
import { workspaceAttendanceModel } from "@/features/attendance-integration/workspace-model";
import { createWorkspaceStore,type WorkspaceStore,type WorkspaceStorage } from "@/features/attendance-integration/workspace-store";
import { eventWorkspaceCommand } from "@/features/attendance-preview/events/persisted";
import { makeDraft,counts,resolveTargets } from "@/features/attendance-preview/events/model";
import { projectDatedRoster } from "@/features/attendance-preview/events/fixtures";
import { gradeAt } from "./grade";
import { activeGroups,activeParticipant,queryRoster,type RosterCommand } from "./model";
import { makeSchoolRoster,makeSizedRoster } from "./fixtures";
import { inspectCsv,exportRosterCsv } from "./csv";
import { applyRosterToStore } from "./persisted";
import { projectFinalHistory,correctPersistedHistory,persistedFinalCounts } from "./persisted-history";

function storageFixture(initial:string|null=null) {
  let json=initial,reads=0,writes=0;
  const storage:WorkspaceStorage={read(){reads++;return json},write(value){writes++;json=value}};
  return {storage,counts:()=>({reads,writes}),reopen:()=>createWorkspaceStore(storage),snapshot:()=>json};
}
function assertOk(result:{state:string}){expect(["confirmed","unchanged"]).toContain(result.state);}
function change(store:WorkspaceStore,key:string,commands:RosterCommand[]){
  const result=applyRosterToStore(store,{kind:"change",operationId:key,expectedRevision:store.getSnapshot().roster!.revision,commands});
  assertOk(result);return result;
}
function event(store:WorkspaceStore,id:string){return store.getSnapshot().events.find(e=>e.occurrence.id===id)!;}
function setSchool(store:WorkspaceStore,roster=makeSchoolRoster()){
  assertOk(store.update(store.getSnapshot().revision,s=>({...s,roster,selectedTeamId:roster.team.id})));
}
function eventCommand(store:WorkspaceStore,command:Parameters<typeof eventWorkspaceCommand>[2]){
  const result=eventWorkspaceCommand(store,store.getSnapshot().revision,command);assertOk(result);return result;
}
function publishSchool(store:WorkspaceStore,id="practice",startsAt="2027-01-07T00:00:00Z"){
  const team=store.getSnapshot().roster!.team;
  eventCommand(store,{kind:"publish",draft:{...makeDraft(team,id,startsAt),title:"架空合同練習",targetPlan:{mode:"conditions",
    conditions:[{grades:[4],groupIds:[]},{grades:[],groupIds:["A"]}],explicitParticipantIds:[]}}});
}
function answerFour(store:WorkspaceStore,occurrenceId="practice"){
  eventCommand(store,{kind:"answer",occurrenceId,input:{participantId:"P1",status:"present"}});
  eventCommand(store,{kind:"answer",occurrenceId,input:{participantId:"P2",status:"late",arrivalAt:event(store,occurrenceId).occurrence.startsAt}});
  eventCommand(store,{kind:"answer",occurrenceId,input:{participantId:"P3",status:"absent"}});
  eventCommand(store,{kind:"answer",occurrenceId,input:{participantId:"P4",status:"present"}});
}
const baseCounts={target:6,answered:4,plannedPresent:3,unanswered:2};
const sampleDay="2026-12-30";
const growCommand:RosterCommand={kind:"participant-add",id:"P9",input:{name:"選手9",manualGrade:{baseYear:2026,grade:4}},from:sampleDay,groupIds:["A"]};

describe("shared synthetic persistent roster / year acceptance",()=>{
  it("S01：チーム名だけ、氏名だけ10人、再生成した共通storeから読み戻す",()=>{
    const f=storageFixture(),store=f.reopen();
    const create=applyRosterToStore(store,{kind:"create",id:"synthetic-team-new",operationId:"create-1",name:"十人サークル"});
    assertOk(create);
    expect(store.getSnapshot().staff).toMatchObject([{accountId:"s01-self",role:"owner",teamId:"synthetic-team-new"}]);
    expect(store.getSnapshot().selectedTeamId).toBe("synthetic-team-new");
    expect(store.getSnapshot().links).toHaveLength(0);
    expect(store.getSnapshot().roster?.groups).toHaveLength(0);
    change(store,"ten",Array.from({length:10},(_,i)=>({kind:"participant-add",id:"P"+(i+1),from:sampleDay,input:{name:"参加者"+(i+1)}})));
    const restarted=f.reopen().getSnapshot();
    expect(restarted.roster?.team.gradeEnabled).toBe(false);
    expect(restarted.roster?.participants.every(p=>p.dateOfBirth===undefined)).toBe(true);
    expect(queryRoster(restarted.roster!,{on:sampleDay}).total).toBe(10);
    expect(f.counts().writes).toBe(2);
  });
  it("S06/08：複数学年・グループ、分類と複数所属は再訪後も同じ",()=>{
    const f=storageFixture(),store=f.reopen();setSchool(store);
    change(store,"committee",[
      {kind:"category",category:{id:"C",name:"委員会"}},
      {kind:"group",group:{id:"PR",name:"広報",categoryId:"C"}},
      {kind:"membership",id:"P4",groupIds:["A","GK","PR"],effective:sampleDay},
    ]);
    const snapshot=f.reopen().getSnapshot(),roster=snapshot.roster!;
    expect(activeGroups(roster,"P4",sampleDay)).toEqual(["A","GK","PR"]);
    expect(roster.groups.find(group=>group.id==="PR")?.categoryId).toBe("C");
    expect(roster.groups.find(group=>group.id==="GK")?.categoryId).toBeUndefined();
    expect(snapshot.staff).toEqual([]);
    const projection=projectDatedRoster(roster)(roster.team.id,"2027-01-07T00:00:00Z",snapshot.simulationNow);
    const plans=[
      [{grades:[3,4],groupIds:[]}], [{grades:[],groupIds:["A","B"]}], [{grades:[4],groupIds:["A"]}],
      [{grades:[3,4],groupIds:["A"]}], [{grades:[3],groupIds:[]},{grades:[4],groupIds:["A"]}],
      [{grades:[4],groupIds:[]},{grades:[],groupIds:["GK"]}],
    ];
    for(const [idx,conditions] of plans.entries()){
      const result=resolveTargets({mode:"conditions",conditions,explicitParticipantIds:[]},projection);
      expect(result.ok&&result.value.length).toBe([8,8,2,4,6,6][idx]);
    }
  });
  it("S09：通常開催回への入団・退団の同一永続commitで対象と旧回答が一致",()=>{
    const f=storageFixture(),store=f.reopen();setSchool(store);publishSchool(store);answerFour(store);
    expect(counts(event(store,"practice"))).toEqual(baseCounts);
    const before=f.snapshot();
    change(store,"add-p9",[growCommand]);
    const restarted=f.reopen();
    expect(counts(event(restarted,"practice"))).toEqual({target:7,answered:4,plannedPresent:3,unanswered:3});
    const other=storageFixture(before).reopen();
    change(other,"leave-p1",[{kind:"participant-leave",id:"P1",until:"2026-12-31"}]);
    expect(counts(event(other,"practice"))).toEqual({target:5,answered:3,plannedPresent:2,unanswered:2});
    expect(event(other,"practice").answerHistory.some(entry=>entry.response.participantId==="P1"&&entry.reason==="excluded")).toBe(true);
  });
  it("S10：班変更の対象差分。開催回の現在値と名簿が同じ永続commit",()=>{
    const f=storageFixture(),store=f.reopen();setSchool(store);publishSchool(store);answerFour(store);
    const baseline=f.snapshot();
    change(store,"p5-leave-a",[{kind:"membership",id:"P5",groupIds:["B"],effective:sampleDay}]);
    const record=event(f.reopen(),"practice");
    expect(counts(record)).toEqual({target:5,answered:4,plannedPresent:3,unanswered:1});
    const other=storageFixture(baseline).reopen();
    change(other,"p7-add-a",[{kind:"membership",id:"P7",groupIds:["A","GK"],effective:sampleDay}]);
    expect(counts(event(other,"practice"))).toEqual({target:7,answered:4,plannedPresent:3,unanswered:3});
    eventCommand(other,{kind:"amend",occurrenceId:"practice",patch:{targetPlan:{mode:"conditions",conditions:[{grades:[4],groupIds:["A"]}],explicitParticipantIds:[]}},responseMode:"keep"});
    expect(counts(event(other,"practice"))).toEqual({target:2,answered:2,plannedPresent:1,unanswered:0});
  });
  it("S10b：対象から外れた回答は保存、再対象化でも古い回答は戻らない",()=>{
    const f=storageFixture(),store=f.reopen();setSchool(store);publishSchool(store);answerFour(store);
    eventCommand(store,{kind:"amend",occurrenceId:"practice",patch:{targetPlan:{mode:"conditions",conditions:[{grades:[4],groupIds:["B"]}],explicitParticipantIds:[]}},responseMode:"keep"});
    expect(counts(event(store,"practice"))).toEqual({target:2,answered:2,plannedPresent:2,unanswered:0});
    change(store,"p4-shift",[{kind:"membership",id:"P4",groupIds:["B","GK"],effective:sampleDay}]);
    const record=event(f.reopen(),"practice");
    expect(counts(record)).toEqual({target:3,answered:2,plannedPresent:2,unanswered:1});
    expect(record.currentAnswers.find(a=>a.participantId==="P4")).toBeUndefined();
    expect(record.answerHistory.some(a=>a.response.participantId==="P4"&&a.response.status==="present")).toBe(true);
  });
  it("S13：4/1生誕と4/2生誕・手動学年、 next year0人でも公開＆適格追加",()=>{
    const f=storageFixture(),store=f.reopen();setSchool(store);
    change(store,"dob",[
      {kind:"participant-add",id:"birth1",input:{name:"DOB1",dateOfBirth:"2016-04-01"},from:sampleDay},
      {kind:"participant-add",id:"birth2",input:{name:"DOB2",dateOfBirth:"2016-04-02"},from:sampleDay},
    ]);
    const roster=f.reopen().getSnapshot().roster!;
    expect(gradeAt(roster.participants.find(p=>p.id==="birth1")!,"2027-04-01")).toBe(6);
    expect(gradeAt(roster.participants.find(p=>p.id==="birth2")!,"2027-04-01")).toBe(5);
    expect(gradeAt(roster.participants.find(p=>p.id==="P1")!,"2027-04-01")).toBe(5);
    const draft={...makeDraft(roster.team,"next-year","2027-04-10T00:00:00Z"),title:"次年度7年",
      targetPlan:{mode:"conditions" as const,conditions:[{grades:[7],groupIds:[]}],explicitParticipantIds:[]}};
    eventCommand(store,{kind:"publish",draft});
    expect(counts(event(store,"next-year")).target).toBe(0);
    change(store,"new-grade7",[{kind:"participant-add",id:"grade7",input:{name:"次年度加入",manualGrade:{baseYear:2027,grade:7}},from:"2027-04-01"}]);
    expect(counts(event(f.reopen(),"next-year")).target).toBe(1);
    expect(activeParticipant(f.reopen().getSnapshot().roster!,"grade7",sampleDay)).toBe(false);
  });
  it("S14/15：開始済回は同一保存状態から不変、明示訂正は EventRecord だけを更新",()=>{
    const f=storageFixture(),store=f.reopen();setSchool(store);
    publishSchool(store,"first","2027-01-07T00:00:00Z");publishSchool(store,"second","2027-01-14T00:00:00Z");publishSchool(store,"third","2027-01-21T00:00:00Z");answerFour(store,"first");
    eventCommand(store,{kind:"clock",now:"2027-01-07T00:00:00Z"});
    const frozen=JSON.stringify(event(store,"first"));
    change(store,"future-growth",[{...growCommand,from:"2027-01-08"} as RosterCommand]);
    const reopened=f.reopen();
    expect(JSON.stringify(event(reopened,"first"))).toBe(frozen);
    expect(reopened.getSnapshot().events.map(e=>counts(e).target)).toEqual([6,7,7]);
    const original=projectFinalHistory(event(reopened,"first"))!;
    expect(persistedFinalCounts(event(reopened,"first"))).toMatchObject({...baseCounts,responseRate:4/6});
    expect(original.snapshot.members.map(m=>m.name)).toContain("選手 1");
    const response=event(reopened,"first").currentAnswers.find(a=>a.participantId==="P1")!;
    assertOk(correctPersistedHistory(reopened,{occurrenceId:"first",input:{participantId:"P1",status:"absent",expectedRevision:response.revision},reason:"架空の記録誤り"}));
    const after=f.reopen().getSnapshot(),record=after.events.find(e=>e.occurrence.id==="first")!;
    expect(projectFinalHistory(record)?.corrections.at(-1)).toMatchObject({actorLabel:"合成運営者",reason:"架空の記録誤り",before:{response:"present"},after:{response:"absent"}});
    expect(persistedFinalCounts(record)).toMatchObject({target:6,answered:4,plannedPresent:2,unanswered:2});
    expect("finalOccurrences" in after).toBe(false);expect("finalCorrections" in after).toBe(false);
  });
  it.each([20,80,300] as const)("S20：%i人の全件検索・50件・同じCSV再実行0書込",async size=>{
    const f=storageFixture(),store=f.reopen();setSchool(store,makeSizedRoster(size));
    const restored=f.reopen(),roster=restored.getSnapshot().roster!;
    const page=queryRoster(roster,{on:sampleDay});expect(page.items.length).toBe(Math.min(50,size));
    const id="P"+String(size).padStart(3,"0");
    expect(queryRoster(roster,{on:sampleDay,search:"参加者"+String(size).padStart(3,"0")}).items.map(row=>row.id)).toEqual([id]);
    const csv=await inspectCsv(roster,exportRosterCsv(roster,sampleDay),sampleDay,"same-csv");
    expect(csv.rows.every(row=>row.action==="変更なし")).toBe(true);
    const writesBefore=f.counts().writes;
    assertOk(applyRosterToStore(restored,{kind:"change",operationId:csv.operationId,expectedRevision:csv.revision,commands:csv.rows.flatMap(row=>row.command??[])}));
    expect(f.counts().writes).toBe(writesBefore);
    expect(f.reopen().getSnapshot().roster?.participants.length).toBe(size);
  });
  it("S20：CSV51件を共通storeへ追加、一度の確認保存・再実行0件",async()=>{
    const f=storageFixture(),store=f.reopen();setSchool(store,makeSizedRoster(20));
    const roster=store.getSnapshot().roster!,csv=await inspectCsv(roster,"氏名\n"+Array.from({length:51},(_,i)=>"新規"+(i+1)).join("\n"),sampleDay,"csv51");
    const request={kind:"change" as const,operationId:csv.operationId,expectedRevision:csv.revision,commands:csv.rows.flatMap(row=>row.command??[])};
    expect(csv.rows.length).toBe(51);
    const writes=f.counts().writes;
    assertOk(applyRosterToStore(store,request));expect(f.counts().writes).toBe(writes+1);
    assertOk(applyRosterToStore(f.reopen(),request));expect(f.counts().writes).toBe(writes+1);
    expect(f.reopen().getSnapshot().roster?.participants.length).toBe(71);
  });
});

describe("隔離した実ファイルの再訪と不明状態の確認",()=>{
  it("同一合成JSONからチーム、10人、学年、複数所属、開催確定履歴を新しいstoreで取得",async()=>{
    const dir=mkdtempSync(join(tmpdir(),"attendance-roster-synthetic-"));
    const file=join(dir,"workspace.json");
    try{
      const open=()=>createWorkspaceStore(fileWorkspaceStorage(file));
      const first=open();
      assertOk(applyRosterToStore(first,{kind:"create",operationId:"start",id:"synthetic-file-team",name:"架空ファイルクラブ"}));
      change(first,"ten",Array.from({length:10},(_,i)=>({kind:"participant-add",id:"P"+(i+1),input:{name:"参加者"+(i+1)},from:sampleDay})));
      const second=open();
      expect(second.getSnapshot().roster?.team.name).toBe("架空ファイルクラブ");
      expect((await workspaceAttendanceModel(second).roster({teamId:"synthetic-file-team",onDate:sampleDay})).items.length).toBe(10);
      const team=second.getSnapshot().roster!.team;
      change(second,"settings-group",[
        {kind:"team",name:team.name,gradeEnabled:true,defaultAudience:team.defaultAudience,defaultLateNewTarget:team.defaultLateNewTarget,shareApprovalRequired:false},
        {kind:"group",group:{id:"A",name:"A班"}},{kind:"category",category:{id:"training",name:"練習"}},
        {kind:"group",group:{id:"GK",name:"GK班",categoryId:"training"}},
        {kind:"participant-edit",id:"P4",input:{name:"参加者4",manualGrade:{baseYear:2026,grade:4}}},
        {kind:"membership",id:"P4",groupIds:["A","GK"],effective:sampleDay},
      ]);
      const third=open(),roster=third.getSnapshot().roster!;
      expect(activeGroups(roster,"P4","2027-04-01")).toEqual(["A","GK"]);
      expect(gradeAt(roster.participants.find(p=>p.id==="P4")!,"2027-04-01")).toBe(5);
      const draft={...makeDraft(roster.team,"file-event","2027-01-07T00:00:00Z"),title:"架空練習",targetPlan:{mode:"all" as const}};
      eventCommand(third,{kind:"publish",draft});
      eventCommand(third,{kind:"answer",occurrenceId:"file-event",input:{participantId:"P4",status:"present"}});
      eventCommand(third,{kind:"clock",now:"2027-01-07T00:00:00Z"});
      const fourth=open();
      change(fourth,"retire-after",[{kind:"participant-leave",id:"P4",until:"2027-01-08"}]);
      const frozen=event(open(),"file-event");
      expect(persistedFinalCounts(frozen)).toMatchObject({target:10,answered:1,plannedPresent:1});
      expect(projectFinalHistory(frozen)?.snapshot.members.find(m=>m.participantId==="P4")).toMatchObject({grade:4,groupIds:["A","GK"]});
      expect(JSON.parse(readFileSync(file,"utf8")).events.length).toBe(1);
      expect(JSON.parse(readFileSync(file,"utf8")).finalOccurrences).toBeUndefined();
    }finally{rmSync(dir,{recursive:true,force:true});}
  });
  it("保存後の読戻しが失敗したら未確定表示、再訪で確認するまで新規保存しない",()=>{
    let saved:string|null=null, fail=false,pending=false;
    const storage:WorkspaceStorage={
      read(){if(pending&&fail) throw new Error("synthetic read-back failure");return saved;},
      write(json){saved=json;pending=true;},
    };
    const store=createWorkspaceStore(storage);
    assertOk(applyRosterToStore(store,{kind:"create",operationId:"initial",id:"synthetic-recovery",name:"架空再開"}));
    pending=false;fail=true;
    const request={kind:"change" as const,operationId:"save-once",expectedRevision:store.getSnapshot().roster!.revision,commands:[
      {kind:"participant-add" as const,id:"P1",input:{name:"架空の選手"},from:sampleDay},
    ]};
    expect(applyRosterToStore(store,request).state).toBe("rejected");
    expect(store.getSnapshot().roster?.participants).toHaveLength(0);
    expect(applyRosterToStore(store,request).state).toBe("rejected");
    fail=false;
    expect(store.reload().state).toBe("confirmed");
    expect(store.getSnapshot().roster?.participants).toHaveLength(1);
    expect(applyRosterToStore(store,request).state).toBe("unchanged");
    expect(store.getSnapshot().roster?.participants).toHaveLength(1);
  });
});
