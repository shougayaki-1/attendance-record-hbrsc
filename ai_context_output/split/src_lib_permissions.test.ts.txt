import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { hasRole, getRoleLabel, Role } from './permissions';
import { ROLES } from './constants';

describe('権限管理ロジック (permissions)', () => {

    describe('getRoleLabel', () => {
        it('ロールに対応する表示ラベルを返す', () => {
            expect(getRoleLabel('owner')).toBe('OWNER');
            expect(getRoleLabel('admin')).toBe('ADMIN');
            expect(getRoleLabel('manager')).toBe('MANAGER');
            expect(getRoleLabel('coach')).toBe('COACH');
            expect(getRoleLabel('general')).toBe('MEMBER');
        });

        it('未定義または不明なロールはMEMBERを返す', () => {
            expect(getRoleLabel(undefined)).toBe('MEMBER');
            expect(getRoleLabel('unknown_role')).toBe('MEMBER');
        });
    });

    describe('hasRole (権限チェック)', () => {
        // 権限の強さ: owner > admin > manager > coach > general

        it('上位の権限は下位の権限を包含する', () => {
            // オーナーは全ての権限を持つ
            expect(hasRole(ROLES.OWNER, ROLES.ADMIN)).toBe(true);
            expect(hasRole(ROLES.OWNER, ROLES.MANAGER)).toBe(true);
            expect(hasRole(ROLES.OWNER, ROLES.COACH)).toBe(true);
            expect(hasRole(ROLES.OWNER, ROLES.GENERAL)).toBe(true);
        });

        it('下位の権限は上位の権限を持たない', () => {
            // コーチはマネージャー以上の権限を持たない
            expect(hasRole(ROLES.COACH, ROLES.MANAGER)).toBe(false);
            expect(hasRole(ROLES.COACH, ROLES.ADMIN)).toBe(false);
            expect(hasRole(ROLES.COACH, ROLES.OWNER)).toBe(false);
        });

        it('同じ権限レベルなら許可される', () => {
            expect(hasRole(ROLES.MANAGER, ROLES.MANAGER)).toBe(true);
        });

        it('ロールが未定義(undefined/null)の場合は general (最低権限) として扱われる', () => {
            // general権限が必要な操作 -> OK
            expect(hasRole(undefined, ROLES.GENERAL)).toBe(true);
            expect(hasRole(null, ROLES.GENERAL)).toBe(true);

            // coach権限が必要な操作 -> NG
            expect(hasRole(undefined, ROLES.COACH)).toBe(false);
            expect(hasRole(null, ROLES.COACH)).toBe(false);
        });

        // プロパティテスト: 全ロールの組み合わせを検証
        it('【プロパティテスト】権限レベルの大小関係が常に守られていること', () => {
            // ロール定義とレベルの対応マップ（テスト用）
            const levels: Record<Role, number> = {
                owner: 4,
                admin: 3,
                manager: 2,
                coach: 1,
                general: 0
            };
            const roles = Object.keys(levels) as Role[];

            fc.assert(
                fc.property(
                    fc.constantFrom(...roles, undefined), // 現在のロール
                    fc.constantFrom(...roles),            // 要求されるロール
                    (currentRole, requiredRole) => {
                        const currentLevel = currentRole ? levels[currentRole] : 0;
                        const requiredLevel = levels[requiredRole];
                        
                        const result = hasRole(currentRole, requiredRole);
                        
                        // 期待値: 現在のレベル >= 要求レベル
                        expect(result).toBe(currentLevel >= requiredLevel);
                    }
                )
            );
        });
    });
});