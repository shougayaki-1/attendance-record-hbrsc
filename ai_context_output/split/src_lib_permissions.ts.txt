export type Role = 'owner' | 'admin' | 'manager' | 'coach' | 'general';

// 権限レベル定義 (数値が大きいほど強い)
const ROLE_LEVELS: Record<Role, number> = {
    owner: 4,
    admin: 3,
    manager: 2,
    coach: 1,
    general: 0,
};

// UI表示用ラベル
export function getRoleLabel(role: string | undefined): string {
    switch (role) {
        case 'owner': return 'OWNER';
        case 'admin': return 'ADMIN';
        case 'manager': return 'MANAGER';
        case 'coach': return 'COACH';
        default: return 'MEMBER';
    }
}

/**
 * 指定されたロール以上の権限を持っているか判定する
 * @param currentRole ユーザーの現在のロール
 * @param requiredRole 必要な最低ランクのロール
 */
export function hasRole(currentRole: Role | undefined | null, requiredRole: Role): boolean {
    // ロール未定義の場合は 'general' として扱う
    const role = currentRole || 'general';
    return ROLE_LEVELS[role] >= ROLE_LEVELS[requiredRole];
}