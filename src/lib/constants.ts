export const ROLES = {
    OWNER: 'owner',
    ADMIN: 'admin',
    MANAGER: 'manager',
    COACH: 'coach',
    GENERAL: 'general',
} as const;

export const MEMBER_STATUS = {
    ACTIVE: 'active',
    ARCHIVED: 'archived',
} as const;

export const TEAM_CATEGORY = {
    SCHOOL: 'school',
    GENERAL: 'general',
} as const;

export const ATTENDANCE_STATUS = {
    PRESENT: 'present',
    ABSENT: 'absent',
    LATE: 'late',
    EARLY_LEAVE: 'early_leave',
    UNDECIDED: 'undecided',
} as const;

export type AttendanceStatusValue = (typeof ATTENDANCE_STATUS)[keyof typeof ATTENDANCE_STATUS];

/** 出欠ステータスの日本語ラベル（一覧表示・CSV・バッジで共通利用） */
export const ATTENDANCE_LABELS: Record<string, string> = {
    [ATTENDANCE_STATUS.PRESENT]: '出席',
    [ATTENDANCE_STATUS.ABSENT]: '欠席',
    [ATTENDANCE_STATUS.LATE]: '遅刻',
    [ATTENDANCE_STATUS.EARLY_LEAVE]: '早退',
    [ATTENDANCE_STATUS.UNDECIDED]: '未回答',
};

/**
 * 出欠ステータスのブランド固定色（バッジ・トグル等で共通利用）。
 * Tailwind の CSS 変数ではなく、UI 上で固定された配色のため一元管理する。
 */
export const ATTENDANCE_COLORS: Record<string, { bg: string; hover: string; text: string }> = {
    [ATTENDANCE_STATUS.PRESENT]: { bg: '#1976D2', hover: '#1565C0', text: 'white' },
    [ATTENDANCE_STATUS.ABSENT]: { bg: '#D32F2F', hover: '#C62828', text: 'white' },
    [ATTENDANCE_STATUS.LATE]: { bg: '#FBC02D', hover: '#F9A825', text: 'white' },
    [ATTENDANCE_STATUS.EARLY_LEAVE]: { bg: '#FBC02D', hover: '#F9A825', text: 'white' },
};

/** date-fns のフォーマット文字列（表示・ファイル名で共通利用） */
export const DATE_FORMAT = {
    /** 更新日時の標準表示・CSV用 */
    ATTENDANCE_UPDATE: 'yyyy/MM/dd HH:mm',
    /** 一覧の行内に表示するコンパクトな更新日時 */
    ATTENDANCE_ROW: 'MM/dd HH:mm',
    /** CSVファイル名の日付プレフィックス */
    CSV_FILENAME: 'yyyyMMdd',
} as const;