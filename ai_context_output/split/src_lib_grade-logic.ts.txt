export type GradeConfig = {
    label: string;
    offset: number;
};

// 現在の年度を計算 (日本時間 JST 考慮)
export function getCurrentFiscalYear(startMonth: number = 4, startDay: number = 1): number {
    const now = new Date();
    // UTC時刻に9時間足してJSTの「日時」にする
    const jstOffset = 9 * 60 * 60 * 1000;
    const jstNow = new Date(now.getTime() + jstOffset);

    const currentYear = jstNow.getUTCFullYear();
    const currentMonth = jstNow.getUTCMonth() + 1;
    const currentDay = jstNow.getUTCDate();

    if (currentMonth < startMonth || (currentMonth === startMonth && currentDay < startDay)) {
        return currentYear - 1;
    }

    return currentYear;
}

export function calculateGraduationYear(offset: number, startMonth: number = 4, startDay: number = 1): number {
    const currentFY = getCurrentFiscalYear(startMonth, startDay);
    return currentFY + offset;
}

export function getGradeLabel(
    graduationYear: number | null,
    config: GradeConfig[] = DEFAULT_GRADE_CONFIG,
    startMonth: number = 4,
    startDay: number = 1
): string {
    if (!graduationYear) return "";

    const currentFY = getCurrentFiscalYear(startMonth, startDay);
    const diff = graduationYear - currentFY;

    // ★修正: 設定リストにある場合はそれを最優先で返す（マイナス値でも設定があれば有効）
    const match = config.find((c) => c.offset === diff);
    if (match) return match.label;

    // 設定になく、かつマイナスの場合はOB/OG
    if (diff < 0) return "OB/OG";

    return `${graduationYear}卒`;
}

export const DEFAULT_GRADE_CONFIG: GradeConfig[] = [
    { label: "小6", offset: 0 },
    { label: "小5", offset: 1 },
    { label: "小4", offset: 2 },
    { label: "小3", offset: 3 },
    { label: "小2", offset: 4 },
    { label: "小1", offset: 5 },
];

// プリセット定義 (GradeConfigEditorで使用)
export const GRADE_PRESETS = {
    kindergarten: [
        { label: "年長", offset: 0 },
        { label: "年中", offset: 1 },
        { label: "年少", offset: 2 },
    ],
    elementary: [
        { label: "小6", offset: 0 },
        { label: "小5", offset: 1 },
        { label: "小4", offset: 2 },
        { label: "小3", offset: 3 },
        { label: "小2", offset: 4 },
        { label: "小1", offset: 5 },
    ],
    juniorHigh: [
        { label: "中3", offset: 0 },
        { label: "中2", offset: 1 },
        { label: "中1", offset: 2 },
    ],
    highSchool: [
        { label: "高3", offset: 0 },
        { label: "高2", offset: 1 },
        { label: "高1", offset: 2 },
    ],
    university: [
        { label: "大4", offset: 0 },
        { label: "大3", offset: 1 },
        { label: "大2", offset: 2 },
        { label: "大1", offset: 3 },
    ],
};

// 生年月日から卒業年度を算出
export function calculateGraduationYearFromDob(dobStr: string, baseAge: number = 12, startMonth: number = 4, startDay: number = 1): number {
    if (!dobStr) return 0;

    const normalized = dobStr.replace(/\//g, "-");
    const parts = normalized.split("-");

    let year: number, month: number, day: number;

    if (parts.length === 3) {
        year = parseInt(parts[0], 10);
        month = parseInt(parts[1], 10);
        day = parseInt(parts[2], 10);
    } else {
        const d = new Date(dobStr);
        if (isNaN(d.getTime())) return 0;
        year = d.getFullYear();
        month = d.getMonth() + 1;
        day = d.getDate();
    }

    if (isNaN(year) || isNaN(month) || isNaN(day)) return 0;

    let birthFy = year;
    if (month < startMonth || (month === startMonth && day < startDay)) {
        birthFy = year - 1;
    }

    return birthFy + baseAge;
}