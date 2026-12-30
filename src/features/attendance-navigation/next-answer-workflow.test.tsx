// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardEventsClient } from '@/app/_components/dashboard-events-client';
import type { AnswerRead } from '@/lib/attendance-next/data-port';
import type { HomeEventRow } from './home-display';
import type { NextAnswerBinding } from './next-answer-form';
import { NextAnswerControl } from './NextAnswerControl';

// Load the actual control synchronously. Neither a Next server nor a legacy action is used.
vi.mock('next/dynamic', async () => {
  const { AttendanceToggle } = await import('@/components/attendance-toggle');
  return { default: () => AttendanceToggle };
});
vi.mock('next/navigation', () => ({ useRouter: () => ({}) }));
vi.mock('@/actions/family-actions', () => ({ updateAttendance: vi.fn() }));

const key = { teamId: 'B', occurrenceId: 'O1', participantId: 'P1' };
const empty: AnswerRead = { occurrenceId: 'O1', participantId: 'P1', generation: 1, revision: 0, value: null, awaitingNewAnswer: false };
const present: AnswerRead = { ...empty, revision: 1, value: { status: 'present' } };
const changed: AnswerRead = { ...present, revision: 2, value: { status: 'absent', sharedNote: '新しい備考' } };
const ready = (value: AnswerRead) => ({ state: 'ready' as const, value });
const makeBinding = (value = empty) => ({
  key, initial: ready(value),
  save: vi.fn<NextAnswerBinding['save']>().mockResolvedValue({ state: 'confirmed', value: present }),
  read: vi.fn<NextAnswerBinding['read']>().mockResolvedValue(ready(present)),
});
const event: HomeEventRow = {
  id: 'O1', teamId: 'B', title: '練習', dateLabel: '1/7', startAt: '2027-01-07T00:00:00Z', teamName: '架空',
  location: null, creating: false, responseOpen: true,
  rows: [{ id: 'P1', name: '架空参加者', status: 'undecided', note: '' }],
  responseCount: { target: 1, answered: 0, unanswered: 1 },
};

describe('ordinary home and answer interactions', () => {
  let root: Root, container: HTMLDivElement;
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  });
  const button = (label: string) => [...container.querySelectorAll('button')].find(el => el.textContent === label)!;
  const click = async (label: string) => act(async () => button(label).click());
  function enterNote(text: string) {
    const input = container.querySelector('textarea')!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(input, text);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }

  it('keeps the last completed answer and revision when the card moves, including a stale refresh', async () => {
    const binding = makeBinding();
    const render = () => act(() => root.render(<DashboardEventsClient rows={[event]} nextAnswers={[binding]}/>));
    render();
    expect(container.textContent).toContain('範囲内 1件');
    await click('出席');
    expect(container.textContent).toContain('範囲内 0件');
    expect(container.textContent).toContain('保存済み：出席');
    render();
    expect(container.textContent).toContain('保存済み：出席');
    expect(container.querySelector('a[href="/events/O1"]')).toBeNull();
    await click('欠席');
    expect(binding.save).toHaveBeenCalledTimes(1);
    await click('回答を保存');
    expect(binding.save.mock.calls[1]?.[0]).toMatchObject({ expectedRevision: 1, value: { status: 'absent' } });
  });

  it('keeps the entered note beside a conflicting value and only submits again on explicit save', async () => {
    const binding = makeBinding(present);
    binding.save.mockResolvedValueOnce({ state: 'conflict', current: changed });
    act(() => root.render(<NextAnswerControl binding={binding}/>));
    await click('欠席');
    enterNote('編集中');
    await click('回答を保存');
    expect(container.textContent).toContain('新しい備考');
    expect(container.querySelector('textarea')?.value).toBe('編集中');
    expect(binding.save).toHaveBeenCalledTimes(1);
    await click('回答を保存');
    expect(binding.save.mock.calls[1]?.[0]).toMatchObject({ expectedRevision: 2, value: { sharedNote: '編集中' } });
  });

  it('keeps a rejected draft editable, but requires a read after an uncertain result', async () => {
    const binding = makeBinding(present);
    binding.save.mockResolvedValueOnce({ state: 'rejected', message: '予定時刻を確認してください。' })
      .mockResolvedValueOnce({ state: 'unknown' });
    act(() => root.render(<NextAnswerControl binding={binding}/>));
    await click('欠席');
    enterNote('入力中のメモ');
    await click('回答を保存');
    expect(container.textContent).toContain('予定時刻を確認してください。');
    await click('回答を保存');
    expect(button('回答を保存').disabled).toBe(true);
    await click('保存済みの状態を読み直す');
    expect(binding.read).toHaveBeenCalledTimes(1);
    expect(binding.save).toHaveBeenCalledTimes(2);
    expect(container.querySelector('textarea')?.value).toBe('入力中のメモ');
    await click('変更を取り消す');
    expect(container.textContent).toContain('保存済み：出席');
  });

  it('does not let a delayed save replace a newer supplied revision, or reuse a draft in another generation', async () => {
    let finish!: () => void;
    const binding = makeBinding();
    binding.save.mockImplementation(() => new Promise(resolve => {
      finish = () => resolve({ state: 'confirmed', value: present });
    }));
    const render = (value: AnswerRead) => act(() => root.render(<NextAnswerControl binding={{...binding, initial: ready(value)}}/>));
    render(empty);
    act(() => { button('出席').click(); button('出席').click(); });
    expect(binding.save).toHaveBeenCalledTimes(1);
    render(changed);
    await act(async () => finish());
    expect(container.textContent).toContain('保存済み：欠席');
    render({ ...empty, generation: 2 });
    expect(container.textContent).toContain('保存済み：未回答');
    expect(container.querySelector('textarea')).toBeNull();
  });

  it('does not report zero outstanding answers for a missing or ambiguous binding', () => {
    const binding = makeBinding();
    for (const nextAnswers of [[], [binding, binding]]) {
      act(() => root.render(<DashboardEventsClient rows={[event]} nextAnswers={nextAnswers}/>));
      expect(container.textContent).toContain('回答の取得を確認できません');
      expect(container.textContent).not.toContain('未回答はありません');
      expect(button('出席')).toBeUndefined();
    }
  });

  it('keeps a successful answer after recovering a missing initial read', async () => {
    const binding = makeBinding();
    binding.read.mockResolvedValueOnce(ready(empty));
    const missing = { ...binding, initial: {state: 'unavailable' as const, message: '未取得'} };
    act(() => root.render(<DashboardEventsClient rows={[event]} nextAnswers={[missing]}/>));
    await click('保存済みの状態を読み直す');
    await click('出席');
    expect(binding.save).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain('範囲内 0件');
    expect(container.textContent).toContain('保存済み：出席');
  });

  it('retains a sibling draft when the last response moves the event beyond five upcoming events', async () => {
    const earlier = Array.from({ length: 5 }, (_, i) => ({
      ...event, id: 'earlier' + i, startAt: '2027-01-06T10:00:00Z', rows: [],
      responseCount: {target:0, answered:0, unanswered:0},
    }));
    const two = { ...event, rows: [...event.rows, {id:'P2', name:'架空参加者2', status:'present', note:''}],
      responseCount: {target:2, answered:1, unanswered:1} };
    const sibling = { ...makeBinding({...present, participantId:'P2'}), key:{...key, participantId:'P2'} };
    act(() => root.render(<DashboardEventsClient rows={[...earlier, two]} nextAnswers={[makeBinding(), sibling]}/>));
    const absent = [...container.querySelectorAll('button')].filter(b => b.textContent === '欠席');
    act(() => absent[1]!.click());
    enterNote('兄弟の下書き');
    await click('出席');
    expect(container.textContent).toContain('範囲内 0件');
    expect(container.querySelector('textarea')?.value).toBe('兄弟の下書き');
    expect(sibling.save).not.toHaveBeenCalled();
  });

  it('shows the deadline exception only for a supplied first answer and closes it after confirmation', async () => {
    const first = { ...makeBinding(), responsePeriod: 'first-until-start' as const };
    const closed = { ...makeBinding({...empty, participantId:'P2'}), key:{...key, participantId:'P2'}, responsePeriod:'closed' as const };
    const two = { ...event, responseOpen:false, rows: [...event.rows, {id:'P2', name:'架空参加者2', status:'undecided', note:''}] };
    act(() => root.render(<DashboardEventsClient rows={[two]} nextAnswers={[first, closed]}/>));
    const enabled = () => [...container.querySelectorAll('button')].filter(b => b.textContent === '出席').map(b => !b.disabled);
    expect(enabled()).toEqual([true, false]);
    expect(container.textContent).toContain('範囲内 1件');
    await click('出席');
    expect(enabled()).toEqual([false, false]);
    expect(container.textContent).toContain('範囲内 0件');
  });
});
