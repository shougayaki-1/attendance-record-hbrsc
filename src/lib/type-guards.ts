import { GradeConfig, DEFAULT_GRADE_CONFIG } from "@/lib/grade-logic";

// JSONデータが GradeConfig[] 型かどうかを検証する型ガード
export function isGradeConfig(data: unknown): data is GradeConfig[] {
    if (!Array.isArray(data)) return false;

    // 配列の中身が GradeConfig の形状をしているかチェック
    return data.every(item =>
        typeof item === 'object' &&
        item !== null &&
        'label' in item && typeof (item as any).label === 'string' &&
        'offset' in item && typeof (item as any).offset === 'number'
    );
}

// 安全に GradeConfig[] を取得するヘルパー
export function safeParseGradeConfig(data: unknown): GradeConfig[] {
    if (isGradeConfig(data)) {
        return data;
    }
    return DEFAULT_GRADE_CONFIG;
}

// 文字列配列の型ガード (event_type_config用)
export function isStringArray(data: unknown): data is string[] {
    return Array.isArray(data) && data.every(item => typeof item === 'string');
}