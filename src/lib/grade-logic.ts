// 日本の会計年度（4月始まり）を取得
export function getCurrentFiscalYear(): number {
    const now = new Date();
    // 1月~3月なら、年度は「去年」 (例: 2026年3月 -> 2025年度)
    return now.getMonth() < 3 ? now.getFullYear() - 1 : now.getFullYear();
}

// UIの選択肢定義 (label: 表示名, offset: 卒業までの年数)
export const GRADE_OPTIONS = [
    { label: "小6", offset: 0 },
    { label: "小5", offset: 1 },
    { label: "小4", offset: 2 },
    { label: "小3", offset: 3 },
    { label: "小2", offset: 4 },
    { label: "小1", offset: 5 },
    // 必要に応じて中学生なども追加可能
    // { label: "中3", offset: -3 }, // 中学卒業は小6の3年後なので計算注意
];

/**
 * オフセット値から「保存すべき卒業年度」を計算する
 * 例: 現在2025年度で、小5(offset=1)を選択 -> 2026を返す
 */
export function calculateGraduationYear(offset: number): number {
    const currentFY = getCurrentFiscalYear();
    return currentFY + offset;
}

/**
 * DBの「卒業年度」から「現在の学年ラベル」に逆変換する
 * 例: 現在2025年度で、DBが2026 -> "小5" を返す
 */
export function getGradeLabel(graduationYear: number | null): string {
    if (!graduationYear) return "";

    const currentFY = getCurrentFiscalYear();
    const diff = graduationYear - currentFY; // 卒業まであと何年か

    // diffとGRADE_OPTIONSを照合してラベルを返す
    const match = GRADE_OPTIONS.find((opt) => opt.offset === diff);

    if (match) return match.label;
    if (diff < 0) return "OB/OG";
    return `${graduationYear}卒`; // 対応する学年がない場合
}