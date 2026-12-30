import { describe, expect, it } from "vitest";
import { createWorkspaceStore, newWorkspace, type WorkspaceState, type WorkspaceStorage } from "@/features/attendance-integration/workspace-store";
import { createSyntheticAttendanceModel } from "@/lib/attendance-web/synthetic-model";
import { confirmed, makeSchoolRoster, makeTenPersonRoster } from "@/features/attendance-roster/fixtures";
import type { RosterState } from "@/features/attendance-roster/model";
import { initialS01Links, readS01, sameCounts } from "@/features/attendance-integration/s01";
import { sampleDraft, SAMPLE_NOW } from "./fixtures";
import { counts, type EventRecord, type PlanOccurrence } from "./model";
import { applyEventWorkspaceCommand, eventWorkspaceCommand, refreshWorkspaceTargets, workspaceEventView, type EventWorkspaceCommand } from "./persisted";

// This pure transition suite has no browser API, DB, network, or credentials.
function fixture(roster: RosterState = makeTenPersonRoster()): WorkspaceState {
  return {
    ...newWorkspace(),roster,links:initialS01Links(roster),
    selectedTeamId:roster.team.id, simulationNow:SAMPLE_NOW
  };
}
function apply(state: WorkspaceState, ...commands:EventWorkspaceCommand[]):WorkspaceState {
  return commands.reduce(applyEventWorkspaceCommand,state);
}
const single=(state:WorkspaceState,id="demo",targetPlan:PlanOccurrence["targetPlan"]={mode:"all"})=>
  ({...sampleDraft(state.roster!.team,id),targetPlan});
const get=(state:WorkspaceState,id="demo")=>state.events.find(x=>x.occurrence.id===id)!;
const serialize=(state:WorkspaceState):WorkspaceState=>JSON.parse(JSON.stringify(state)) as WorkspaceState;

describe("persistent workflow transition contracts (synthetic)",()=>{
  it("S01: names only → draft → normal public occurrence → answer → serialization → independent read-back",async()=>{
    let state=fixture();
    const draft=single(state);
    state=apply(state,{kind:"draft-save",draft});
    expect(state.drafts).toHaveLength(1);
    state=serialize(state);
    state=apply(state,{kind:"publish",draft:state.drafts[0]!},{kind:"answer",occurrenceId:draft.id,input:{participantId:"P1",status:"present",expectedRevision:0}});
    expect(state.drafts).toHaveLength(0);
    const restored=serialize(state);
    const read=await readS01(restored.roster!,restored.links,get(restored));
    expect(read.detail?.rows.items.find(r=>r.participant.id==="P1")?.response?.status).toBe("present");
    expect(counts(get(restored))).toEqual({target:10,answered:1,unanswered:9,plannedPresent:1});
    expect(sameCounts(read.detail!.occurrence.counts,counts(get(restored)))).toBe(true);
    expect(workspaceEventView(restored,draft.id,"s01-self")?.view.unfinishedIds).toEqual([]);
  });
  it("preserves a single participant answer across another shared viewer and refuses repeated publish",()=>{
    let s=fixture();
    const d=single(s);
    s=apply(s,{kind:"publish",draft:d},{kind:"answer",occurrenceId:d.id,input:{participantId:"P2",status:"present",expectedRevision:0}});
    expect(workspaceEventView(s,d.id,"s01-parent")?.view.unfinishedIds).toEqual([]);
    expect(workspaceEventView(s,d.id,"s01-co-parent")?.view.responseIds).toEqual(["P2"]);
    expect(apply(s,{kind:"answer",occurrenceId:d.id,input:{participantId:"P2",status:"present",expectedRevision:1}})).toBe(s);
    expect(()=>apply(s,{kind:"publish",draft:d})).toThrow(/処理済み/);
    expect(counts(get(s)).answered).toBe(1);
  });
  it("S02: grouped targets and all-team visibility result in separate eligible participants",()=>{
    let s=fixture(makeSchoolRoster());
    s={...s,links:[...s.links,{accountId:"sample-viewer",teamId:s.roster!.team.id,participantId:"P8",relationship:"self",status:"active"}]};
    const d={...single(s,"demo",{mode:"conditions",conditions:[{grades:[4],groupIds:[]},{grades:[],groupIds:["A"]}],explicitParticipantIds:[]}),audience:"team-all" as const};
    s=apply(s,{kind:"publish",draft:d});
    expect(counts(get(s)).target).toBe(6);
    expect(workspaceEventView(s,"demo","sample-viewer")?.view).toEqual({bodyVisible:true,responseIds:[],unfinishedIds:[]});
    const intersect=single(s,"intersect",{mode:"conditions",conditions:[{grades:[4],groupIds:["A"]}],explicitParticipantIds:[]});
    s=apply(s,{kind:"publish",draft:intersect});
    expect(counts(get(s,"intersect")).target).toBe(2);
  });
  it("maintains team defaults independently of an existing occurrence override",()=>{
    let s=fixture(makeSchoolRoster());
    const d={...single(s),audience:"team-all" as const};
    s=apply(s,{kind:"publish",draft:d});
    const current=s.roster!;
    const next={...current,team:{...current.team,defaultAudience:"response-targets" as const}};
    s=refreshWorkspaceTargets(s,next);
    expect(get(s).occurrence.audience).toBe("team-all");
    expect(single(s,"next").audience).toBe("response-targets");
  });
  it("future roster change re-evaluates only dynamic schedules; fixed/capacity remain snapshots",()=>{
    let s=fixture(makeSchoolRoster());
    const normal=single(s);
    const fixed={...single(s,"fixed",{mode:"fixed",participantIds:["P1","P2"]}),targetMode:"fixed" as const,capacity:3};
    s=apply(s,{kind:"publish",draft:normal},{kind:"publish",draft:fixed});
    const next=confirmed(s.roster!,"add-roster",[{kind:"participant-add",id:"P9",input:{name:"新参加"},from:"2027-01-03"}]);
    const changed=refreshWorkspaceTargets(s,next,"2027-01-03T00:00Z");
    expect(counts(get(changed)).target).toBe(9);
    expect(counts(get(changed,"fixed")).target).toBe(2);
    expect(get(changed,"fixed").occurrence.capacity).toBe(3);
    expect(changed.roster!.participants.length).toBe(9);
    expect(()=>apply(changed,{kind:"publish",draft:{...fixed,id:"overflow",capacity:1}})).toThrow(/定員/);
    expect(changed.events).toHaveLength(2);
  });
  it("distinguishes late-added first answer, existing target, and strict policy",()=>{
    let s=fixture(makeSchoolRoster());
    const d={...single(s),deadlineAt:"2027-01-01T00:00Z"};
    s=apply(s,{kind:"publish",draft:d},{kind:"publish",draft:{...d,id:"strict",lateNewTarget:"strict"}});
    const next=confirmed(s.roster!,"later-join",[{kind:"participant-add",id:"P9",input:{name:"追加参加者"},from:"2027-01-02"}]);
    s=refreshWorkspaceTargets(s,next,"2027-01-02T00:00Z");
    const answer={participantId:"P9",status:"present" as const,expectedRevision:0};
    s=apply(s,{kind:"answer",occurrenceId:"demo",input:answer});
    expect(()=>apply(s,{kind:"answer",occurrenceId:"demo",input:{participantId:"P1",status:"present"}})).toThrow(/締切/);
    expect(()=>apply(s,{kind:"answer",occurrenceId:"strict",input:answer})).toThrow(/締切/);
    expect(counts(get(s)).answered).toBe(1);
    expect(counts(get(s,"strict")).answered).toBe(0);
  });
  it("next year zero target can be published; adds a future eligible student without changing other occurrences",()=>{
    let s=fixture(makeSchoolRoster());
    const future={...sampleDraft(s.roster!.team,"future","2027-04-11T00:00Z"),
      targetPlan:{mode:"conditions" as const,conditions:[{grades:[6],groupIds:[]}],explicitParticipantIds:[]}};
    s=apply(s,{kind:"publish",draft:future});
    expect(counts(get(s,"future")).target).toBe(0);
    const next=confirmed(s.roster!,"new-future-6",[{kind:"participant-add",id:"P9",from:"2027-04-01",
      input:{name:"次年度の小6",manualGrade:{baseYear:2027,grade:6}}}]);
    s=refreshWorkspaceTargets(s,next);
    expect(counts(get(s,"future")).target).toBe(1);
  });
  it("beginning freezes names, classification and count; later correction retains prior answer and actor reason",async()=>{
    let s=fixture(makeSchoolRoster());
    s=apply(s,{kind:"publish",draft:single(s)},{kind:"answer",occurrenceId:"demo",input:{participantId:"P1",status:"present"}});
    s=apply(s,{kind:"clock",now:get(s).occurrence.startsAt});
    const finalized=get(s);
    expect(finalized.occurrence.status).toBe("finalized");
    const changed=confirmed(s.roster!,"rename-after",[{kind:"participant-edit",id:"P1",input:{name:"後日名称更新",manualGrade:{baseYear:2026,grade:4}}}]);
    s=refreshWorkspaceTargets(s,changed,"2027-01-08T00:00Z");
    expect(get(s)).toBe(finalized);
    expect(()=>apply(s,{kind:"answer",occurrenceId:"demo",input:{participantId:"P1",status:"absent"}})).toThrow(/終了/);
    s=apply(s,{kind:"correct",occurrenceId:"demo",input:{participantId:"P1",status:"absent"},reason:"合成訂正",actorLabel:"架空運営担当"});
    const restored=get(serialize(s));
    expect(restored.answerHistory.at(-1)?.actorLabel).toBe("架空運営担当");
    expect(restored.answerHistory.map(h=>h.response.status)).toEqual(["present","absent"]);
    expect(counts(restored).target).toBe(8);
    expect(counts(restored).plannedPresent).toBe(0);
    expect(restored.slots.find(p=>p.participantId==="P1")?.participantName).toBe("選手 1");
    const result=createSyntheticAttendanceModel({accounts:[],teams:[changed.team],participants:changed.participants,occurrences:[restored.occurrence],
      occurrenceParticipants:restored.slots,responses:restored.currentAnswers});
    expect(sameCounts((await result.responseRoster({teamId:changed.team.id,occurrenceId:restored.occurrence.id}))!.occurrence.counts,counts(restored))).toBe(true);
  });
  it("publishes recurring candidates once, edits one, requests re-answer and cancels a second without changing another",()=>{
    let s=fixture();
    const d={...sampleDraft(s.roster!.team,"weekly","2027-02-07T00:00Z"),targetPlan:{mode:"all" as const}};
    s=apply(s,{kind:"publish",draft:d,dates:["2027-02-07","2027-02-14","2027-02-21","2027-02-28"],
      excludedDates:["2027-02-14"],locationOverrides:{"2027-02-21":"別会場"}});
    expect(s.events).toHaveLength(3);const [a,b,c]=s.events as [EventRecord,EventRecord,EventRecord];
    s=apply(s,{kind:"answer",occurrenceId:b.occurrence.id,input:{participantId:"P1",status:"present"}},
      {kind:"amend",occurrenceId:b.occurrence.id,patch:{location:"変更会場"},responseMode:"request-again"},
      {kind:"cancel",occurrenceId:c.occurrence.id});
    expect(get(s,a.occurrence.id)).toBe(a);
    expect(get(s,c.occurrence.id).occurrence.status).toBe("cancelled");
    expect(get(s,b.occurrence.id).answerHistory).toHaveLength(1);
    expect(counts(get(s,b.occurrence.id)).answered).toBe(0);
    expect(serialize(s).events).toHaveLength(3);
  });
  it("past eligible body uses current condition, but frozen historical response IDs are not extended",()=>{
    let s=fixture(makeSchoolRoster());
    const draft={...single(s,"past",{mode:"conditions",conditions:[{grades:[4],groupIds:[]}],explicitParticipantIds:[]}),targetMode:"fixed" as const};
    s=apply(s,{kind:"publish",draft},{kind:"clock",now:draft.startsAt});
    const target=confirmed(s.roster!,"new-current-fit",[{kind:"participant-add",id:"P9",from:"2027-01-08",input:{name:"同学年新参加",manualGrade:{baseYear:2026,grade:4}}}]);
    s=refreshWorkspaceTargets(s,target,"2027-01-08T00:00Z");
    s={...s,links:[...s.links,{accountId:"new-view",participantId:"P9",teamId:target.team.id,relationship:"self",status:"active"}]};
    const view=workspaceEventView(s,"past","new-view")?.view;
    expect(view).toEqual({bodyVisible:true,responseIds:[],unfinishedIds:[]});
    expect(counts(get(s,"past")).target).toBe(4);
  });
});

describe("confirmed workspace persistence and restart",()=>{
  function medium() {
    let raw:string|null=null;
    let count=0;
    let failMode:"before"|"after"|undefined;
    const storage:WorkspaceStorage={read:()=>raw,write:json=>{
      count++;
      if(failMode==="before")throw new Error("synthetic store failure");
      raw=json;
      if(failMode==="after")throw new Error("synthetic confirmation failure");
    }};
    return {storage,writes:()=>count,fail(mode?:"before"|"after"){failMode=mode;}};
  }
  it("uses the same store to save and independently recreate S01 through roster, links, events and read-back",async()=>{
    const data=medium();
    const first=createWorkspaceStore(data.storage);
    const roster=makeTenPersonRoster();
    const registered=first.update(0,current=>({...current,roster,links:initialS01Links(roster),selectedTeamId:roster.team.id}));
    expect(registered.state).toBe("confirmed");
    const firstDraft=single(first.getSnapshot(),"S01");
    expect(eventWorkspaceCommand(first,first.getSnapshot().revision,{kind:"draft-save",draft:firstDraft}).state).toBe("confirmed");
    const reloaded=createWorkspaceStore(data.storage);
    expect(reloaded.getSnapshot().drafts[0]?.title).toBe(firstDraft.title);
    expect(eventWorkspaceCommand(reloaded,reloaded.getSnapshot().revision,{kind:"publish",draft:firstDraft}).state).toBe("confirmed");
    expect(eventWorkspaceCommand(reloaded,reloaded.getSnapshot().revision,{kind:"answer",occurrenceId:"S01",input:{participantId:"P1",status:"present",expectedRevision:0}}).state).toBe("confirmed");
    const restarted=createWorkspaceStore(data.storage);
    expect(restarted.getSnapshot().revision).toBe(4);
    expect(restarted.getSnapshot().drafts).toHaveLength(0);
    const record=get(restarted.getSnapshot(),"S01");
    expect(counts(record)).toEqual({target:10,answered:1,unanswered:9,plannedPresent:1});
    expect(record.answerHistory).toHaveLength(1);
    const read=await readS01(restarted.getSnapshot().roster!, restarted.getSnapshot().links,record);
    expect(read.detail?.rows.items.find(row=>row.participant.id==="P1")?.response?.status).toBe("present");
    expect(read.schedule!.items[0]!.counts).toEqual(counts(record));
    expect(data.writes()).toBe(4);
    expect(eventWorkspaceCommand(restarted,restarted.getSnapshot().revision,{kind:"answer",occurrenceId:"S01",input:{participantId:"P1",status:"present",expectedRevision:1}}).state).toBe("unchanged");
    expect(data.writes()).toBe(4);
  });
  it("exposes no success for revision conflict or failed-confirmation, reloads committed data once",()=>{
    const data=medium();const store=createWorkspaceStore(data.storage);
    expect(store.update(0,()=>fixture()).state).toBe("confirmed");
    const draft=single(store.getSnapshot());
    expect(eventWorkspaceCommand(store,store.getSnapshot().revision,{kind:"publish",draft}).state).toBe("confirmed");
    expect(eventWorkspaceCommand(store,0,{kind:"answer",occurrenceId:draft.id,input:{participantId:"P1",status:"present"}}).state).toBe("conflict");
    const before=store.getSnapshot();
    data.fail("after");
    const uncertain=eventWorkspaceCommand(store,before.revision,{kind:"answer",occurrenceId:draft.id,input:{participantId:"P1",status:"present",expectedRevision:0}});
    expect(uncertain.state).toBe("rejected");
    expect(store.getSnapshot()).toBe(before); // no premature success
    expect(eventWorkspaceCommand(store,before.revision,{kind:"answer",occurrenceId:draft.id,input:{participantId:"P1",status:"present",expectedRevision:0}}).state).toBe("rejected");
    data.fail();
    expect(store.reload().state).toBe("confirmed");
    const result=get(store.getSnapshot());
    expect(counts(result).answered).toBe(1);
    expect(result.answerHistory).toHaveLength(1);
    expect(createWorkspaceStore(data.storage).getSnapshot().events[0]!.answerHistory).toHaveLength(1);
  });
});
