import { describe, it, expect, vi } from 'vitest';
import { requireAdminRole, requireManagerRole, requireCoachRole } from './auth-check';
import { ROLES } from './constants';

// Supabaseクライアントのモック作成ヘルパー
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const createMockSupabase = (teamData: any, adminData: any) => {
    return {
        from: vi.fn((table) => {
            if (table === 'teams') {
                return {
                    select: vi.fn().mockReturnThis(),
                    eq: vi.fn().mockReturnThis(),
                    single: vi.fn().mockResolvedValue({ data: teamData }),
                };
            }
            if (table === 'team_admins') {
                return {
                    select: vi.fn().mockReturnThis(),
                    eq: vi.fn().mockReturnThis(),
                    single: vi.fn().mockResolvedValue({ data: adminData }),
                };
            }
            return {
                select: vi.fn().mockReturnThis(),
                eq: vi.fn().mockReturnThis(),
                single: vi.fn().mockResolvedValue({ data: null }),
            };
        }),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any;
};

describe('権限チェック (auth-check)', () => {
    const teamId = 'team-123';
    const userId = 'user-123';
    const otherUserId = 'user-999';

    describe('オーナー権限のチェック', () => {
        it('チームのオーナーであれば、どの役割を要求されても true を返す', async () => {
            // チームのオーナーが userId である状態をモック
            const mockClient = createMockSupabase({ owner_id: userId }, null);

            expect(await requireAdminRole(mockClient, teamId, userId)).toBe(true);
            expect(await requireManagerRole(mockClient, teamId, userId)).toBe(true);
            expect(await requireCoachRole(mockClient, teamId, userId)).toBe(true);
        });
    });

    describe('Admin (管理者) 権限のチェック', () => {
        it('Adminは全ての権限チェックをパスする', async () => {
            // オーナーではないが、team_admins に admin として登録されている
            const mockClient = createMockSupabase(
                { owner_id: otherUserId },
                { role: ROLES.ADMIN }
            );

            expect(await requireAdminRole(mockClient, teamId, userId)).toBe(true);
            expect(await requireManagerRole(mockClient, teamId, userId)).toBe(true);
            expect(await requireCoachRole(mockClient, teamId, userId)).toBe(true);
        });
    });

    describe('Manager (運営) 権限のチェック', () => {
        it('Managerは requireAdminRole 以外をパスする', async () => {
            const mockClient = createMockSupabase(
                { owner_id: otherUserId },
                { role: ROLES.MANAGER }
            );

            expect(await requireAdminRole(mockClient, teamId, userId)).toBe(false); // Admin権限はない
            expect(await requireManagerRole(mockClient, teamId, userId)).toBe(true);
            expect(await requireCoachRole(mockClient, teamId, userId)).toBe(true);
        });
    });

    describe('Coach (コーチ) 権限のチェック', () => {
        it('Coachは requireCoachRole のみをパスする', async () => {
            const mockClient = createMockSupabase(
                { owner_id: otherUserId },
                { role: ROLES.COACH }
            );

            expect(await requireAdminRole(mockClient, teamId, userId)).toBe(false);
            expect(await requireManagerRole(mockClient, teamId, userId)).toBe(false);
            expect(await requireCoachRole(mockClient, teamId, userId)).toBe(true);
        });
    });

    describe('権限なし (一般メンバー/部外者)', () => {
        it('権限がない場合は全て false を返す', async () => {
            // team_admins にレコードが存在しない (null)
            const mockClient = createMockSupabase(
                { owner_id: otherUserId },
                null
            );

            expect(await requireAdminRole(mockClient, teamId, userId)).toBe(false);
            expect(await requireManagerRole(mockClient, teamId, userId)).toBe(false);
            expect(await requireCoachRole(mockClient, teamId, userId)).toBe(false);
        });
    });
    
    describe('データ取得エラー時の挙動', () => {
        it('チーム情報が取得できない場合（null）でもエラーにならず false を返す', async () => {
             // チーム情報自体が null (DBエラーや削除済みなど)
             const mockClient = createMockSupabase(null, null);
             
             // team?.owner_id のオプショナルチェーンのテスト
             expect(await requireAdminRole(mockClient, teamId, userId)).toBe(false);
        });
    });
});