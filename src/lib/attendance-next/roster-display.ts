import type { ReadResult, RosterRead } from "./data-port";
import { rosterSearchKey } from "../roster-search";

export interface RosterGroupLabel { id: string; name: string }
export interface RosterPresentationOptions {
    search?: string;
    groupId?: string;
    grade?: number | "unknown";
    gradeEnabled: boolean;
    groupLabels?: readonly RosterGroupLabel[];
}
export interface OrdinaryRosterPresentation {
    state: "ready" | "not-connected" | "unconfirmed";
    teamId?: string;
    date?: string;
    rows: {
        id: string;
        name: string;
        gradeLabel?: string;
        groups: string[];
        unnamedGroups: number;
    }[];
    pageSize: number;
    hasMore: boolean;
    nextCursor: string | null;
}

export function ordinaryGradeLabel(grade: number | undefined): string {
    if (grade === undefined) return "未設定";
    if (grade >= 1 && grade <= 6) return "小" + grade;
    if (grade >= 7 && grade <= 9) return "中" + (grade - 6);
    if (grade >= 10 && grade <= 12) return "高" + (grade - 9);
    if (grade >= 13 && grade <= 16) return "大" + (grade - 12);
    if (grade > 16) return "卒業相当";
    return "未設定";
}

/** Direct adaptation of the common read-result contract; errors are not an empty roster. */
export function projectRosterReadResult(result: ReadResult<RosterRead>, options: RosterPresentationOptions): OrdinaryRosterPresentation {
    if (result.state==="ready") return projectNextRosterPage(result.value,options);
    const missing=projectNextRosterPage(null,options);
    return result.state==="unconfirmed" ? {...missing,state:"unconfirmed"} : missing;
}

/** Display only already-supplied rows. Filtering is limited to this page, not a database search. */
export function projectNextRosterPage(data: RosterRead | null, options: RosterPresentationOptions): OrdinaryRosterPresentation {
    if (!data) return { state:"not-connected", rows:[], pageSize:0, hasMore:false, nextCursor:null };
    const groupNames = new Map(options.groupLabels?.map(group => [group.id, group.name]));
    const search = rosterSearchKey(options.search ?? "");
    const rows = data.rows.filter(row =>
        (!search || rosterSearchKey(row.name).includes(search)) &&
        (!options.groupId || row.groupIds.includes(options.groupId)) &&
        (!options.gradeEnabled || options.grade === undefined ||
            (options.grade === "unknown" ? row.grade === undefined : row.grade === options.grade))
    ).map(row => {
        const ids = [...new Set(row.groupIds)];
        const labels = ids.flatMap(id => groupNames.has(id) ? [groupNames.get(id)!] : []);
        return {
            id:row.participantId, name:row.name,
            ...(options.gradeEnabled ? {gradeLabel:ordinaryGradeLabel(row.grade)} : {}),
            groups:labels, unnamedGroups:ids.length-labels.length,
        };
    });
    return {state:"ready",teamId:data.teamId,date:data.onDate,rows,pageSize:data.rows.length,
        hasMore:data.nextCursor!==null,nextCursor:data.nextCursor};
}

export type ConfirmedRosterYearProjection =
    | { state:"not-connected" | "partial"; reason:string }
    | { state:"ready"; currentDate:string; nextDate:string; currentCount:number; nextCount:number;
        retained:{id:string;name:string;before:string;after:string}[]; joined:string[]; left:string[] };

/**
 * Compare separately supplied complete dated lists. No grade arithmetic, membership history,
 * enrollment change, or prediction may be derived from just a current page.
 */
export function projectConfirmedRosterYear(current: RosterRead | null, next: RosterRead | null,
    currentComplete: boolean, nextComplete: boolean, gradeEnabled: boolean): ConfirmedRosterYearProjection {
    if (!current || !next) return {state:"not-connected",reason:"次年度を含む確定済み名簿データは未接続です。"};
    if (current.teamId!==next.teamId || next.onDate <= current.onDate ||
        !currentComplete || !nextComplete || current.nextCursor!==null || next.nextCursor!==null) {
        return {state:"partial",reason:"両年度の同じチームの完全な名簿を取得してから比較してください。"};
    }
    const currentRows=new Map(current.rows.map(row=>[row.participantId,row]));
    const nextRows=new Map(next.rows.map(row=>[row.participantId,row]));
    // An incomplete or duplicated input cannot be represented as a confirmed full year count.
    if (currentRows.size!==current.rows.length || nextRows.size!==next.rows.length) {
        return {state:"partial",reason:"名簿の全件取得結果を確認してください。"};
    }
    const retained=next.rows.flatMap(row=>{
        const before=currentRows.get(row.participantId);
        return before?[{id:row.participantId,name:row.name,
            before:gradeEnabled?ordinaryGradeLabel(before.grade):"—",
            after:gradeEnabled?ordinaryGradeLabel(row.grade):"—"}]:[];
    });
    return {state:"ready",currentDate:current.onDate,nextDate:next.onDate,
        currentCount:currentRows.size,nextCount:nextRows.size,retained,
        joined:next.rows.filter(row=>!currentRows.has(row.participantId)).map(row=>row.participantId),
        left:current.rows.filter(row=>!nextRows.has(row.participantId)).map(row=>row.participantId)};
}
