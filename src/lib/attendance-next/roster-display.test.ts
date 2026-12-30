import { describe, expect, it } from "vitest";
import type { RosterRead } from "./data-port";
import { projectConfirmedRosterYear, projectNextRosterPage, projectRosterReadResult } from "./roster-display";
const current:RosterRead={teamId:"fixture-team",onDate:"2026-12-30",nextCursor:null,rows:[
    {participantId:"P1",name:"架空　Ａ",grade:6,groupIds:["A","B","B"]},
    {participantId:"P2",name:"架空　Ａ",groupIds:[]},
]};
const next:RosterRead={teamId:"fixture-team",onDate:"2027-04-01",nextCursor:null,rows:[
    {participantId:"P1",name:"架空　Ａ",grade:7,groupIds:["B"]},
    {participantId:"P3",name:"架空新加入",grade:4,groupIds:["A"]},
]};
describe("ordinary typed roster supplied data",()=>{
    it("distinguishes not connected from a supplied empty page",()=>{
        expect(projectNextRosterPage(null,{gradeEnabled:false}).state).toBe("not-connected");
        expect(projectRosterReadResult({state:"unconfirmed",message:"fixture"},{gradeEnabled:false}).state).toBe("unconfirmed");
        expect(projectRosterReadResult({state:"unavailable",message:"fixture"},{gradeEnabled:false}).state).toBe("not-connected");
        expect(projectRosterReadResult({state:"ready",value:current},{gradeEnabled:false}).rows).toHaveLength(2);
        expect(projectNextRosterPage({...current,rows:[]},{gradeEnabled:false})).toMatchObject({state:"ready",pageSize:0});
    });
    it("normalizes search and preserves same names, grade, group multipliers and missing group labels",()=>{
        const data=projectNextRosterPage(current,{gradeEnabled:true,search:" 架空 a ",groupLabels:[{id:"A",name:"活動A"}]});
        expect(data.rows).toEqual([
            {id:"P1",name:"架空　Ａ",gradeLabel:"小6",groups:["活動A"],unnamedGroups:1},
            {id:"P2",name:"架空　Ａ",gradeLabel:"未設定",groups:[],unnamedGroups:0},
        ]);
    });
    it("retains server page cursor when current page filter matches zero",()=>{
        const data=projectNextRosterPage({...current,nextCursor:"more"},{gradeEnabled:false,search:"該当なし"});
        expect(data).toMatchObject({state:"ready",rows:[],pageSize:2,nextCursor:"more",hasMore:true});
    });
    it("omits academic information when disabled; filters only supplied list when enabled",()=>{
        const data=projectNextRosterPage(current,{gradeEnabled:false});
        expect(data.rows[0]?.gradeLabel).toBeUndefined();
        expect(projectNextRosterPage(current,{gradeEnabled:true,groupId:"B",grade:6}).rows.map(row=>row.id)).toEqual(["P1"]);
        expect(projectNextRosterPage(current,{gradeEnabled:true,grade:"unknown"}).rows.map(row=>row.id)).toEqual(["P2"]);
    });
    it("uses two complete dated inputs, including same identity and actual supplied grade",()=>{
        expect(projectConfirmedRosterYear(current,next,true,true,true)).toEqual({
            state:"ready",currentDate:"2026-12-30",nextDate:"2027-04-01",currentCount:2,nextCount:2,
            retained:[{id:"P1",name:"架空　Ａ",before:"小6",after:"中1"}],joined:["P3"],left:["P2"],
        });
    });
    it("does not manufacture next-year roster or a full difference from partial pages",()=>{
        expect(projectConfirmedRosterYear(current,null,true,true,true).state).toBe("not-connected");
        expect(projectConfirmedRosterYear(current,next,false,true,true).state).toBe("partial");
        expect(projectConfirmedRosterYear({...current,nextCursor:"more"},next,true,true,true).state).toBe("partial");
        expect(projectConfirmedRosterYear(current,{...next,teamId:"other"},true,true,true).state).toBe("partial");
        expect(projectConfirmedRosterYear(current,{...next,rows:[...next.rows,...next.rows]},true,true,true).state).toBe("partial");
    });
});
