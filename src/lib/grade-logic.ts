export type GradeConfig = {
    label: string;
    offset: number;
};

// プリセット定義
export const GRADE_PRESETS: Record<string, { label: string; config: GradeConfig[]; startMonth: number }> = {
    jp_elem: {
        label: "日本の小学校 (4月)",
        startMonth: 4,
        config: [
            { label: "小6", offset: 0 },
            { label: "小5", offset: 1 },
            { label: "小4", offset: 2 },
            { label: "小3", offset: 3 },
            { label: "小2", offset: 4 },
            { label: "小1", offset: 5 },
        ]
    },
    jp_jhs: {
        label: "日本の中学校 (4月)",
        startMonth: 4,
        config: [
            { label: "中3", offset: 0 },
            { label: "中2", offset: 1 },
            { label: "中1", offset: 2 },
        ]
    },
    soccer_u: {
        label: "サッカー Uカテゴリ (4月)",
        startMonth: 4,
        config: [
            { label: "U-12", offset: 0 },
            { label: "U-11", offset: 1 },
            { label: "U-10", offset: 2 },
            { label: "U-9", offset: 3 },
            { label: "U-8", offset: 4 },
            { label: "キッズ", offset: 5 },
        ]
    },
    us_k12: {
        label: "US School (9月/Sep)",
        startMonth: 9,
        config: [
            { label: "12th Grade (Senior)", offset: 0 },
            { label: "11th Grade (Junior)", offset: 1 },
            { label: "10th Grade (Sophomore)", offset: 2 },
            { label: "9th Grade (Freshman)", offset: 3 },
            { label: "8th Grade", offset: 4 },
            { label: "7th Grade", offset: 5 },
        ]
    }
};

export const DEFAULT_GRADE_CONFIG = GRADE_PRESETS.jp_elem.config;

// 現在の年度を計算 (開始月を考慮)
export function getCurrentFiscalYear(startMonth: number = 4): number {
    const now = new Date();
    const currentMonth = now.getMonth() + 1; // 1-12
    const currentYear = now.getFullYear();

    return currentMonth < startMonth ? currentYear - 1 : currentYear;
}

// 卒業年度計算 (offset -> year)
export function calculateGraduationYear(offset: number, startMonth: number = 4): number {
    const currentFY = getCurrentFiscalYear(startMonth);
    return currentFY + offset;
}

// 学年ラベル取得 (year -> label)
export function getGradeLabel(
    graduationYear: number | null,
    config: GradeConfig[] = DEFAULT_GRADE_CONFIG,
    startMonth: number = 4
): string {
    if (!graduationYear) return "";

    const currentFY = getCurrentFiscalYear(startMonth);
    const diff = graduationYear - currentFY; // offset

    if (diff < 0) return "OB/OG";

    const match = config.find((c) => c.offset === diff);
    return match ? match.label : `${graduationYear}卒`;
}

// 生年月日(Date)から、その子の「生まれ年度(Fiscal Year)」を計算
export function getBirthFiscalYear(birthDate: Date, startMonth: number = 4): number {
    const year = birthDate.getFullYear();
    const month = birthDate.getMonth() + 1;
    // 4月1日生まれ問題など細かいルールは国によるが、ここではシンプルに月判定
    // 開始月より前なら前年度
    return month < startMonth ? year - 1 : year;
}

// 生年月日から「指定された基準年齢の卒業年度」を計算
// baseAge: 12(小), 15(中), 18(高) など
export function calculateGraduationYearFromDob(dobStr: string, baseAge: number = 12, startMonth: number = 4): number {
    const dob = new Date(dobStr);
    if (isNaN(dob.getTime())) return 0;

    const birthFy = getBirthFiscalYear(dob, startMonth);

    // 生まれ年度 + 基準年齢 = 卒業年度
    return birthFy + baseAge;
}