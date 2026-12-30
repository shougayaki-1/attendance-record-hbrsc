import { describe, expect, it } from "vitest";
import { confirmed } from "@/features/attendance-roster/fixtures";
import { BASIC_ROSTER, PERSPECTIVES, SAMPLE_NOW, SCHOOL_ROSTER, sampleDraft, projectDatedRoster, seedPublished } from "./fixtures";
import { amendEvent, cancelEvent, correctAnswer, counts, duplicateEvent, makeDraft, previewTargets, publishDraft, refreshTargets, saveAnswer, seriesDrafts, viewForPerspective, type EventRecord, type Result } from "./model";

const now = SAMPLE_NOW;
function value<T>(value: Result<T>): T {
  if (!value.ok) throw new Error(value.message);
  return value.value;
}
const roster = SCHOOL_ROSTER;
const project = projectDatedRoster(roster);
const record = () => seedPublished()[0]!;
const answer = (r: EventRecord, id: string, status: "present"|"absent" = "present") =>
  value(saveAnswer(r,{participantId:id,status,expectedRevision:r.currentAnswers.find(x=>x.participantId===id)?.revision ?? 0},now));
describe("ordinary synthetic workflow", () => {
  it("S01 uses the shared names-only roster to publish, respond and see one confirmed answer", () => {
    const r = value(publishDraft({...sampleDraft(BASIC_ROSTER.team,"basic"),targetPlan:{mode:"all"}},
      now,projectDatedRoster(BASIC_ROSTER)));
    expect(counts(r)).toEqual({target:10,answered:0,unanswered:10,plannedPresent:0});
    const saved=answer(r,"P1");
    expect(saved.currentAnswers).toHaveLength(1);
    expect(counts(saved)).toEqual({target:10,answered:1,unanswered:9,plannedPresent:1});
    expect(viewForPerspective(saved,PERSPECTIVES.self,true).unfinishedIds).toEqual([]);
    expect(answer(saved,"P1")).toBe(saved);
  });
  it("combines rows and deduplicates individuals; intersecting criteria select two", () => {
    const p=project(roster.team.id,"2027-01-07T00:00:00Z",now);
    expect(value(previewTargets({mode:"conditions",conditions:[{grades:[4],groupIds:[]},{grades:[],groupIds:["A"]}],
      explicitParticipantIds:["P3"]},p)).count).toBe(6);
    expect(value(previewTargets({mode:"conditions",conditions:[{grades:[4],groupIds:["A"]}],
      explicitParticipantIds:[]},p)).count).toBe(2);
    expect(value(previewTargets({mode:"conditions",conditions:[{grades:[4],groupIds:[]},{grades:[],groupIds:["GK"]}],
      explicitParticipantIds:["P6"]},p)).participants.map(p=>p.id)).toEqual(["P1","P2","P3","P4","P6","P7"]);
  });
  it("distinguishes viewing and answering; changes 4/6 to 5/6 without duplicate", () => {
    let r=record();
    expect(viewForPerspective(r,PERSPECTIVES.viewer,false)).toEqual({bodyVisible:true,responseIds:[],unfinishedIds:[]});
    expect(viewForPerspective(r,PERSPECTIVES.manager,true).bodyVisible).toBe(true);
    for (const id of ["P1","P2","P3","P4"]) r=answer(r,id);
    expect(counts(r)).toEqual({target:6,answered:4,unanswered:2,plannedPresent:4});
    r=answer(r,"P5","absent");
    expect(counts(r)).toEqual({target:6,answered:5,unanswered:1,plannedPresent:4});
    expect(answer(r,"P5","absent")).toBe(r);
  });
  it("retains per-event audience when team defaults change", () => {
    const stored=record();
    const team={...roster.team,defaultAudience:"response-targets" as const};
    expect(stored.occurrence.audience).toBe("team-all");
    expect(makeDraft(team,"new","2027-01-07T00:00Z").audience).toBe("response-targets");
  });
  it("rejects empty, invalid and unknown target conditions, but zero future targets may publish", () => {
    const d=sampleDraft(roster.team,"future","2027-04-11T00:00:00Z");
    expect(publishDraft(d,now,project).ok).toBe(false);
    expect(publishDraft({...d,targetPlan:{mode:"conditions",conditions:[{grades:[],groupIds:[]}],explicitParticipantIds:[]}},now,project).ok).toBe(false);
    expect(publishDraft({...d,targetPlan:{mode:"conditions",conditions:[{grades:[12],groupIds:[]}],explicitParticipantIds:[]}},now,project).ok).toBe(true);
    expect(publishDraft({...d,targetPlan:{mode:"conditions",conditions:[{grades:[],groupIds:["missing"]}],explicitParticipantIds:[]}},now,project).ok).toBe(false);
  });
  it("accepts an added participant's first answer after deadline, not existing or strict", () => {
    const deadline="2026-12-31T00:00:00Z";
    const d={...sampleDraft(roster.team,"future"),targetPlan:{mode:"all" as const},deadlineAt:deadline};
    const published=value(publishDraft(d,now,project));
    const nextRoster=confirmed(roster,"join",[{kind:"participant-add",id:"P9",input:{name:"新しい選手"},from:"2027-01-02"}]);
    const at="2027-01-03T00:00:00Z";
    const changed=value(refreshTargets(published,at,projectDatedRoster(nextRoster)));
    expect(counts(changed).target).toBe(9);
    const saved=value(saveAnswer(changed,{participantId:"P9",status:"present"},at));
    expect(saveAnswer(saved,{participantId:"P9",status:"absent"},at).ok).toBe(false);
    expect(saveAnswer(saved,{participantId:"P1",status:"present"},at).ok).toBe(false);
    expect(saveAnswer({...changed,occurrence:{...changed.occurrence,lateNewTarget:"strict"}},{participantId:"P9",status:"present"},at).ok).toBe(false);
  });
  it("does not extend a participant added before the deadline unconditionally", () => {
    const deadline="2027-01-02T00:00:00Z";
    const d={...sampleDraft(roster.team,"before"),targetPlan:{mode:"all" as const},deadlineAt:deadline};
    const r=value(publishDraft(d,now,project));
    const added=confirmed(roster,"join-before",[{kind:"participant-add",id:"P9",input:{name:"新選手"},from:"2026-12-30"}]);
    const refreshed=value(refreshTargets(r,"2027-01-01T00:00Z",projectDatedRoster(added)));
    expect(saveAnswer(refreshed,{participantId:"P9",status:"present"},"2027-01-03T00:00Z").ok).toBe(false);
  });
  it("an explicitly unchanged fixed roster remains fixed through location-only edits", () => {
    const d={...sampleDraft(roster.team,"fixed-edit"),targetPlan:{mode:"fixed" as const,participantIds:["P1","P2"]},
      targetMode:"fixed" as const};
    const r=value(publishDraft(d,now,project));
    const removed=confirmed(roster,"leave-fixed-edit",[{kind:"participant-leave",id:"P1",until:"2027-01-01"}]);
    const edited=value(amendEvent(r,{location:"別会場"},"keep","2027-01-03T00:00Z",projectDatedRoster(removed)));
    expect(counts(edited).target).toBe(2);
    expect(edited.slots.map(s=>s.participantId)).toEqual(["P1","P2"]);
  });
  it("preserves finalized participant label through later roster name changes", () => {
    const r=value(refreshTargets(record(),"2027-01-07T00:00Z",project));
    const p1=r.slots.find(s=>s.participantId==="P1")!;
    const edited=confirmed(roster,"rename",[{kind:"participant-edit",id:"P1",input:{name:"後日変更",manualGrade:{baseYear:2026,grade:4}}}]);
    expect(value(refreshTargets(r,"2027-01-08T00:00Z",projectDatedRoster(edited))).slots.find(s=>s.participantId==="P1")?.participantName).toBe(p1.participantName);
  });
  it("validates late/early arrival time, and rejects a stale edit rather than overwriting", () => {
    const r=record();
    expect(saveAnswer(r,{participantId:"P1",status:"late"},now).ok).toBe(false);
    const saved=value(saveAnswer(r,{participantId:"P1",status:"late",arrivalAt:"2027-01-07T00:15:00Z",expectedRevision:0},now));
    expect(counts(saved).plannedPresent).toBe(1);
    expect(saveAnswer(saved,{participantId:"P1",status:"absent",expectedRevision:0},now).ok).toBe(false);
    expect(saveAnswer(saved,{participantId:"P1",status:"early-leave",departureAt:"2027-01-07T00:45:00Z",expectedRevision:1},now).ok).toBe(true);
  });
  it("keeps excluded answers in history, does not silently restore on rejoin", () => {
    const r=answer(record(),"P1");
    const removed = confirmed(roster,"withdraw",[{kind:"participant-leave",id:"P1",until:"2027-01-02"}]);
    const at="2027-01-03T00:00:00Z";
    const next=value(refreshTargets(r,at,projectDatedRoster(removed)));
    expect(counts(next).answered).toBe(0);
    expect(next.answerHistory.some(h=>h.reason==="excluded"&&h.response.participantId==="P1")).toBe(true);
    const back=value(refreshTargets(next,"2027-01-04T00:00Z",project));
    expect(counts(back)).toEqual({target:6,answered:0,unanswered:6,plannedPresent:0});
    expect(back.answerHistory).toHaveLength(2);
  });
  it("fixed events never change with roster; capacity is a confirmation, not a waiting list", () => {
    const d={...sampleDraft(roster.team,"fixed"),targetPlan:{mode:"fixed" as const,participantIds:["P1","P2"]},
      targetMode:"fixed" as const,capacity:2};
    const r=value(publishDraft(d,now,project));
    expect(publishDraft({...d,capacity:1},now,project).ok).toBe(false);
    expect(value(previewTargets(d.targetPlan,project(roster.team.id,d.startsAt,now),3)).vacancies).toBe(1);
    const removed=confirmed(roster,"withdraw",[{kind:"participant-leave",id:"P1",until:"2027-01-01"}]);
    expect(value(refreshTargets(r,"2027-01-03T00:00Z",projectDatedRoster(removed)))).toBe(r);
  });
  it("freezes historical targets and offers a separate correction with audit", () => {
    const r=answer(record(),"P1");
    const final=value(refreshTargets(r,"2027-01-07T00:00:00Z",project));
    expect(final.occurrence.status).toBe("finalized");
    const removed=confirmed(roster,"withdraw",[{kind:"participant-leave",id:"P1",until:"2027-01-08"}]);
    expect(value(refreshTargets(final,"2027-01-09T00:00Z",projectDatedRoster(removed)))).toBe(final);
    expect(saveAnswer(final,{participantId:"P1",status:"absent"},"2027-01-09T00:00Z").ok).toBe(false);
    const corrected=value(correctAnswer(final,{participantId:"P1",status:"absent"},"記録訂正","2027-01-09T00:00Z"));
    expect(counts(corrected).target).toBe(6);
    expect(corrected.answerHistory).toHaveLength(2);
    expect(corrected.audit.at(-1)?.action).toBe("correct");
  });
  it("handles weekly occurrences, one change, re-answer and cancellation in isolation", () => {
    const d={...sampleDraft(roster.team,"series","2027-02-07T00:00Z"),targetPlan:{mode:"all" as const}};
    const ds=value(seriesDrafts(d,"weekly",["2027-02-07","2027-02-14","2027-02-21","2027-02-28"],["2027-02-14"],
      {"2027-02-21":"別会場"}));
    expect(ds).toHaveLength(3); expect(ds[1]?.location).toBe("別会場");
    const [a,b,c]=ds.map(draft=>value(publishDraft(draft,now,project)));
    const changed=value(amendEvent(answer(b!,"P1"),{location:"再変更"},"request-again",now,project));
    expect(counts(changed).answered).toBe(0);
    expect(changed.answerHistory).toHaveLength(1);
    expect(counts(answer(changed,"P1")).answered).toBe(1);
    const cancelled=value(cancelEvent(c!,now));
    expect(cancelled.occurrence.status).toBe("cancelled");
    expect(a?.occurrence.location).toBe("架空グラウンド");
    expect(duplicateEvent(changed,"copy","2027-03-01T00:00Z").targetPlan.mode).toBe("unselected");
  });
});
