import { GradeConfig, DEFAULT_GRADE_CONFIG } from "@/lib/grade-logic";
import { Team } from "@/types/app";
import { Database } from "@/types/supabase";

// JSONデータが GradeConfig[] 型かどうかを検証する型ガード
export function isGradeConfig(data: unknown): data is GradeConfig[] {
    if (!Array.isArray(data)) return false;

    // 配列の中身が GradeConfig の形状をしているかチェック
    return data.every(item =>
        typeof item === 'object' &&
        item !== null &&
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        'label' in item && typeof (item as any).label === 'string' &&
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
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

// Team型の検証と変換
type DbTeam = Database['public']['Tables']['teams']['Row'];

export function safeParseTeam(data: DbTeam | null | undefined): Team | null {
    if (!data) return null;
    
    // 必要なプロパティが存在するかチェックし、型を適合させる
    return {
        ...data,
        abbreviation: data.abbreviation || null,
        file_retention_days: data.file_retention_days || 30,
        deadline_message: data.deadline_message || null,
    };
}