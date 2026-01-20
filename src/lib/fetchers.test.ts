import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getUserContext, getLayoutData } from './fetchers';

const mockSupabase = {
    auth: { getUser: vi.fn() },
    from: vi.fn(),
};

vi.mock('@/utils/supabase/server', () => ({
    createClient: vi.fn(() => Promise.resolve(mockSupabase)),
}));

vi.mock('@supabase/supabase-js', () => ({
    createClient: vi.fn(() => mockSupabase),
}));

vi.mock('react', async (importOriginal) => {
    const actual = await importOriginal<typeof import('react')>();
    return {
        ...actual,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        cache: (fn: any) => fn,
    };
});

vi.mock('next/cache', () => ({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    unstable_cache: (fn: any) => fn,
}));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const createBuilder = (data: any) => ({
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data }),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    then: (resolve: any) => resolve({ data }),
});

describe('fetchers', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('getUserContext', () => {
        it('未ログインならnullを返す', async () => {
            mockSupabase.auth.getUser.mockResolvedValue({ data: { user: null } });
            const result = await getUserContext();
            expect(result).toBeNull();
        });

        it('ログイン済みならコンテキストを返す', async () => {
            const mockUser = { id: 'u1' };
            mockSupabase.auth.getUser.mockResolvedValue({ data: { user: mockUser } });
            mockSupabase.from.mockImplementation((table) => {
                if (table === 'team_admins') return createBuilder([{ team_id: 't1', role: 'admin' }]);
                if (table === 'family_users') return createBuilder({ family_id: 'f1' });
                if (table === 'teams') return createBuilder([]);
                if (table === 'profiles') return createBuilder({ name: 'User' });
                if (table === 'members') return createBuilder([{ id: 'm1', team_id: 't1', status: 'active' }]);
                return createBuilder([]);
            });
            const result = await getUserContext();
            expect(result?.roleMap.get('t1')).toBe('admin');
        });

        // ★追加: DBクエリがnullを返す場合 (フェイルセーフ)
        it('DBクエリがnullを返してもクラッシュしない', async () => {
            const mockUser = { id: 'u1' };
            mockSupabase.auth.getUser.mockResolvedValue({ data: { user: mockUser } });
            mockSupabase.from.mockImplementation((table) => {
                if (table === 'team_admins') return createBuilder(null); // null
                if (table === 'family_users') return createBuilder(null); // null
                if (table === 'teams') return createBuilder(null); // null
                if (table === 'profiles') return createBuilder({ name: 'User' });
                if (table === 'members') return createBuilder(null); // null
                return createBuilder([]);
            });
            const result = await getUserContext();
            expect(result?.roleMap.size).toBe(0);
            expect(result?.familyMembers).toEqual([]);
        });

        it('家族に所属していない場合', async () => {
            const mockUser = { id: 'u2' };
            mockSupabase.auth.getUser.mockResolvedValue({ data: { user: mockUser } });
            mockSupabase.from.mockImplementation((table) => {
                if (table === 'family_users') return createBuilder(null);
                return createBuilder([]);
            });
            const result = await getUserContext();
            expect(result?.familyMembers).toEqual([]);
        });

        // ★追加: 家族情報は取得できたが、メンバー取得がnullだった場合
        it('家族情報ありだがメンバー取得がnullの場合', async () => {
            const mockUser = { id: 'u3' };
            mockSupabase.auth.getUser.mockResolvedValue({ data: { user: mockUser } });
            mockSupabase.from.mockImplementation((table) => {
                if (table === 'family_users') return createBuilder({ family_id: 'f1' });
                if (table === 'members') return createBuilder(null); // data: null
                return createBuilder([]);
            });
            const result = await getUserContext();
            expect(result?.familyMembers).toEqual([]);
        });

        it('権限重複時の優先度確認', async () => {
            const mockUser = { id: 'u3' };
            mockSupabase.auth.getUser.mockResolvedValue({ data: { user: mockUser } });
            mockSupabase.from.mockImplementation((table) => {
                if (table === 'team_admins') return createBuilder([{ team_id: 't1', role: 'admin' }]);
                if (table === 'teams') return createBuilder([{ id: 't2' }]); // Owner
                if (table === 'members') return createBuilder([
                    { id: 'm1', team_id: 't1', status: 'active' }, 
                    { id: 'm3', team_id: 't3', status: 'active' }
                ]);
                if (table === 'family_users') return createBuilder({ family_id: 'f1' });
                return createBuilder([]);
            });
            const result = await getUserContext();
            expect(result?.roleMap.get('t1')).toBe('admin');
            expect(result?.roleMap.get('t2')).toBe('owner');
            expect(result?.roleMap.get('t3')).toBe('general');
        });
    });

    describe('getLayoutData', () => {
        it('未ログインならnull', async () => {
            mockSupabase.auth.getUser.mockResolvedValue({ data: { user: null } });
            const result = await getLayoutData();
            expect(result).toBeNull();
        });

        it('チームがある場合', async () => {
            const mockUser = { id: 'u1' };
            mockSupabase.auth.getUser.mockResolvedValue({ data: { user: mockUser } });
            mockSupabase.from.mockImplementation((table) => {
                if (table === 'team_admins') return createBuilder([{ team_id: 't1', role: 'owner' }]);
                if (table === 'teams') return createBuilder([{ id: 't1', name: 'Team1' }]);
                return createBuilder([]);
            });
            const result = await getLayoutData();
            expect(result?.globalData.teams).toHaveLength(1);
        });

        it('チームがない場合', async () => {
            const mockUser = { id: 'u-no-team' };
            mockSupabase.auth.getUser.mockResolvedValue({ data: { user: mockUser } });
            mockSupabase.from.mockImplementation((table) => {
                // 所属なし
                return createBuilder([]);
            });
            const result = await getLayoutData();
            expect(result?.globalData.teams).toEqual([]);
        });

        it('未読カウント', async () => {
            const mockUser = { id: 'u1' };
            mockSupabase.auth.getUser.mockResolvedValue({ data: { user: mockUser } });
            const announcements = [{ id: 'a1' }, { id: 'a2' }];
            const reads = [{ announcement_id: 'a1' }];
            mockSupabase.from.mockImplementation((table) => {
                if (table === 'team_admins') return createBuilder([{ team_id: 't1', role: 'owner' }]);
                if (table === 'announcements') return createBuilder(announcements);
                if (table === 'announcement_reads') return createBuilder(reads);
                if (table === 'teams') return createBuilder([{ id: 't1' }]);
                return createBuilder([]);
            });
            const result = await getLayoutData();
            expect(result?.unreadCount).toBe(1);
        });

        // ★追加: DBクエリがnullを返す場合 (フェイルセーフ)
        it('DBクエリがnullを返してもクラッシュしない', async () => {
            const mockUser = { id: 'u1' };
            mockSupabase.auth.getUser.mockResolvedValue({ data: { user: mockUser } });
            mockSupabase.from.mockImplementation((table) => {
                if (table === 'team_admins') return createBuilder([{ team_id: 't1' }]);
                // クエリ結果が null
                if (table === 'teams') return createBuilder(null);
                if (table === 'announcements') return createBuilder(null);
                if (table === 'profiles') return createBuilder(null);
                return createBuilder([]);
            });
            const result = await getLayoutData();
            expect(result?.globalData.teams).toEqual([]);
            expect(result?.globalData.announcementTemplates).toEqual([]);
            expect(result?.unreadCount).toBe(0);
        });
    });
});