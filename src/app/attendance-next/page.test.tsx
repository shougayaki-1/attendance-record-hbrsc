import { describe, expect, it, vi, beforeEach } from 'vitest';
import { createClient } from '@/utils/supabase/server';
import { loadWorkspace, type Workspace } from './actions';
import AttendanceNextPage from './page';

vi.mock('@/utils/supabase/server', () => ({createClient: vi.fn()}));
vi.mock('./actions', () => ({loadWorkspace: vi.fn()}));
vi.mock('./workspace', () => ({AttendanceWorkspace: () => null}));

const unavailable = {state: 'unavailable' as const, message: '未取得'};
const initial: Workspace = {teams: [], teamId: null, roster: unavailable,
  schedule: unavailable, answers: [], error: '未取得'};

describe('attendance workspace route', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(createClient).mockResolvedValue({auth: {getUser: async () => ({
      data: {user: {id: 'synthetic-account'}}, error: null,
    })}} as unknown as Awaited<ReturnType<typeof createClient>>);
    vi.mocked(loadWorkspace).mockResolvedValue(initial);
  });

  it('passes the requested team through an unavailable initial workspace', async () => {
    const requestedTeamId = 'synthetic-team-B';
    const result = await AttendanceNextPage({searchParams: Promise.resolve({teamId: requestedTeamId})});
    expect(loadWorkspace).toHaveBeenCalledExactlyOnceWith(requestedTeamId);
    expect(result.key).toBe(requestedTeamId);
    expect(result.props.requestedTeamId).toBe(requestedTeamId);
    expect(result.props.initial).toBe(initial);
  });

  it('keeps the normal default route without selecting an artificial ID', async () => {
    const result = await AttendanceNextPage({searchParams: Promise.resolve({})});
    expect(loadWorkspace).toHaveBeenCalledExactlyOnceWith(undefined);
    expect(result.key).toBe('default');
    expect(result.props.requestedTeamId).toBeUndefined();
  });
});
