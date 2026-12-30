import type { RosterRead } from "./data-port";
import { ordinaryGradeLabel, projectNextRosterPage, type RosterGroupLabel } from "./roster-display";
import { rosterGradeLabel, type RosterViewMember } from "../roster-view";
import type { GradeConfig } from "../grade-logic";

/** Current product uses its existing date context; only the ordinary cell display is projected.
 * These current rows are NOT a durable next-model source or a historical roster. */
export function projectCurrentRosterDisplay(rows: readonly RosterViewMember[], groupLabels: readonly RosterGroupLabel[],
    context: { teamId:string; onDate:string; gradeEnabled:boolean; fiscalYear:number; gradeConfig:GradeConfig[] }) {
    const standardGrades=new Map(Array.from({length:16},(_,i)=>i+1).map(value=>[ordinaryGradeLabel(value),value]));
    const ordinary:RosterRead={teamId:context.teamId,onDate:context.onDate,nextCursor:null,
        rows:rows.map(row=>{
            const label=rosterGradeLabel(row,context.fiscalYear,context.gradeConfig);
            // Only exact matching known labels may use the standard numeric representation.
            const grade=standardGrades.get(label);
            return {participantId:row.id,name:row.name,groupIds:row.group_ids??[],...(grade!==undefined?{grade}:{})};
        })};
    const display=projectNextRosterPage(ordinary,{gradeEnabled:context.gradeEnabled,groupLabels});
    const byId=new Map(rows.map(row=>[row.id,row]));
    return new Map(display.rows.map(row=>{
        const current=byId.get(row.id);
        const customLabel=current&&context.gradeEnabled?rosterGradeLabel(current,context.fiscalYear,context.gradeConfig):undefined;
        return [row.id,{...row,gradeLabel:customLabel??row.gradeLabel}];
    }));
}
