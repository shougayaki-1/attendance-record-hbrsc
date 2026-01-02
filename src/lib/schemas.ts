import { z } from "zod";

// 空文字をnullに変換するヘルパー
const emptyToNull = z.string().transform((v) => (v === "" ? null : v));

// --- イベント用 ---
export const eventSchema = z.object({
    teamId: z.string().uuid(),
    title: z.string().min(1, "タイトルを入力してください").max(100, "タイトルは100文字以内で入力してください"),
    eventType: z.string().max(20, "属性は20文字以内で入力してください"),
    location: z.string().max(100, "場所は100文字以内で入力してください").optional().nullable(),
    locationUrl: z.string().url("正しいURL形式で入力してください").optional().nullable().or(z.literal("")),
    description: z.string().max(2000, "詳細は2000文字以内で入力してください").optional().nullable(),
    startAt: z.string().datetime({ message: "開始日時の形式が正しくありません" }),
    endAt: z.string().datetime().optional().nullable().or(z.literal("")),
    scheduledAt: z.string().datetime().optional().nullable().or(z.literal("")),
    targetGradYears: z.array(z.number()).optional(),
});

// --- お知らせ用 ---
export const announcementSchema = z.object({
    teamId: z.string().uuid(),
    title: z.string().min(1, "タイトルを入力してください").max(100, "タイトルは100文字以内で入力してください"),
    content: z.string().min(1, "本文を入力してください").max(5000, "本文は5000文字以内で入力してください"),
    importance: z.enum(["normal", "high"]),
    scheduledAt: z.string().datetime().optional().nullable().or(z.literal("")),
});

// --- メンバー用 ---
export const memberSchema = z.object({
    teamId: z.string().uuid(),
    name: z.string().min(1, "名前を入力してください").max(50, "名前は50文字以内で入力してください"),
    birthMonth: z.number().min(1).max(12),
    gradeOffset: z.number().optional(),
});

// --- チーム設定用 (新規追加) ---
export const teamConfigSchema = z.object({
    teamId: z.string().uuid(),
    name: z.string().min(1, "チーム名を入力してください").max(50, "チーム名は50文字以内で入力してください"),
    eventTypeConfig: z.string().max(1000, "文字数が多すぎます").optional(),
    logoUrl: z.string().optional(),
    fiscalMonth: z.number().min(1).max(12),
    fiscalDay: z.number().min(1).max(31),
});

// --- テンプレート共通 (新規追加) ---
// 各テンプレートで共通の構造を持ちつつ、必須項目が異なるため柔軟に定義
export const templateSchema = z.object({
    teamId: z.string().uuid(),
    name: z.string().max(50, "50文字以内で入力してください").optional(),
    title: z.string().max(100, "100文字以内で入力してください").optional(),
    content: z.string().max(2000, "2000文字以内で入力してください").optional(),
    url: z.string().url("正しいURL形式で入力してください").optional().or(z.literal("")),
    startTime: z.string().optional(),
    endTime: z.string().optional(),
    location: z.string().max(100, "100文字以内で入力してください").optional(),
});


// --- チーム作成用 (teamConfigSchemaとほぼ同じだが、ID不要) ---
export const createTeamSchema = z.object({
    name: z.string().min(1, "チーム名を入力してください").max(50, "チーム名は50文字以内で入力してください"),
    category: z.enum(["school", "general"]),
});

// --- 認証用 ---
export const loginSchema = z.object({
    email: z.string().email("有効なメールアドレスを入力してください"),
    password: z.string().min(1, "パスワードを入力してください"),
});

export const signupSchema = z.object({
    email: z.string().email("有効なメールアドレスを入力してください"),
    password: z.string().min(6, "パスワードは6文字以上で入力してください"),
});

export const passwordSchema = z.object({
    password: z.string().min(6, "パスワードは6文字以上で入力してください"),
});

export const emailSchema = z.object({
    email: z.string().email("有効なメールアドレスを入力してください"),
});

// --- プロフィール用 ---
export const profileSchema = z.object({
    name: z.string().min(1, "名前を入力してください").max(50, "名前は50文字以内で入力してください"),
});