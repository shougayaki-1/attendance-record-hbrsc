/**
 * アプリ全体で繰り返し使うトースト/通知文言。
 * 「同じ意味の文言を1箇所で管理し表記揺れを防ぐ」目的のため、
 * 文脈依存の固有メッセージ（例: "オーナー権限を譲渡しました"）は個別に書いてよい。
 */
export const TOAST = {
    CREATE_SUCCESS: "作成しました",
    UPDATE_SUCCESS: "更新しました",
    DELETE_SUCCESS: "削除しました",
    SAVE_SUCCESS: "保存しました",
    NETWORK_ERROR: "通信エラーが発生しました",
    /** "〇〇に失敗しました" を組み立てる。例: failure("更新") => "更新に失敗しました" */
    failure: (action: string) => `${action}に失敗しました`,
} as const;

/** フォームの必須入力など、共通のバリデーションメッセージ。 */
export const VALIDATION = {
    DATE_REQUIRED: "日付を選択してください",
    DATE_REQUIRED_INPUT: "日付を入力してください",
} as const;
