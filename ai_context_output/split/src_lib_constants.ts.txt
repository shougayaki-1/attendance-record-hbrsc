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