import { z } from "zod";

// 空文字をnullに変換するヘルパー
const emptyToNull = z.string().transform((v) => (v === "" ? null : v));

// --- イベント用スキーマ ---
export const eventSchema = z.object({
    teamId: z.string().uuid(),
    title: z.string().min(1, "タイトルを入力してください").max(100, "タイトルは100文字以内で入力してください"),
    eventType: z.string().max(20, "属性は20文字以内で入力してください"),
    location: z.string().max(100, "場所は100文字以内で入力してください").optional().nullable(),
    locationUrl: z.string().url("正しいURL形式で入力してください").optional().nullable().or(z.literal("")),
    description: z.string().max(2000, "詳細は2000文字以内で入力してください").optional().nullable(),
    startAt: z.string().datetime({ message: "開始日時の形式が正しくありません" }),
    endAt: z.string().datetime().optional().nullable().or(z.literal("")), // 空文字OK
    scheduledAt: z.string().datetime().optional().nullable().or(z.literal("")),
    targetGradYears: z.array(z.number()).optional(),
});

// --- お知らせ用スキーマ ---
export const announcementSchema = z.object({
    teamId: z.string().uuid(),
    title: z.string().min(1, "タイトルを入力してください").max(100, "タイトルは100文字以内で入力してください"),
    content: z.string().min(1, "本文を入力してください").max(5000, "本文は5000文字以内で入力してください"),
    importance: z.enum(["normal", "high"]),
    scheduledAt: z.string().datetime().optional().nullable().or(z.literal("")),
});

// --- メンバー用スキーマ ---
export const memberSchema = z.object({
    teamId: z.string().uuid(),
    name: z.string().min(1, "名前を入力してください").max(50, "名前は50文字以内で入力してください"),
    birthMonth: z.number().min(1).max(12),
    gradeOffset: z.number().optional(), // 任意
});