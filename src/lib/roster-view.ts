import { MEMBER_STATUS, TEAM_CATEGORY } from "./constants";
import { getGradeLabelForYear, type GradeConfig } from "./grade-logic";
import { rosterSearchKey } from "./roster-search";

/** Ordinary display projection of rows already supplied by the existing members page. */
export interface RosterViewMember {
    id: string;
    name: string;
    role: string | null;
    status: string;
    graduation_year: number | null;
    group_ids: string[];
}
export interface RosterViewQuery {
    search: string;
    groupId: string | null;
    role: "player" | "staff" | "all";
    archived: boolean;
    grade: string;
}
export const UNKNOWN_GRADE_FILTER = "__unknown_grade__";

export function rosterGradeLabel(member: RosterViewMember, fiscalYear: number, gradeConfig: GradeConfig[]): string {
    if (member.role && member.role !== "general") return "スタッフ";
    return getGradeLabelForYear(member.graduation_year, fiscalYear, gradeConfig) || "未設定";
}

export function filterRosterView<T extends RosterViewMember>(rows: readonly T[], query: RosterViewQuery,
    category: string, fiscalYear: number, grades: GradeConfig[]): T[] {
    const search = rosterSearchKey(query.search);
    return rows.filter(row => {
        if ((row.status === MEMBER_STATUS.ARCHIVED) !== query.archived) return false;
        if (search && !rosterSearchKey(row.name).includes(search)) return false;
        if (query.groupId && !row.group_ids?.includes(query.groupId)) return false;
        // Keep exactly the existing selected-tab semantics; this is a display filter, not a role decision.
        if (query.role === "player" && row.role !== "general" && row.role !== null) return false;
        if (query.role === "staff" && (row.role === "general" || row.role === null)) return false;
        if (query.grade !== "all" && category === TEAM_CATEGORY.SCHOOL) {
            if (query.grade === UNKNOWN_GRADE_FILTER) {
                if (row.graduation_year || row.role && row.role !== "general") return false;
            } else if (getGradeLabelForYear(row.graduation_year, fiscalYear, grades) !== query.grade) return false;
        }
        return true;
    });
}

export function rosterGroupCounts(rows: readonly RosterViewMember[], groupIds: readonly string[]): Record<string, number> {
    const counts = new Map(groupIds.map(id => [id, 0]));
    for (const row of rows) {
        if (row.status !== MEMBER_STATUS.ACTIVE) continue;
        for (const id of new Set(row.group_ids)) {
            if (counts.has(id)) counts.set(id, counts.get(id)! + 1);
        }
    }
    return Object.fromEntries(counts);
}

/** Grade-only future preview: no guessed enrollment or historic membership state from legacy rows. */
export function nextYearGradePreview(rows: readonly RosterViewMember[], fiscalYear: number, gradeConfig: GradeConfig[]) {
    const players = rows.filter(row => row.status === MEMBER_STATUS.ACTIVE && (row.role === "general" || row.role === null));
    const projections = players.map(row => ({
        id: row.id, name: row.name,
        current: rosterGradeLabel(row, fiscalYear, gradeConfig),
        next: rosterGradeLabel(row, fiscalYear + 1, gradeConfig),
    }));
    return { currentYear: fiscalYear, nextYear: fiscalYear + 1,
        known: projections.filter(row => row.current !== "未設定").length,
        unknown: projections.filter(row => row.current === "未設定").length, projections };
}
