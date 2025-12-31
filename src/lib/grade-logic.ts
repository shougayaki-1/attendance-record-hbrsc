export type GradeConfig = {
    label: string;
    offset: number;
};

// 現在の年度を計算 (日本時間 JST 考慮)
export function getCurrentFiscalYear(startMonth: number = 4, startDay: number = 1): number {
    const now = new Date();

    // ★修正: サーバー時刻(UTC)に9時間を足してJSTに変換した「日付オブジェクト」を作る
    // これにより、4/1 00:00 JST (3/31 15:00 UTC) の時点で正しく4月1日として扱われる
    const jstOffset = 9 * 60 * 60 * 1000;
    const jstNow = new Date(now.getTime() + jstOffset);

    const currentYear = jstNow.getUTCFullYear(); // UTCメソッドを使う（jstNow自体がずらした時間なので）
    const currentMonth = jstNow.getUTCMonth() + 1;
    const currentDay = jstNow.getUTCDate();

    // 基準日と比較（月・日で比較）
    // 現在の月が開始月より前、または（同じ月かつ現在の日にちが開始日より前）なら昨年度
    if (currentMonth < startMonth || (currentMonth === startMonth && currentDay < startDay)) {
        return currentYear - 1;
    }

    return currentYear;
}

// 卒業年度計算 (offset -> year)
export function calculateGraduationYear(offset: number, startMonth: number = 4, startDay: number = 1): number {
    const currentFY = getCurrentFiscalYear(startMonth, startDay);
    return currentFY + offset;
}

// 学年ラベル取得
export function getGradeLabel(
    graduationYear: number | null,
    config: GradeConfig[] = [
        { label: "小6", offset: 0 }, { label: "小5", offset: 1 }, { label: "小4", offset: 2 },
        { label: "小3", offset: 3 }, { label: "小2", offset: 4 }, { label: "小1", offset: 5 },
    ],
    startMonth: number = 4,
    startDay: number = 1
): string {
    if (!graduationYear) return "";

    const currentFY = getCurrentFiscalYear(startMonth, startDay);
    const diff = graduationYear - currentFY; // 何年後に卒業するか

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

// 生年月日から卒業年度を算出するヘルパー
export function calculateGraduationYearFromDob(dobStr: string, baseAge: number = 12, startMonth: number = 4, startDay: number = 1): number {
    const dob = new Date(dobStr);
    if (isNaN(dob.getTime())) return 0;

    const year = dob.getFullYear();
    // ここは厳密なJST変換までは不要（生年月日は変わらないため）、ただし年度境界の生まれの人は注意が必要
    // 入力された文字列(YYYY-MM-DD)をそのまま解釈する
    const borderDateInBirthYear = new Date(year, startMonth - 1, startDay);
    const birthFy = (dob < borderDateInBirthYear) ? year - 1 : year;

    return birthFy + baseAge;
}