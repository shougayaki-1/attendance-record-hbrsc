import { format } from "date-fns";
import { ATTENDANCE_STATUS, ATTENDANCE_LABELS, DATE_FORMAT, TEAM_CATEGORY } from "@/lib/constants";
import { getGradeLabel, GradeConfig } from "@/lib/grade-logic";

/**
 * "HH:mm" 形式の文字列を時・分に分解する。
 * 値が欠けていたり数値でない場合は 0 にフォールバックする。
 */
export function parseTimeString(timeStr: string): { hours: number; minutes: number } {
    const [h = 0, m = 0] = timeStr.split(":").map(Number);
    return {
        hours: Number.isFinite(h) ? h : 0,
        minutes: Number.isFinite(m) ? m : 0,
    };
}

export type MemberSortOrder = "name" | "grade";

/** Index once for ordinary list filtering, rendering, and export. Preserve prior
 * Array.find semantics (first matching record) and leave original rows unchanged. */
export function indexFirstAttendance<T extends { member_id: string }>(rows: readonly T[]): ReadonlyMap<string, T> {
    const indexed = new Map<string, T>();
    for (const row of rows) {
        if (!indexed.has(row.member_id)) indexed.set(row.member_id, row);
    }
    return indexed;
}


/**
 * メンバーを名前順（ja ロケール）または学年順（卒業年の昇順、未設定は末尾）で並べ替える。
 * 非破壊（新しい配列を返す）。
 */
export function sortMembersByGradeOrName<T extends { name: string; graduation_year: number | null }>(
    members: T[],
    order: MemberSortOrder
): T[] {
    return [...members].sort((a, b) => {
        if (order === "name") return a.name.localeCompare(b.name, "ja");
        const gradeA = a.graduation_year || 9999;
        const gradeB = b.graduation_year || 9999;
        return gradeA - gradeB;
    });
}

/**
 * filterStatus に一致するメンバーのみを抽出する。"all" は全件を返す。
 * 出欠状態の取得方法は getStatus で受け取り、認証側/公開側の差分を吸収する。
 */
export function filterMembersByStatus<T>(
    members: T[],
    getStatus: (member: T) => string,
    filterStatus: string
): T[] {
    if (filterStatus === "all") return members;
    return members.filter((m) => getStatus(m) === filterStatus);
}

type CsvMember = {
    name: string;
    role: string | null;
    graduation_year: number | null;
    groups: { name: string }[] | null;
};

type CsvAttendance = {
    status: string;
    note: string | null;
    updated_at: string | null;
};

type CsvBuildOptions = {
    teamCategory: string;
    gradeConfig: GradeConfig[];
    fMonth: number;
    fDay: number;
};

/**
 * 出欠一覧CSVの行データを生成する（純粋関数）。
 * 認証側・公開側で共通の列構成（名前/属性/グループ/出欠/備考/更新日時）を返す。
 */
export function buildAttendanceCsvRows<M extends CsvMember>(
    members: M[],
    getAttendance: (member: M) => CsvAttendance | undefined,
    opts: CsvBuildOptions
): Record<string, string>[] {
    return members.map((m) => {
        const att = getAttendance(m);
        const statusLabel = ATTENDANCE_LABELS[att?.status || ATTENDANCE_STATUS.UNDECIDED] ?? "";
        const attribute =
            opts.teamCategory === TEAM_CATEGORY.SCHOOL
                ? m.role && m.role !== "general"
                    ? "スタッフ"
                    : getGradeLabel(m.graduation_year, opts.gradeConfig, opts.fMonth, opts.fDay)
                : "一般";
        const groupNames = m.groups ? m.groups.map((g) => g.name).join(", ") : "";
        const updated = att?.updated_at ? format(new Date(att.updated_at), DATE_FORMAT.ATTENDANCE_UPDATE) : "";

        return {
            "名前": m.name,
            "属性": attribute,
            "グループ": groupNames,
            "出欠": statusLabel,
            "備考": att?.note || "",
            "更新日時": updated,
        };
    });
}

/** ファイル名に使えない文字を "_" に置換する。 */
export function sanitizeFileName(name: string): string {
    return name.replace(/[\\/:*?"<>|]/g, "_");
}

/**
 * CSV文字列をBOM付きUTF-8でダウンロードさせる（クライアント専用・DOM操作）。
 */
export function triggerCsvDownload(csv: string, filename: string): void {
    const blob = new Blob([new Uint8Array([0xef, 0xbb, 0xbf]), csv], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}
