import { z } from "zod";

// メールアドレス正規化ヘルパー (小文字化 + トリム)
// ★修正: preprocessを使って、バリデーション「前」に正規化を行う
const normalizedEmail = z.preprocess(
    (val) => (typeof val === "string" ? val.trim().toLowerCase() : val),
    z.string().email("有効なメールアドレスを入力してください")
);

// --- イベント用 ---
export const eventSchema = z.object({
    teamId: z.string().uuid(),
    title: z.string().min(1, "タイトルを入力してください").max(100, "タイトルは100文字以内で入力してください"),
    eventType: z.string().max(20, "属性は20文字以内で入力してください"),
    location: z.string().max(100, "場所は100文字以内で入力してください").optional().nullable(),
    locationUrl: z.string().url("正しいURL形式で入力してください").optional().nullable().or(z.literal("")),
    locationAddress: z.string().max(200).optional().nullable(),
    locationLatitude: z.number().min(-90).max(90).optional().nullable(),
    locationLongitude: z.number().min(-180).max(180).optional().nullable(),
    description: z.string().max(2000, "詳細は2000文字以内で入力してください").optional().nullable(),
    
    // ★修正: datetimeの検証でオフセット(タイムゾーン)を許容するように変更
    // (プロパティテストが生成する多様なISO文字列に対応するため)
    startAt: z.string().datetime({ message: "開始日時の形式が正しくありません", offset: true }),
    endAt: z.string().datetime({ offset: true }).optional().nullable().or(z.literal("")),
    scheduledAt: z.string().datetime({ offset: true }).optional().nullable().or(z.literal("")),

    // 期限と添付ファイル
    responseDeadline: z.string().datetime({ offset: true }).optional().nullable().or(z.literal("")),
    allowLateAnswer: z.coerce.boolean().optional(),
    attachments: z.string().optional(), // JSON文字列として受け取る

    targetGradYears: z.array(z.number()).optional(),
    targetGroupIds: z.array(z.string().uuid()).optional(),
});

// --- お知らせ用 ---
export const announcementSchema = z.object({
    teamId: z.string().uuid(),
    title: z.string().min(1, "タイトルを入力してください").max(100, "タイトルは100文字以内で入力してください"),
    content: z.string().min(1, "本文を入力してください").max(5000, "本文は5000文字以内で入力してください"),
    importance: z.enum(["normal", "high"]),
    scheduledAt: z.string().datetime({ offset: true }).optional().nullable().or(z.literal("")),
    targetGradYears: z.array(z.number()).optional(),
    targetGroupIds: z.array(z.string().uuid()).optional(),
});

// --- メンバー用 ---
export const memberSchema = z.object({
    teamId: z.string().uuid(),
    name: z.string().min(1, "名前を入力してください").max(50, "名前は50文字以内で入力してください"),
    birthMonth: z.number().min(1).max(12).optional(),
    birthday: z.string().optional(),
    gradeOffset: z.number().optional(),
    role: z.string().optional(),
});

// --- グループ用 ---
export const groupSchema = z.object({
    teamId: z.string().uuid(),
    name: z.string().min(1, "グループ名を入力してください").max(30, "30文字以内で入力してください"),
    parentId: z.string().optional(),
    targetGradOffsets: z.array(z.number()).optional(),
});

// --- チーム設定用 ---
export const teamConfigSchema = z.object({
    teamId: z.string().uuid(),
    name: z.string().min(1, "チーム名を入力してください").max(50, "チーム名は50文字以内で入力してください"),
    eventTypeConfig: z.string().max(1000, "文字数が多すぎます").optional(),
    logoUrl: z.string().optional(),
    fiscalMonth: z.number().min(1).max(12),
    fiscalDay: z.number().min(1).max(31),

    // 略称、保存期間、メッセージ
    abbreviation: z.string().max(10, "略称は10文字以内で入力してください").optional().nullable().or(z.literal("")),
    fileRetentionDays: z.number().min(1).max(365).default(30),
    deadlineMessage: z.string().max(200, "メッセージは200文字以内で入力してください").optional().nullable().or(z.literal("")),

    gradeConfig: z.string().optional().refine((val) => {
        if (!val) return true;
        try {
            const parsed = JSON.parse(val);
            return Array.isArray(parsed) && parsed.every(i => 'label' in i && 'offset' in i);
        } catch {
            return false;
        }
    }, "学年設定の形式が正しくありません"),
});

// --- テンプレート共通 ---
export const templateSchema = z.object({
    teamId: z.string().uuid(),
    name: z.string().max(50, "50文字以内で入力してください").nullable().optional(),
    title: z.string().max(100, "100文字以内で入力してください").nullable().optional(),
    content: z.string().max(2000, "2000文字以内で入力してください").nullable().optional(),
    description: z.string().max(2000, "2000文字以内で入力してください").nullable().optional(),
    url: z.string().url("正しいURL形式で入力してください").nullable().optional().or(z.literal("")),
    startTime: z.string().nullable().optional(),
    endTime: z.string().nullable().optional(),
    location: z.string().max(100, "100文字以内で入力してください").nullable().optional(),
    targetWeekday: z.string().nullable().optional(),
    // 共通位置情報 (FormData から来るため文字列を数値へ coerce)。
    address: z.string().max(200).nullable().optional(),
    latitude: z.preprocess(
        (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
        z.number().min(-90).max(90).nullable().optional()
    ),
    longitude: z.preprocess(
        (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
        z.number().min(-180).max(180).nullable().optional()
    ),
});

// --- チーム作成用 ---
export const createTeamSchema = z.object({
    name: z.string().min(1, "チーム名を入力してください").max(50, "チーム名は50文字以内で入力してください"),
    category: z.enum(["school", "general"]),
});

// --- 認証用 (正規化適用) ---
export const loginSchema = z.object({
    email: normalizedEmail,
    password: z.string().min(1, "パスワードを入力してください"),
});

export const signupSchema = z.object({
    email: normalizedEmail,
    password: z.string().min(6, "パスワードは6文字以上で入力してください"),
});

export const passwordSchema = z.object({
    password: z.string().min(6, "パスワードは6文字以上で入力してください"),
});

export const emailSchema = z.object({
    email: normalizedEmail,
});

// --- プロフィール用 ---
export const profileSchema = z.object({
    name: z.string().min(1, "名前を入力してください").max(50, "名前は50文字以内で入力してください"),
});
