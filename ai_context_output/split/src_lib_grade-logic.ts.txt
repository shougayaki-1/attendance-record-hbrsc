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

    if (diff < 0) return "OB/OG";

    const match = config.find((c) => c.offset === diff);
    return match ? match.label : `${graduationYear}卒`;
}

export const DEFAULT_GRADE_CONFIG: GradeConfig[] = [
    { label: "小6", offset: 0 },
    { label: "小5", offset: 1 },
    { label: "小4", offset: 2 },
    { label: "小3", offset: 3 },
    { label: "小2", offset: 4 },
    { label: "小1", offset: 5 },
];

// ★修正: 生年月日から卒業年度を算出 (フォーマット柔軟化)
export function calculateGraduationYearFromDob(dobStr: string, baseAge: number = 12, startMonth: number = 4, startDay: number = 1): number {
    if (!dobStr) return 0;

    // YYYY-MM-DD または YYYY/MM/DD に対応
    // まず区切り文字を統一
    const normalized = dobStr.replace(/\//g, "-");
    const parts = normalized.split("-");

    let year: number, month: number, day: number;

    if (parts.length === 3) {
        year = parseInt(parts[0], 10);
        month = parseInt(parts[1], 10);
        day = parseInt(parts[2], 10);
    } else {
        // パースできない形式の場合は Date.parse を試みる
        // ただし、Date.parseはローカルタイムゾーンの影響を受ける可能性があるため注意が必要
        // ここではあくまでバックアップ手段
        const d = new Date(dobStr);
        if (isNaN(d.getTime())) return 0;
        year = d.getFullYear();
        month = d.getMonth() + 1;
        day = d.getDate();
    }

    if (isNaN(year) || isNaN(month) || isNaN(day)) return 0;

    // 生まれた年度の計算
    // 指定された年度開始日より前なら「早生まれ」扱いで前年度とする
    let birthFy = year;
    if (month < startMonth || (month === startMonth && day < startDay)) {
        birthFy = year - 1;
    }

    return birthFy + baseAge;
}