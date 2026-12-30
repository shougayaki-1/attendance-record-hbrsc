export type GradeConfig = {
    label: string;
    offset: number;
};

// 現在の年度を計算 (日本時間 JST 考慮)
export function getCurrentFiscalYear(startMonth: number = 4, startDay: number = 1): number {
    const now = new Date();
    
    const jstString = now.toLocaleString("en-US", { timeZone: "Asia/Tokyo" });
    const jstDate = new Date(jstString);

    const currentYear = jstDate.getFullYear();
    const currentMonth = jstDate.getMonth() + 1;
    const currentDay = jstDate.getDate();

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
    if (offset <= -11) return "OB/OG";
    
    // 大学: -7(大1) ~ -10(大4)
    if (offset >= -10 && offset <= -7) {
        return `大${-(offset + 6)}`;
    }
    // 高校: -4(高1) ~ -6(高3)
    if (offset >= -6 && offset <= -4) {
        return `高${-(offset + 3)}`;
    }
    // 中学: -1(中1) ~ -3(中3)
    if (offset >= -3 && offset <= -1) {
        return `中${-offset}`;
    }
    
    // 小学校: 0(小6) ~ 5(小1)
    if (offset >= 0 && offset <= 5) {
        return `小${6 - offset}`;
    }
    
    // 幼稚園
    if (offset === 6) return "年長";
    if (offset === 7) return "年中";
    if (offset === 8) return "年少";
    
    // 未就園児
    if (offset === 9) return "2歳児";
    if (offset === 10) return "1歳児";
    if (offset === 11) return "0歳児";
    
    return null;
}

export function getGradeLabel(
    graduationYear: number | null,
    config: GradeConfig[] = DEFAULT_GRADE_CONFIG,
    startMonth: number = 4,
    startDay: number = 1
): string {
    return getGradeLabelForYear(graduationYear, getCurrentFiscalYear(startMonth, startDay), config);
}

/** Read-only year projection using the existing team’s saved graduation-year convention. */
export function getGradeLabelForYear(
    graduationYear: number | null,
    fiscalYear: number,
    config: GradeConfig[] = DEFAULT_GRADE_CONFIG
): string {
    if (!graduationYear) return "";
    const diff = graduationYear - fiscalYear;

    const match = config.find((c) => c.offset === diff);
    if (match) return match.label;

    const autoLabel = getAutomaticLabel(diff);
    if (autoLabel) return autoLabel;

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

export function calculateGraduationYearFromDob(dobStr: string, baseAge: number = 12, startMonth: number = 4, startDay: number = 1): number {
    if (!dobStr) return 0;

    // スラッシュをハイフンに統一
    const normalized = dobStr.replace(/\//g, "-");
    const parts = normalized.split("-");

    // YYYY-MM-DD 形式 (3パーツ) 以外はサポートしない
    if (parts.length !== 3) {
        return 0;
    }

    // parts.length === 3 が確定しているため、各要素は undefined にならない前提で処理
    // 不要な ?? "" を削除してブランチカバレッジを改善
    const year = parseInt(parts[0] as string, 10);
    const month = parseInt(parts[1] as string, 10);
    const day = parseInt(parts[2] as string, 10);

    if (isNaN(year) || isNaN(month) || isNaN(day)) return 0;

    // 日付の妥当性チェック
    const d = new Date(year, month - 1, day);
    
    // JSのDateは日付あふれを自動補正するため、元の値と一致するか確認する
    const isYearMatch = d.getFullYear() === year;
    const isMonthMatch = d.getMonth() + 1 === month;
    
    if (!isYearMatch || !isMonthMatch) {
        return 0;
    }

    let birthFy = year;

    if (month < startMonth || (month === startMonth && day < startDay)) {
        birthFy = year - 1;
    }

    return birthFy + baseAge;
}