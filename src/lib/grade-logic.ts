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

// 自動ラベル生成ロジック
function getAutomaticLabel(offset: number): string | null {
    // offset 0 = 小6 (基準)

    // 大学院や社会人など (マイナス方向へ拡張)
    if (offset <= -11) return "OB/OG";

    // 大学: -7(大1) ~ -10(大4)
    if (offset >= -10 && offset <= -7) {
        const grade = 4 - (-7 - offset);
        return `大${grade}`;
    }
    // 高校: -4(高1) ~ -6(高3)
    if (offset >= -6 && offset <= -4) {
        const grade = 3 - (-4 - offset);
        return `高${grade}`;
    }
    // 中学: -1(中1) ~ -3(中3)
    if (offset >= -3 && offset <= -1) {
        const grade = 3 - (-1 - offset);
        return `中${grade}`;
    }
    // 小学校: 0(小6) ~ 5(小1)
    if (offset >= 0 && offset <= 5) {
        const grade = 6 - offset;
        return `小${grade}`;
    }
    // 幼稚園: 6(年長) ~ 8(年少)
    if (offset === 6) return "年長";
    if (offset === 7) return "年中";
    if (offset === 8) return "年少";

    // 未就園児など (プラス方向へ拡張)
    if (offset === 9) return "2歳児";
    if (offset === 10) return "1歳児";
    if (offset === 11) return "0歳児";

    // 範囲外でも計算可能な場合は「小-1」のような表示を避けるためnullを返す
    // -> 呼び出し元で "〇年卒" にフォールバックされる
    return null;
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

    // 1. 設定リストにある場合はそれを最優先
    const match = config.find((c) => c.offset === diff);
    if (match) return match.label;

    // 2. 設定になくても、一般的な学校範囲なら自動生成する
    const autoLabel = getAutomaticLabel(diff);
    if (autoLabel) return autoLabel;

    // 3. それでも当てはまらない場合は年卒表記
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

export const GRADE_PRESETS = {
    kindergarten: [
        { label: "年長", offset: 0 }, // 基準年齢6歳の場合
        { label: "年中", offset: 1 },
        { label: "年少", offset: 2 },
    ],
    elementary: [
        { label: "小6", offset: 0 }, // 基準年齢12歳の場合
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