import { describe,expect,it } from "vitest";
import { projectCurrentRosterDisplay } from "./current-roster-display";
import { DEFAULT_GRADE_CONFIG } from "../grade-logic";
const rows=[
    {id:"P1",name:"架空　Ａ",role:"general",status:"active",graduation_year:2026,group_ids:["A","B"]},
    {id:"P2",name:"架空　Ａ",role:"general",status:"archived",graduation_year:null,group_ids:["B"]},
    {id:"S",name:"架空スタッフ",role:"coach",status:"active",graduation_year:null,group_ids:[]},
];
const context={teamId:"fixture",onDate:"2026-12-30",gradeEnabled:true,fiscalYear:2026,gradeConfig:DEFAULT_GRADE_CONFIG};
describe("actual current product ordinary cell display",()=>{
    it("uses typed display without changing current row identities or supplied custom labels",()=>{
        const display=projectCurrentRosterDisplay(rows,[{id:"A",name:"第一班"}],context);
        expect([...display.keys()]).toEqual(["P1","P2","S"]);
        expect(display.get("P1")).toEqual({id:"P1",name:"架空　Ａ",gradeLabel:"小6",groups:["第一班"],unnamedGroups:1});
        expect(display.get("P2")?.gradeLabel).toBe("未設定");
        expect(display.get("S")?.gradeLabel).toBe("スタッフ");
        expect(projectCurrentRosterDisplay(rows,[],{...context,gradeConfig:[{label:"独自年度",offset:0}]}).get("P1")?.gradeLabel).toBe("独自年度");
    });
    it("leaves grade disabled and does not invent membership history",()=>{
        const display=projectCurrentRosterDisplay(rows,[],{...context,gradeEnabled:false});
        expect(display.get("P1")?.gradeLabel).toBeUndefined();
        expect(display.get("P1")?.unnamedGroups).toBe(2);
        expect(rows[0]?.group_ids).toEqual(["A","B"]);
    });
});
