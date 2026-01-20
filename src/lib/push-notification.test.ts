import { describe, it, expect, vi, beforeEach } from 'vitest';
import { sendNotificationToTeam } from './push-notification';
import webpush from 'web-push';

vi.mock('web-push', () => ({
    default: {
        setVapidDetails: vi.fn(),
        sendNotification: vi.fn(),
    }
}));

const mockSupabase = { from: vi.fn() };
vi.mock('@supabase/supabase-js', () => ({ createClient: () => mockSupabase }));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const createBuilder = (data: any) => ({
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    then: (resolve: any) => resolve({ data }),
});

describe('push-notification', () => {
    const originalEnv = process.env;

    beforeEach(() => {
        vi.clearAllMocks();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (webpush.setVapidDetails as any).mockImplementation(() => {});
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (webpush.sendNotification as any).mockResolvedValue({});
        process.env = { ...originalEnv, NEXT_PUBLIC_VAPID_PUBLIC_KEY: 'pub', VAPID_PRIVATE_KEY: 'priv' };
    });

    it('通常送信ケース', async () => {
        mockSupabase.from.mockImplementation((table) => {
            if (table === 'team_admins') return createBuilder([{ user_id: 'admin1' }]);
            if (table === 'members') return createBuilder([]);
            if (table === 'push_subscriptions') return createBuilder([{ 
                id: 'sub1', endpoint: 'url', p256dh: 'k', auth_key: 'a', user_id: 'admin1' 
            }]);
            return createBuilder([]);
        });
        await sendNotificationToTeam('team1', { title: 'T', body: 'B', url: '/' });
        expect(webpush.sendNotification).toHaveBeenCalled();
    });

    it('ターゲット指定フィルタリング', async () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2024-04-01'));
        
        const members = [
            // 学年一致 (2024年度卒 = 小6, offset=0)
            { id: 'm1', graduation_year: 2024, group_members: [], family_users: [{ user_id: 'u1' }] },
            // グループ一致
            { id: 'm2', graduation_year: 2030, group_members: [{ group_id: 'g1' }], family_users: [{ user_id: 'u2' }] },
            // どちらも不一致
            { id: 'm3', graduation_year: 2030, group_members: [], family_users: [{ user_id: 'u3' }] }
        ];

        mockSupabase.from.mockImplementation((table) => {
            if (table === 'team_admins') return createBuilder([]);
            if (table === 'members') return createBuilder(members);
            if (table === 'push_subscriptions') return createBuilder([
                { id: 's1', endpoint: 'e1', p256dh: 'k1', auth_key: 'a1', user_id: 'u1' },
                { id: 's2', endpoint: 'e2', p256dh: 'k2', auth_key: 'a2', user_id: 'u2' }
            ]);
            return createBuilder([]);
        });

        await sendNotificationToTeam('team1', { 
            title: 'T', body: 'B', url: 'U',
            targetGradYears: [0], 
            targetGroupIds: ['g1'] 
        });

        expect(webpush.sendNotification).toHaveBeenCalledTimes(2);
        vi.useRealTimers();
    });

    it('データ不整合: family_users が配列でない/nullを含む', async () => {
        const members = [
            { id: 'm1', family_users: { user_id: 'u1' } }, 
            { id: 'm2', family_users: [null, { user_id: 'u2' }] }
        ];
        mockSupabase.from.mockImplementation((table) => {
            if (table === 'team_admins') return createBuilder([]);
            if (table === 'members') return createBuilder(members);
            if (table === 'push_subscriptions') return createBuilder([
                { id: 's1', endpoint: 'e1', p256dh: 'k', auth_key: 'a', user_id: 'u1' },
                { id: 's2', endpoint: 'e2', p256dh: 'k', auth_key: 'a', user_id: 'u2' }
            ]);
            return createBuilder([]);
        });
        await sendNotificationToTeam('team1', { title: 'T', body: '', url: '' });
        expect(webpush.sendNotification).toHaveBeenCalledTimes(2);
    });

    it('データ不整合: group_members がnull/空', async () => {
        const members = [
            { id: 'm1', group_members: [{ group_id: 'g1' }], family_users: [{ user_id: 'u1' }] },
            { id: 'm2', group_members: null, family_users: [{ user_id: 'u2' }] },
            { id: 'm3', group_members: [], family_users: [{ user_id: 'u3' }] }
        ];
        mockSupabase.from.mockImplementation((table) => {
            if (table === 'team_admins') return createBuilder([]);
            if (table === 'members') return createBuilder(members);
            if (table === 'push_subscriptions') return createBuilder([
                { id: 's1', endpoint: 'e', p256dh: 'k', auth_key: 'a', user_id: 'u1' }
            ]);
            return createBuilder([]);
        });
        await sendNotificationToTeam('team1', { title: 'T', body: '', url: '', targetGroupIds: ['g1'] });
        expect(webpush.sendNotification).toHaveBeenCalledTimes(1);
        expect(webpush.sendNotification).toHaveBeenCalledTimes(1);
    });

    // ★追加: 対象ユーザーが0人 (userIds.size === 0)
    it('対象ユーザーが0人', async () => {
        mockSupabase.from.mockImplementation((table) => {
            if (table === 'team_admins') return createBuilder([]);
            if (table === 'members') return createBuilder([]); // メンバーなし
            return createBuilder([]);
        });
        await sendNotificationToTeam('team1', { title: 'T', body: 'B', url: 'U' });
        // webpush呼ばれない
        expect(webpush.sendNotification).not.toHaveBeenCalled();
    });

    // ★追加: 対象ユーザーはいるが、購読情報(push_subscriptions)がない/null
    it('購読情報がない場合', async () => {
        mockSupabase.from.mockImplementation((table) => {
            if (table === 'team_admins') return createBuilder([{ user_id: 'admin1' }]);
            // push_subscriptions -> data: null
            if (table === 'push_subscriptions') return createBuilder(null);
            return createBuilder([]);
        });
        await sendNotificationToTeam('team1', { title: 'T', body: 'B', url: 'U' });
        expect(webpush.sendNotification).not.toHaveBeenCalled();
    });

    it('VAPIDキー欠落', async () => {
        process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = '';
        const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
        await sendNotificationToTeam('team1', { title: 'T', body: 'B', url: '/' });
        expect(webpush.sendNotification).not.toHaveBeenCalled();
        consoleSpy.mockRestore();
    });

    it('VAPID設定エラー', async () => {
         const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
         // eslint-disable-next-line @typescript-eslint/no-explicit-any
         (webpush.setVapidDetails as any).mockImplementation(() => { throw new Error('VAPID Error'); });
         await sendNotificationToTeam('team1', { title: 'T', body: 'B', url: '/' });
         expect(webpush.sendNotification).not.toHaveBeenCalled();
         consoleSpy.mockRestore();
    });

    // エラーハンドリング: 410 (Gone) -> 削除
    it('エラー 410 (Gone) で削除', async () => {
        const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        const deleteMock = vi.fn().mockReturnThis();
        mockSupabase.from.mockImplementation((table) => {
            if (table === 'team_admins') return createBuilder([{ user_id: 'admin1' }]);
            if (table === 'members') return createBuilder([]);
            if (table === 'push_subscriptions') return {
                select: vi.fn().mockReturnThis(),
                in: vi.fn().mockReturnThis(),
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                then: (resolve: any) => resolve({ data: [{ id: 'sub1', user_id: 'admin1' }] }),
                delete: deleteMock,
                eq: vi.fn().mockReturnThis(),
            };
            return createBuilder([]);
        });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const error: any = new Error('Gone');
        error.statusCode = 410;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (webpush.sendNotification as any).mockRejectedValue(error);

        await sendNotificationToTeam('team1', { title: 'T', body: 'B', url: '/' });
        expect(deleteMock).toHaveBeenCalled();
        consoleSpy.mockRestore();
    });

    // エラーハンドリング: 404 (Not Found) -> 削除
    it('エラー 404 (Not Found) で削除', async () => {
        const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        const deleteMock = vi.fn().mockReturnThis();
        mockSupabase.from.mockImplementation((table) => {
            if (table === 'team_admins') return createBuilder([{ user_id: 'admin1' }]);
            if (table === 'members') return createBuilder([]);
            if (table === 'push_subscriptions') return {
                select: vi.fn().mockReturnThis(),
                in: vi.fn().mockReturnThis(),
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                then: (resolve: any) => resolve({ data: [{ id: 'sub1', user_id: 'admin1' }] }),
                delete: deleteMock,
                eq: vi.fn().mockReturnThis(),
            };
            return createBuilder([]);
        });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const error: any = new Error('Not Found');
        error.statusCode = 404;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (webpush.sendNotification as any).mockRejectedValue(error);

        await sendNotificationToTeam('team1', { title: 'T', body: 'B', url: '/' });
        expect(deleteMock).toHaveBeenCalled();
        consoleSpy.mockRestore();
    });

    // エラーハンドリング: 500 (Server Error) -> 削除しない
    it('エラー 500 で削除しない', async () => {
        const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        const deleteMock = vi.fn().mockReturnThis();
        mockSupabase.from.mockImplementation((table) => {
            if (table === 'team_admins') return createBuilder([{ user_id: 'admin1' }]);
            if (table === 'members') return createBuilder([]);
            if (table === 'push_subscriptions') return {
                select: vi.fn().mockReturnThis(),
                in: vi.fn().mockReturnThis(),
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                then: (resolve: any) => resolve({ data: [{ id: 'sub1', user_id: 'admin1' }] }),
                delete: deleteMock,
                eq: vi.fn().mockReturnThis(),
            };
            return createBuilder([]);
        });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const error: any = new Error('Server Error');
        error.statusCode = 500;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (webpush.sendNotification as any).mockRejectedValue(error);

        await sendNotificationToTeam('team1', { title: 'T', body: 'B', url: '/' });
        expect(deleteMock).not.toHaveBeenCalled();
        consoleSpy.mockRestore();
    });

    // エラーハンドリング: statusCodeなし -> 削除しない
    it('statusCodeなしのエラーで削除しない', async () => {
        const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        const deleteMock = vi.fn().mockReturnThis();
        mockSupabase.from.mockImplementation((table) => {
            if (table === 'team_admins') return createBuilder([{ user_id: 'admin1' }]);
            if (table === 'members') return createBuilder([]);
            if (table === 'push_subscriptions') return {
                select: vi.fn().mockReturnThis(),
                in: vi.fn().mockReturnThis(),
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                then: (resolve: any) => resolve({ data: [{ id: 'sub1', user_id: 'admin1' }] }),
                delete: deleteMock,
                eq: vi.fn().mockReturnThis(),
            };
            return createBuilder([]);
        });
        const error = new Error('Network Error');
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (webpush.sendNotification as any).mockRejectedValue(error);

        await sendNotificationToTeam('team1', { title: 'T', body: 'B', url: '/' });
        expect(deleteMock).not.toHaveBeenCalled();
        consoleSpy.mockRestore();
    });
});