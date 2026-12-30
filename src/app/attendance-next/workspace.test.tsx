// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmProvider } from '@/components/confirm-dialog';
import type { AnswerRead, ScheduleRead } from '@/lib/attendance-next/data-port';
import { loadWorkspace, publishEvent, readSchedule, addNamedParticipant, confirmAddedParticipant, saveAnswer, type Workspace } from './actions';
import { AttendanceWorkspace } from './workspace';

vi.mock('./actions', () => ({
  loadWorkspace: vi.fn(), addNamedParticipant: vi.fn(), confirmAddedParticipant: vi.fn(), publishEvent: vi.fn(),
  readAnswer: vi.fn(), saveAnswer: vi.fn(), readSchedule: vi.fn(),
}));

vi.mock('next/navigation',()=>({useRouter:()=>({push:vi.fn(),replace:vi.fn(),refresh:vi.fn()})}));

const team = {id: 'B', name: '架空サークル', participantId: 'P2'};
const names = Array.from({length: 10}, (_, i) => '架空参加者' + (i + 1));
const missing = {state: 'unavailable' as const, message: '未取得'};
const empty: Workspace = {teams: [], teamId: null, roster: missing, schedule: missing, answers: []};
const ready = <T,>(value: T) => ({state: 'ready' as const, value});
const roster = ready({
  teamId: team.id, onDate: '2098-12-30', nextCursor: null,
  rows: names.map((name, i) => ({name, participantId: 'P' + (i + 1), groupIds: []})),
});
const occurrence = {
  occurrenceId: 'O1', title: '架空練習', startsAt: '2099-01-07T09:00:00+09:00', endsAt: '2099-01-07T11:00:00+09:00',
};
const schedule = (answered: number, plannedPresent: number) => ready<ScheduleRead>({
  teamId: team.id, nextCursor: null, rows: [
    {...occurrence, responseCounts: {target: 10, answered, plannedPresent, unanswered: 10 - answered}},
  ],
});
const initial: AnswerRead = {
  occurrenceId: occurrence.occurrenceId, participantId: team.participantId,
  generation: 1, revision: 0, value: null, awaitingNewAnswer: false,
};
const present: AnswerRead = {...initial, revision: 1, value: {status: 'present'}};
const registered: Workspace = {
  teams: [team], teamId: team.id, roster, schedule: ready({teamId: team.id, rows: [], nextCursor: null}), answers: [],
};
const published: Workspace = {...registered, schedule: schedule(0, 0), answers: [initial]};

describe('new team workspace with synthetic action results', () => {
  let root: Root, container: HTMLDivElement;
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.resetAllMocks();
    sessionStorage.clear();
    container = document.body.appendChild(document.createElement('div'));
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });
  const render = (value: Workspace, requestedTeamId?: string) => act(() => root.render(
    <ConfirmProvider><AttendanceWorkspace initial={value} accountScope="synthetic-account" requestedTeamId={requestedTeamId}/></ConfirmProvider>,
  ));
  const button = (label: string) => [...container.querySelectorAll('button')].find(item => item.textContent === label)!;
  const click = (label: string) => act(async () => button(label).click());
  function input(selector: string, value: string) {
    const element = container.querySelector(selector)!;
    act(() => {
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), 'value')!.set!.call(element, value);
      element.dispatchEvent(new Event(element instanceof HTMLSelectElement ? 'change' : 'input', {bubbles: true}));
    });
  }
  it('preserves the previously self-linked ten-person workspace and single-event publication', async () => {
    vi.mocked(publishEvent).mockResolvedValue({id: occurrence.occurrenceId});
    vi.mocked(loadWorkspace).mockResolvedValueOnce(published);
    render(registered);
    expect(container.querySelectorAll('li')).toHaveLength(10);
    expect(container.querySelector('form select')).toBeNull();
    await click('予定を作成');
    expect(container.textContent).toContain('回答できるのはチーム作成者本人だけ');
    input('[name=title]', occurrence.title);
    input('[name=date]', '2099-01-07');
    input('[name=start]', '09:00');
    input('[name=end]', '08:00');
    await click('予定を公開');
    expect(publishEvent).not.toHaveBeenCalled();
    expect(container.textContent).toContain('終了は開始より後');
    input('[name=end]', '11:00');
    await click('予定を公開');
    expect(publishEvent).toHaveBeenCalledExactlyOnceWith(team.id, occurrence.title, occurrence.startsAt, occurrence.endsAt);
    expect(container.textContent).toContain('09:00〜11:00');
    expect(container.textContent).toContain('架空参加者2の出欠');
    expect(container.querySelectorAll('[aria-label="出欠回答"]')).toHaveLength(1);
  });

  it('offers one canonical team creation route from an empty workspace', () => {
    render(empty);
    const create = [...container.querySelectorAll('a')].find(a=>a.textContent==='チームを作成');
    expect(create?.getAttribute('href')).toBe('/teams/create');
    expect(container.querySelector('form')).toBeNull();
    expect(container.textContent).not.toContain('自分を連携してチームを作成');
  });

  it('operator starts with zero participants and confirms an uncertain name addition without resubmitting', async () => {
    const operator = {...team, participantId:null};
    const emptyRoster = {...registered,teams:[operator],roster:ready({...roster.value,rows:[]})};
    vi.mocked(addNamedParticipant).mockResolvedValue({state:'unknown',message:'結果を確認してください。'});
    vi.mocked(confirmAddedParticipant).mockResolvedValue({state:'confirmed',teamId:team.id,participantId:'P1'});
    vi.mocked(loadWorkspace).mockResolvedValueOnce({...emptyRoster,error:'名簿を再読できません。'})
      .mockResolvedValueOnce({...emptyRoster,roster:ready({...roster.value,rows:[roster.value.rows[0]!]})});
    render(emptyRoster);
    expect(container.textContent).toContain('まだメンバーがいません');
    expect(container.querySelectorAll('li')).toHaveLength(0);
    expect(container.querySelector('aside h2')?.textContent).toBe('名簿');
    expect(container.querySelector('aside')!.compareDocumentPosition(container.querySelector('[aria-label="予定と出欠"]')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    input('form input','架空参加者1');
    await click('メンバーを追加');
    expect(addNamedParticipant).toHaveBeenCalledTimes(1);
    expect((container.querySelector('form input') as HTMLInputElement).value).toBe('架空参加者1');
    expect(button('メンバーを追加')).toBeUndefined();
    await click('結果を確認');
    expect(addNamedParticipant).toHaveBeenCalledTimes(1);
    expect(confirmAddedParticipant).toHaveBeenCalledWith(team.id,vi.mocked(addNamedParticipant).mock.calls[0]?.[2],'架空参加者1');
    expect(loadWorkspace).toHaveBeenCalledWith(team.id);
    expect(container.querySelectorAll('li')).toHaveLength(0);
    expect(container.textContent).toContain('保存した結果を表示できません');
    expect((container.querySelector('form input') as HTMLInputElement).value).toBe('架空参加者1');
    await click('結果を確認');
    expect(addNamedParticipant).toHaveBeenCalledTimes(1);
    expect(confirmAddedParticipant).toHaveBeenCalledTimes(2);
    expect(loadWorkspace).toHaveBeenCalledTimes(2);
    expect(container.querySelectorAll('li')).toHaveLength(1);
    expect(container.querySelector('[aria-label="出欠回答"]')).toBeNull();
  });

  it('uses confirmed counts, preserves the answer if counts fail and restores both on reload', async () => {
    const absent: AnswerRead = {...present, revision: 2, value: {status: 'absent'}};
    vi.mocked(saveAnswer).mockResolvedValueOnce({state: 'confirmed', value: present})
      .mockResolvedValueOnce({state: 'confirmed', value: absent});
    vi.mocked(readSchedule).mockResolvedValueOnce(schedule(2, 2)).mockResolvedValueOnce(missing);
    vi.mocked(loadWorkspace).mockResolvedValue({...published, schedule: schedule(2, 1), answers: [absent]});
    render(published);
    await click('出席');
    expect(saveAnswer).toHaveBeenCalledWith({
      teamId: team.id, occurrenceId: occurrence.occurrenceId, participantId: team.participantId,
      generation: 1, expectedRevision: 0, value: {status: 'present'},
    });
    expect(container.textContent).toContain('回答 2/10人');
    expect(container.textContent).toContain('参加予定 2人');
    expect(container.textContent).toContain('保存済み：出席');
    await click('欠席');
    expect(saveAnswer).toHaveBeenCalledTimes(1);
    await click('回答を保存');
    expect(saveAnswer).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain('保存済み：欠席');
    expect(container.textContent).toContain('最新の集計を取得できません');
    expect(container.textContent).not.toContain('参加予定 2人');
    expect(loadWorkspace).not.toHaveBeenCalled();
    await click('再読み込み');
    expect(loadWorkspace).toHaveBeenCalledWith(team.id);
    expect(container.textContent).toContain('保存済み：欠席');
    expect(container.textContent).toContain('参加予定 1人');
  });

  it('shows an initial error instead of an empty team or schedule', () => {
    render({...empty, error: '情報を取得できません。'});
    expect(container.querySelector('[role=alert]')?.textContent).toContain('取得できません');
    expect(container.querySelector('form')).toBeNull();
    expect(container.textContent).not.toContain('予定はありません');
  });

  it('keeps the URL-requested team through initial and repeated read failures', async () => {
    const other = {id: 'A', name: '別の架空チーム', participantId: null};
    const wrong: Workspace = {
      ...registered, teams: [other, team], teamId: other.id,
      roster: ready({teamId: other.id, onDate: roster.value.onDate, nextCursor: null,
        rows: [{participantId: 'A1', name: '別チームの参加者', groupIds: []}]}),
      schedule: ready({teamId: other.id, rows: [], nextCursor: null}),
    };
    // The initial result cannot identify the requested team. A subsequent
    // response for the default team is not confirmation of the requested ID.
    vi.mocked(loadWorkspace).mockResolvedValueOnce(wrong)
      .mockRejectedValueOnce(new Error('synthetic read failure'))
      .mockResolvedValueOnce(registered);
    render({...empty, error: '情報を取得できません。'}, team.id);
    await click('再読み込み');
    expect(loadWorkspace).toHaveBeenNthCalledWith(1, team.id);
    expect(container.querySelector('[role=alert]')?.textContent).toContain('選択したチームの情報を取得できませんでした');
    expect(container.textContent).not.toContain('別チームの参加者');
    expect(container.textContent).not.toContain('別の架空チーム');
    expect(container.textContent).not.toContain('チームを作成して出欠管理を始めましょう');

    await click('再読み込み');
    expect(loadWorkspace).toHaveBeenNthCalledWith(2, team.id);
    expect(container.querySelector('[role=alert]')?.textContent).toContain('最新の情報を取得できません');
    expect(container.textContent).not.toContain('別チームの参加者');

    await click('再読み込み');
    expect(loadWorkspace).toHaveBeenNthCalledWith(3, team.id);
    expect(container.textContent).toContain(team.name);
    expect(container.querySelectorAll('li')).toHaveLength(10);
    expect(container.querySelector('[role=alert]')).toBeNull();
  });

  it('keeps default-team reload behavior when no team was requested', async () => {
    vi.mocked(loadWorkspace).mockResolvedValueOnce(registered);
    render({...empty, error: '情報を取得できません。'});
    await click('再読み込み');
    expect(loadWorkspace).toHaveBeenCalledExactlyOnceWith(undefined);
    expect(container.textContent).toContain(team.name);
    expect(container.querySelector('[role=alert]')).toBeNull();
  });

  it('ignores a delayed totals refresh when the selected team has changed', async () => {
    const second = {id: 'C', name: '別の架空チーム', participantId: 'C1'};
    const teams = [team, second];
    const switched: Workspace = {
      teams, teamId: second.id, answers: [],
      roster: ready({teamId: second.id, onDate: roster.value.onDate, nextCursor: null,
        rows: [{participantId: second.participantId, name: '別の参加者', groupIds: []}]}),
      schedule: ready({teamId: second.id, rows: [], nextCursor: null}),
    };
    let finish!: () => void;
    vi.mocked(saveAnswer).mockResolvedValue({state: 'confirmed', value: present});
    vi.mocked(readSchedule).mockImplementation(() => new Promise(resolve => {
      finish = () => resolve(schedule(1, 1));
    }));
    vi.mocked(loadWorkspace).mockResolvedValue(switched);
    render({...published, teams}, team.id);
    await click('出席');
    expect(container.textContent).toContain('集計を更新中');
    await act(async () => input('[aria-label="表示するチーム"]', second.id));
    expect(loadWorkspace).toHaveBeenCalledExactlyOnceWith(second.id);
    await act(async () => finish());
    expect(container.textContent).toContain('別の参加者');
    expect(container.textContent).toContain('今日以降の予定はありません');
    expect(container.textContent).not.toContain(occurrence.title);
    expect(container.querySelector('[role=alert]')).toBeNull();
    await click('再読み込み');
    expect(loadWorkspace).toHaveBeenNthCalledWith(2, second.id);
    expect(container.textContent).toContain('別の参加者');
  });
});
