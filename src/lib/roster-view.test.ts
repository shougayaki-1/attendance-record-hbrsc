import { describe, expect, it } from "vitest";
import { DEFAULT_GRADE_CONFIG } from "./grade-logic";
import { matchesRosterSearch } from "./roster-search";
import { filterRosterView, nextYearGradePreview, rosterGradeLabel, rosterGroupCounts, UNKNOWN_GRADE_FILTER, type RosterViewMember } from "./roster-view";

const rows: RosterViewMember[] = [
    { id:"A", name:"架空　Ａ", role:"general", status:"active", graduation_year:2027, group_ids:["G1","G2","G2"] },
    { id:"B", name:"架空 B", role:null, status:"active", graduation_year:null, group_ids:["G2"] },
    { id:"C", name:"架空 C", role:"coach", status:"active", graduation_year:null, group_ids:["G1"] },
    { id:"D", name:"架空 D", role:"general", status:"archived", graduation_year:2026, group_ids:["G1"] },
    { id:"E", name:"架空　Ａ", role:"general", status:"active", graduation_year:2028, group_ids:[] },
];
const defaults = { search:"", groupId:null, role:"player" as const, archived:false, grade:"all" };
const filtered = (query: Partial<Parameters<typeof filterRosterView>[1]>, category="school") =>
    filterRosterView(rows, {...defaults,...query},category,2026,DEFAULT_GRADE_CONFIG).map(row=>row.id);
describe("existing ordinary roster view",()=>{
    it("searches fullwidth and normalized names without changing the supplied names or collapsing same names",()=>{
        expect(filtered({search:"  架空 a  "})).toEqual(["A","E"]);
        expect(rows[0]!.name).toBe("架空　Ａ");
        expect(matchesRosterSearch("班　Ａ","班 a")).toBe(true);
    });
    it("intersects the visible list's existing tab, group, search and grade filters",()=>{
        expect(filtered({groupId:"G2", grade:"小5"})).toEqual(["A"]);
        expect(filtered({groupId:"G2",grade:UNKNOWN_GRADE_FILTER})).toEqual(["B"]);
        expect(filtered({role:"staff"})).toEqual(["C"]);
        expect(filtered({archived:true})).toEqual(["D"]);
        expect(filtered({grade:"小5"},"general")).toEqual(["A","B","E"]);
    });
    it("counts each actual group once per active member",()=>{
        expect(rosterGroupCounts(rows,["G1","G2"])).toEqual({G1:2,G2:2});
    });
    it("shows following-year labels from the existing team convention, not inferred history or staff",()=>{
        expect(rosterGradeLabel(rows[0]!,2026,DEFAULT_GRADE_CONFIG)).toBe("小5");
        const preview=nextYearGradePreview(rows,2026,DEFAULT_GRADE_CONFIG);
        expect(preview).toMatchObject({currentYear:2026,nextYear:2027,known:2,unknown:1});
        expect(preview.projections).toEqual([
            {id:"A",name:"架空　Ａ",current:"小5",next:"小6"},
            {id:"B",name:"架空 B",current:"未設定",next:"未設定"},
            {id:"E",name:"架空　Ａ",current:"小4",next:"小5"},
        ]);
    });
    it("respects custom grade labels and base graduation year instead of applying assumptions",()=>{
        expect(rosterGradeLabel(rows[0]!,2026,[{offset:1,label:"独自1"}])).toBe("独自1");
        expect(rosterGradeLabel(rows[2]!,2026,DEFAULT_GRADE_CONFIG)).toBe("スタッフ");
    });
});
