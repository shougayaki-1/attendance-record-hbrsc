import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as mailUtils from './mail-utils';
import { createClient } from '@supabase/supabase-js';

vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(),
}));

describe('メール通知ユーティリティ (mail-utils)', () => {
  const mockFrom = vi.fn();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const createBuilder = (result: any) => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      in: vi.fn().mockReturnThis(),
      not: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue(result),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      then: (onfulfilled: any, onrejected: any) => Promise.resolve(result).then(onfulfilled, onrejected)
  });

  beforeEach(() => {
    mockFrom.mockClear();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (createClient as any).mockReturnValue({ from: mockFrom });
  });

  describe('isGasEmailEnabled', () => {
    it('有効', async () => {
      mockFrom.mockImplementation((table) => table === 'teams' ? createBuilder({ data: { is_gas_enabled: true } }) : createBuilder({ data: null }));
      expect(await mailUtils.isGasEmailEnabled('t1')).toBe(true);
    });

    it('無効', async () => {
      mockFrom.mockImplementation((table) => table === 'teams' ? createBuilder({ data: { is_gas_enabled: false } }) : createBuilder({ data: null }));
      expect(await mailUtils.isGasEmailEnabled('t1')).toBe(false);
    });

    it('エラー', async () => {
      const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
      mockFrom.mockImplementation((table) => table === 'teams' ? createBuilder({ data: null, error: 'err' }) : createBuilder({ data: null }));
      expect(await mailUtils.isGasEmailEnabled('t1')).toBe(false);
      spy.mockRestore();
    });
  });

  describe('getTargetEmails', () => {
    const teamId = 't1';

    // 1. 管理者・オーナー
    it('管理者・オーナー収集', async () => {
      mockFrom.mockImplementation((table) => {
        if (table === 'team_admins') return createBuilder({ data: [{ user_id: 'u1' }] });
        if (table === 'teams') return createBuilder({ data: { owner_id: 'u2' } });
        if (table === 'profiles') return createBuilder({ data: [{ email: 'a@a.com' }, { email: 'b@b.com' }] });
        return createBuilder({ data: [] });
      });
      const emails = await mailUtils.getTargetEmails(teamId, {});
      expect(emails).toHaveLength(2);
    });

    it('管理者なし', async () => {
        mockFrom.mockImplementation((table) => {
            if (table === 'team_admins') return createBuilder({ data: [] });
            if (table === 'teams') return createBuilder({ data: { owner_id: null } });
            return createBuilder({ data: [] });
        });
        expect(await mailUtils.getTargetEmails(teamId, {})).toEqual([]);
    });

    it('管理者プロファイルnull', async () => {
      mockFrom.mockImplementation((table) => {
        if (table === 'team_admins') return createBuilder({ data: [{ user_id: 'u1' }] });
        if (table === 'teams') return createBuilder({ data: { owner_id: 'u1' } });
        if (table === 'profiles') return createBuilder({ data: null });
        return createBuilder({ data: [] });
      });
      expect(await mailUtils.getTargetEmails(teamId, {})).toEqual([]);
    });

    // ★追加: 管理者プロファイルはあるが、emailがnullの場合
    it('管理者プロファイルはあるがemailがnull', async () => {
        mockFrom.mockImplementation((table) => {
          if (table === 'team_admins') return createBuilder({ data: [{ user_id: 'u1' }] });
          if (table === 'teams') return createBuilder({ data: { owner_id: 'u1' } });
          // email: null
          if (table === 'profiles') return createBuilder({ data: [{ email: null }] });
          return createBuilder({ data: [] });
        });
        expect(await mailUtils.getTargetEmails(teamId, {})).toEqual([]);
    });

    // 2. メンバー
    it('全メンバー対象', async () => {
        mockFrom.mockImplementation((table) => {
            if (table === 'members') return createBuilder({ data: [{ id: 'm1', email: 'm1@a.com' }] });
            if (table === 'teams') return createBuilder({ data: { owner_id: null } });
            return createBuilder({ data: [] });
        });
        expect(await mailUtils.getTargetEmails(teamId, {})).toContain('m1@a.com');
    });

    it('学年フィルタ', async () => {
        const members = [
            { id: 'm1', email: 'm1@a.com', graduation_year: 2030 },
            { id: 'm2', email: 'm2@a.com', graduation_year: 2031 }
        ];
        mockFrom.mockImplementation((table) => {
            if (table === 'members') return createBuilder({ data: members });
            if (table === 'teams') return createBuilder({ data: { owner_id: null } });
            return createBuilder({ data: [] });
        });
        const emails = await mailUtils.getTargetEmails(teamId, { targetGradYears: [2030] });
        expect(emails).toEqual(['m1@a.com']);
    });

    it('グループフィルタ', async () => {
        const members = [
            { id: 'm1', email: 'm1@a.com', group_members: [{ group_id: 'g1' }] },
            { id: 'm2', email: 'm2@a.com', group_members: [{ group_id: 'g2' }] },
            { id: 'm3', email: 'm3@a.com', group_members: [] },
            { id: 'm4', email: 'm4@a.com', group_members: null }
        ];
        mockFrom.mockImplementation((table) => {
            if (table === 'members') return createBuilder({ data: members });
            if (table === 'teams') return createBuilder({ data: { owner_id: null } });
            return createBuilder({ data: [] });
        });
        const emails = await mailUtils.getTargetEmails(teamId, { targetGroupIds: ['g1'] });
        expect(emails).toEqual(['m1@a.com']);
    });

    it('メンバー取得失敗(null)', async () => {
        mockFrom.mockImplementation((table) => {
            if (table === 'members') return createBuilder({ data: null });
            return createBuilder({ data: [] });
        });
        expect(await mailUtils.getTargetEmails(teamId, {})).toEqual([]);
    });

    // 3. 保護者 (family_users)
    it('保護者メール収集', async () => {
        mockFrom.mockImplementation((table) => {
            if (table === 'members') return createBuilder({ data: [{ id: 'm1', family_id: 'f1' }] });
            if (table === 'family_users') return createBuilder({ data: [{ user_id: 'p1' }] });
            if (table === 'profiles') return createBuilder({ data: [{ email: 'p@a.com' }] });
            return createBuilder({ data: [] });
        });
        expect(await mailUtils.getTargetEmails(teamId, {})).toEqual(['p@a.com']);
    });

    it('保護者プロファイルにnullメール', async () => {
        mockFrom.mockImplementation((table) => {
            if (table === 'members') return createBuilder({ data: [{ id: 'm1', family_id: 'f1' }] });
            if (table === 'family_users') return createBuilder({ data: [{ user_id: 'p1' }, { user_id: 'p2' }] });
            if (table === 'profiles') return createBuilder({ data: [{ email: 'p@a.com' }, { email: null }] });
            return createBuilder({ data: [] });
        });
        expect(await mailUtils.getTargetEmails(teamId, {})).toEqual(['p@a.com']);
        expect(await mailUtils.getTargetEmails(teamId, {})).toEqual(['p@a.com']);
    });

    // ★追加: 保護者はいるが、プロファイル取得がnullの場合
    it('保護者がいるがプロファイル取得結果がnull', async () => {
        mockFrom.mockImplementation((table) => {
            if (table === 'members') return createBuilder({ data: [{ id: 'm1', family_id: 'f1' }] });
            if (table === 'family_users') return createBuilder({ data: [{ user_id: 'p1' }] });
            // profiles returns null
            if (table === 'profiles') return createBuilder({ data: null });
            return createBuilder({ data: [] });
        });
        expect(await mailUtils.getTargetEmails(teamId, {})).toEqual([]);
    });

    it('family_usersなし', async () => {
        mockFrom.mockImplementation((table) => {
            if (table === 'members') return createBuilder({ data: [{ id: 'm1', family_id: 'f1' }] });
            if (table === 'family_users') return createBuilder({ data: [] });
            return createBuilder({ data: [] });
        });
        expect(await mailUtils.getTargetEmails(teamId, {})).toEqual([]);
    });

    it('family_users null', async () => {
        mockFrom.mockImplementation((table) => {
            if (table === 'members') return createBuilder({ data: [{ id: 'm1', family_id: 'f1' }] });
            if (table === 'family_users') return createBuilder({ data: null });
            return createBuilder({ data: [] });
        });
        expect(await mailUtils.getTargetEmails(teamId, {})).toEqual([]);
    });

    // 4. 追加メール (additional_emails)
    it('追加メール収集', async () => {
        mockFrom.mockImplementation((table) => {
            if (table === 'members') return createBuilder({ data: [{ id: 'm1', family_id: 'f1' }] });
            if (table === 'families') return createBuilder({ data: [{ additional_emails: ['add@a.com'] }] });
            return createBuilder({ data: [] });
        });
        expect(await mailUtils.getTargetEmails(teamId, {})).toContain('add@a.com');
    });

    it('追加メール不正値', async () => {
        mockFrom.mockImplementation((table) => {
            if (table === 'members') return createBuilder({ data: [{ id: 'm1', family_id: 'f1' }] });
            if (table === 'families') return createBuilder({ data: [
                { additional_emails: 'not-array' },
                { additional_emails: null },
                { additional_emails: [''] }
            ] });
            return createBuilder({ data: [] });
        });
        expect(await mailUtils.getTargetEmails(teamId, {})).toEqual([]);
    });

    it('families取得失敗', async () => {
        mockFrom.mockImplementation((table) => {
            if (table === 'members') return createBuilder({ data: [{ id: 'm1', family_id: 'f1' }] });
            if (table === 'families') return createBuilder({ data: null });
            return createBuilder({ data: [] });
        });
        expect(await mailUtils.getTargetEmails(teamId, {})).toEqual([]);
    });
  });
});