'use client';

import { useReducer, useState, type ReactNode } from 'react';
import type { ResponseStatus } from '../../../lib/attendance-web/contracts';
import { demoAccounts, demoOccurrences, sampleMail } from './fixture';
import { accountName, demoReducer, displayedInvitationTargets, displayedPreviousRecipients, displayedResponseCounts, displayedSharePeople, displayedSharedList, displayedUnanswered, newDemoState, participantLabel, participantName, sampleManagedParticipants, targetStatusLabel, visibleDemoEvents, type DemoAction, type DemoState } from './model';
import styles from './family-preview.module.css';

const responseLabels: Record<ResponseStatus | 'unanswered', string> = { present: '出席', absent: '欠席', late: '遅刻', 'early-leave': '早退', unanswered: '未回答' };
const dateLabel = (value: string) => new Intl.DateTimeFormat('ja-JP', { timeZone: 'Asia/Tokyo', month: 'long', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(value));

type Panel = 'family' | 'events' | 'single' | 'delivery';
type Confirm = { title: string; description: string; action: DemoAction; submit: string };

function PanelHeading({ title, actions }: { title: string; actions?: ReactNode }) {
  return <div className={styles.heading}><h2>{title}</h2>{actions}</div>;
}
function ActionButton({ children, onClick, disabled = false }: { children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return <button type="button" className={styles.action} onClick={onClick} disabled={disabled}>{children}</button>;
}
function SecondaryButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return <button type="button" className={styles.secondary} onClick={onClick}>{children}</button>;
}

function AnswerRow({ state, dispatch, occurrenceId, participantId, single = false }: { state: DemoState; dispatch: (action: DemoAction) => void; occurrenceId: string; participantId: string; single?: boolean }) {
  const saved = state.responses.find(r => r.occurrenceId === occurrenceId && r.participantId === participantId);
  const [editing, setEditing] = useState(false);
  const [choice, setChoice] = useState<ResponseStatus>('present');
  const [note, setNote] = useState('');
  function save(status: ResponseStatus, text?: string) {
    dispatch({ type: 'save-sample-answer', occurrenceId, participantId, status, sharedNote: text });
    setEditing(false);
  }
  function edit(status: ResponseStatus) { setChoice(status); setNote(saved?.sharedNote ?? ''); setEditing(true); }
  return <div className={styles.answerRow}>
    <div className={styles.row}><strong>{single ? participantName(participantId) : participantLabel(participantId)}</strong>{saved ? <span role="status">{responseLabels[saved.status]}（保存済み・合成デモ）</span> : <span>未回答</span>}</div>
    {!saved && !editing && <div className={styles.actions}>
      <ActionButton onClick={() => save('present')}>出席</ActionButton><ActionButton onClick={() => save('absent')}>欠席</ActionButton>
      <SecondaryButton onClick={() => edit('late')}>遅刻・早退</SecondaryButton>
    </div>}
    {saved && !editing && <SecondaryButton onClick={() => edit(saved.status)}>変更する</SecondaryButton>}
    {editing && <form className={styles.form} onSubmit={e => { e.preventDefault(); save(choice, note); }}>
      <label>回答<select aria-label="回答" value={choice} onChange={e => setChoice(e.target.value as ResponseStatus)}>{(['present', 'absent', 'late', 'early-leave'] as const).map(value => <option key={value} value={value}>{responseLabels[value]}</option>)}</select></label>
      <label>共有備考（任意・合成例のみ）<input value={note} onChange={e => setNote(e.target.value)} maxLength={120} /></label>
      <div className={styles.actions}><button className={styles.action} type="submit">保存</button><SecondaryButton onClick={() => setEditing(false)}>キャンセル</SecondaryButton></div>
    </form>}
  </div>;
}

function SampleReply({ state, dispatch }: { state: DemoState; dispatch: (action: DemoAction) => void }) {
  const occurrence = demoOccurrences[0]!;
  return <section className={styles.panel} aria-labelledby="one-off-heading">
    <h2 id="one-off-heading">メールからの出欠回答</h2>
    <p className={styles.muted}>{dateLabel(occurrence.startsAt)} · 北クラブ</p><h3>{occurrence.title}</h3>
    <AnswerRow state={state} dispatch={dispatch} occurrenceId={occurrence.id} participantId="haru" single />
    <p className={styles.muted}>この回答画面は架空の1開催回・1選手のみ。アカウントや家族共有は作成しません。</p>
  </section>;
}

function FamilyPreviewScreen() {
  const [state, dispatch] = useReducer(demoReducer, undefined, newDemoState);
  const [account, setAccount] = useState('parent-a');
  const [page, setPage] = useState<Panel>('family');
  const [selectedParticipant, setSelectedParticipant] = useState<string | null>('haru');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteSelection, setInviteSelection] = useState<string[]>([]);
  const [recipient, setRecipient] = useState('parent-c');
  const [mailbox, setMailbox] = useState<typeof sampleMail[number]>(sampleMail[0]);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [selectedEvent, setSelectedEvent] = useState('practice');
  const [expandedList, setExpandedList] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const participants = sampleManagedParticipants(state, account);
  const detail = participants.find(p => p.id === selectedParticipant) ?? participants[0];
  const pendingReceipts = state.invitations.filter(i => i.to === account && i.targets.some(t => t.status === 'awaiting-recipient'));
  const incomingEnds = state.endRequests.filter(r => r.to === account && r.status === 'pending');
  const pendingTeamSteps = state.invitations.flatMap(i => i.targets.filter(t => t.status === 'awaiting-team').map(t => ({ i, t })));
  const events = visibleDemoEvents(state, account);
  const deliveryCounts = displayedResponseCounts(state, selectedEvent);
  const deliveries = state.deliveries.filter(d => d.occurrenceId === selectedEvent);

  function switchSample(next: string) { setAccount(next); setSelectedParticipant(null); setInviteOpen(false); setNotificationOpen(false); setConfirm(null); setNotice(''); setExpandedList(null); }
  function beginInvite(ids?: string[], knownRecipient?: string) {
    const choices = ids ?? (participants.length === 1 ? participants.map(p => p.id) : []);
    setInviteSelection(choices);
    setRecipient(knownRecipient ?? demoAccounts.find(a => a.id !== account)?.id ?? '');
    setInviteOpen(true); setNotificationOpen(false); setNotice('');
  }
  function confirmAction(next: Confirm) { setConfirm(next); }
  function completeConfirmation() { if (!confirm) return; dispatch(confirm.action); setNotice('合成デモの状態を更新しました。'); setConfirm(null); }
  function changePanel(panel: Panel) { setPage(panel); setConfirm(null); setNotice(''); }

  return <main className={styles.root} lang="ja">
    <header className={styles.header}>
      <div><span className={styles.eyebrow}>ATTENDANCE · 合成UIプレビュー</span><h1>家族と共有</h1><p className={styles.muted}>架空の参加者・予定だけを使用します。実際の招待、保存、通知は実行しません。</p></div>
      <div className={styles.previewTools}><label>プレビューする例<select value={account} onChange={e => switchSample(e.target.value)}>{demoAccounts.map(a => <option key={a.id} value={a.id}>{a.displayName}</option>)}</select></label>
      <SecondaryButton onClick={() => { dispatch({ type: 'reset' }); switchSample('parent-a'); changePanel('family'); setSelectedParticipant('haru'); }}>合成データをリセット</SecondaryButton></div>
    </header>
    <nav className={styles.navigation} aria-label="合成プレビュー画面">
      {([['family', '自分・家族'], ['events', '予定・回答'], ['single', '単発回答'], ['delivery', '配信管理']] as const).map(([id, label]) => <button type="button" key={id} aria-current={page === id ? 'page' : undefined} onClick={() => changePanel(id)}>{label}</button>)}
    </nav>
    {notice && <p role="status" className={styles.notice}>{notice}</p>}

    {page === 'family' && <div className={styles.columns}>
      <section className={styles.panel}>
        <PanelHeading title="自分・家族" actions={participants.length ? <ActionButton onClick={() => beginInvite()}>家族を招待</ActionButton> : undefined} />
        {participants.length ? <ul className={styles.list}>{participants.map(p => <li key={p.id}><button className={styles.personButton} type="button" aria-pressed={detail?.id === p.id} onClick={() => { setSelectedParticipant(p.id); setNotificationOpen(false); }}><strong>{participantLabel(p.id)}</strong><span>{state.links.find(l => l.participantId === p.id && l.accountId === account)?.relationship === 'self' ? '本人' : `共有中 · ${displayedSharePeople(state, p.id).length}人`}</span></button></li>)}</ul> : <p>連携中の参加者はありません。</p>}
        {!participants.some(p => p.id === 'natsu') && <SecondaryButton onClick={() => confirmAction({ title: '参加者を追加', description: '夏（北クラブ）をこの架空アカウントに追加する場面を確認します。他の家族にはまだ共有しません。', submit: '追加する', action: { type: 'link-sample-participant', accountId: account } })}>追加の参加者（合成例）</SecondaryButton>}
      </section>
      {detail && <section className={styles.panel}>
        <PanelHeading title={participantLabel(detail.id)} />
        <h3>一緒に回答する人</h3>
        <ul className={styles.rows}>{displayedSharePeople(state, detail.id).map(link => {
          const pending = state.endRequests.find(r => r.participantId === detail.id && r.from === account && r.to === link.accountId && r.status === 'pending');
          return <li className={styles.row} key={link.accountId}><div><strong>{link.accountId === account ? '自分' : accountName(link.accountId)}</strong><div className={styles.muted}>{pending ? '終了確認中' : '共有中'}</div></div>
          {link.accountId !== account && (pending ? <SecondaryButton onClick={() => dispatch({ type: 'finish-sample-end-request', id: pending.id, decision: 'cancelled' })}>依頼を取り消す</SecondaryButton> : <SecondaryButton onClick={() => confirmAction({ title: '共有終了を依頼', description: `${accountName(link.accountId)}さんと${participantLabel(detail.id)}の共有終了を依頼します。相手が承諾するまでは共有中のままです。`, action: { type: 'request-sample-end', from: account, to: link.accountId, participantId: detail.id }, submit: '終了を依頼する' })}>共有終了を依頼</SecondaryButton>)}</li>;
        })}
        {displayedInvitationTargets(state, detail.id).filter(({ target, invite }) => target.status !== 'shared' && (invite.from === account || invite.to === account)).map(({ target, invite }) => <li className={styles.row} key={invite.id}><div>{accountName(invite.to)}<div className={styles.muted}>{targetStatusLabel[target.status]}</div></div>{invite.from === account && (target.status === 'awaiting-recipient' || target.status === 'awaiting-team') && <SecondaryButton onClick={() => confirmAction({ title: '招待を取り消す', description: `${accountName(invite.to)}さんへの${participantLabel(detail.id)}の招待だけを取り消します。`, submit: '取り消す', action: { type: 'cancel-sample-invitation', id: invite.id, participantId: detail.id } })}>招待を取り消す</SecondaryButton>}</li>)}
        </ul>
        <SecondaryButton onClick={() => beginInvite([detail.id])}>家族を招待</SecondaryButton>
        {displayedPreviousRecipients(state, account, detail.id).length > 0 && <div className={styles.inlineBox}><h3>以前の共有相手にも追加</h3>{displayedPreviousRecipients(state, account, detail.id).map(person => <div className={styles.row} key={person.id}><span>{person.displayName}</span><SecondaryButton onClick={() => beginInvite([detail.id], person.id)}>追加共有</SecondaryButton></div>)}</div>}
        <div className={styles.section}><PanelHeading title="メール通知" actions={<SecondaryButton onClick={() => setNotificationOpen(!notificationOpen)}>追加</SecondaryButton>} />
        <ul className={styles.rows}>{state.notificationPreferences.filter(n => n.active && n.participantId === detail.id).map(n => <li className={styles.row} key={n.id}><span className={styles.breakable}>{n.mailbox}</span><SecondaryButton onClick={() => confirmAction({ title: '通知を停止', description: `${participantLabel(detail.id)}のこのメール通知だけを停止します。共有関係は変わりません。`, submit: '通知を停止', action: { type: 'stop-sample-notification', id: n.id } })}>停止</SecondaryButton></li>)}</ul>
        {notificationOpen && <form className={styles.form} onSubmit={e => { e.preventDefault(); const action: DemoAction = { type: 'add-sample-notification', participantId: detail.id, mailbox }; if (demoReducer(state, action) === state) { setNotice('この合成通知先はすでに登録されています。'); return; } dispatch(action); setNotificationOpen(false); setNotice('合成通知先を追加しました。共有関係は変わりません。'); }}><label>合成メール宛先<select value={mailbox} onChange={e => setMailbox(e.target.value as typeof sampleMail[number])}>{sampleMail.map(value => <option key={value}>{value}</option>)}</select></label><p className={styles.muted}>通知先の追加で恒久共有は始まりません。</p><button type="submit" className={styles.action}>追加する</button></form>}
        </div>
        <div className={styles.section}><button type="button" className={styles.textAction} onClick={() => confirmAction({ title: '自分の共有を終了', description: `${participantLabel(detail.id)}の予定や回答を、今後このアカウントから管理しなくなります。ほかの人の共有・過去の出欠は残ります。`, submit: '共有を終了', action: { type: 'end-own-sample-share', accountId: account, participantId: detail.id } })}>自分の共有を終了</button></div>
      </section>}
      {inviteOpen && <section className={styles.panel}>
        <PanelHeading title="家族を招待" actions={<SecondaryButton onClick={() => setInviteOpen(false)}>閉じる</SecondaryButton>} />
        <form className={styles.form} onSubmit={e => { e.preventDefault(); const action: DemoAction = { type: 'prepare-sample-invitation', from: account, to: recipient, participantIds: inviteSelection }; if (demoReducer(state, action) === state) { setNotice('選んだ相手は既に共有中、または招待中です。対象を確認してください。'); return; } dispatch(action); setInviteOpen(false); setNotice('招待の表示例を追加しました。相手側の合成画面で確認できます。'); }}>
          <fieldset><legend>共有する参加者</legend>
          {participants.length > 1 && <SecondaryButton onClick={() => setInviteSelection(participants.map(p => p.id))}>すべて選択</SecondaryButton>}
          {participants.length === 1 ? <p>{participantLabel(participants[0]!.id)}</p> : participants.map(p => <label className={styles.checkbox} key={p.id}><input type="checkbox" checked={inviteSelection.includes(p.id)} onChange={e => setInviteSelection(old => e.target.checked ? [...old, p.id] : old.filter(id => id !== p.id))} />{participantLabel(p.id)}</label>)}
          </fieldset>
          <label>招待を確認する架空の相手<select value={recipient} onChange={e => setRecipient(e.target.value)}>{demoAccounts.filter(a => a.id !== account).map(a => <option key={a.id} value={a.id}>{a.displayName}</option>)}</select></label>
          <p className={styles.muted}>選んだ人の予定と出欠だけを共有します。招待リンクは作成しません。</p>
          <button type="submit" className={styles.action} disabled={!inviteSelection.length || !recipient}>招待画面を確認（合成）</button>
        </form>
      </section>}
      {pendingReceipts.map(invite => <section className={styles.panel} key={invite.id}><h2>共有の招待</h2><p>予定の確認と出欠回答を共有します。</p><ul className={styles.rows}>{invite.targets.filter(t => t.status === 'awaiting-recipient').map(t => <li key={t.participantId}>{participantLabel(t.participantId)}</li>)}</ul><div className={styles.actions}><ActionButton onClick={() => dispatch({ type: 'review-sample-invitation', id: invite.id, accept: true })}>共有を開始</ActionButton><SecondaryButton onClick={() => dispatch({ type: 'review-sample-invitation', id: invite.id, accept: false })}>見送る</SecondaryButton></div></section>)}
      {incomingEnds.map(request => <section className={styles.panel} key={request.id}><h2>共有終了の確認</h2><p>{accountName(request.from)}さんから{participantLabel(request.participantId)}の終了依頼が届きました。</p><div className={styles.actions}><ActionButton onClick={() => dispatch({ type: 'finish-sample-end-request', id: request.id, decision: 'accepted' })}>共有を終了</ActionButton><SecondaryButton onClick={() => dispatch({ type: 'finish-sample-end-request', id: request.id, decision: 'declined' })}>共有を続ける</SecondaryButton></div></section>)}
    </div>}
    {page === 'events' && <section className={styles.panel}><PanelHeading title="予定・回答" /><p>回答が必要な予定 <strong>{events.reduce((n, e) => n + e.unreadAnswerCount, 0)}件</strong></p>
      {events.length ? <ul className={styles.rows}>{events.map(item => <li key={item.occurrence.id} className={styles.event}>
        <div className={styles.muted}>{dateLabel(item.occurrence.startsAt)}</div><h3>{item.occurrence.title}</h3>
        {item.responseTargetIds.length ? <>
          {item.responseTargetIds.map(id => <AnswerRow key={`${account}-${item.occurrence.id}-${id}`} state={state} dispatch={dispatch} occurrenceId={item.occurrence.id} participantId={id} />)}
          <SecondaryButton onClick={() => setExpandedList(expandedList === item.occurrence.id ? null : item.occurrence.id)}>{expandedList === item.occurrence.id ? 'みんなの出欠を閉じる' : 'みんなの出欠を見る'}</SecondaryButton>
          {expandedList === item.occurrence.id && <ul className={styles.rows}>{displayedSharedList(state, item.occurrence.id).map((row, i) => <li className={styles.row} key={i}><span>{row.name} · {responseLabels[row.status]}</span><span className={styles.muted}>{row.sharedNote}</span></li>)}</ul>}
        </> : <p className={styles.muted}>閲覧のみ · 回答不要</p>}
      </li>)}</ul> : <p>公開された予定はありません。</p>}
    </section>}
    {page === 'single' && <SampleReply state={state} dispatch={dispatch} />}
    {page === 'delivery' && <div className={styles.columns}>
      <section className={styles.panel}><PanelHeading title="通知・配信管理（運営画面の合成例）" />
        <label className={styles.form}>予定<select value={selectedEvent} onChange={e => setSelectedEvent(e.target.value)}>{demoOccurrences.map(o => <option key={o.id} value={o.id}>{o.title}</option>)}</select></label>
        <div className={styles.metrics}><div>回答対象<strong>{deliveryCounts.count}</strong></div><div>回答済み<strong>{deliveryCounts.answered}</strong></div><div>未回答<strong>{deliveryCounts.unanswered}</strong></div></div>
        <h3>未回答の参加者</h3><ul className={styles.rows}>{displayedUnanswered(state, selectedEvent).map(p => <li key={p.id}>{p.name} · 未回答</li>)}</ul>{!deliveryCounts.unanswered && <p className={styles.muted}>全員回答済み</p>}
        <p className={styles.muted}>配信先が未設定でも回答対象に含めます。</p>
        <h3>配信結果</h3><div className={styles.metrics}><div>成功<strong>{deliveries.filter(d => d.status === 'success').length}</strong></div><div>待機<strong>{deliveries.filter(d => d.status === 'pending').length}</strong></div><div>失敗<strong>{deliveries.filter(d => d.status === 'failed').length}</strong></div></div>
        <ul className={styles.rows}>{deliveries.map(d => <li key={d.id} className={styles.row}><div className={styles.breakable}><strong>{d.recipient}</strong><div className={styles.muted}>{d.participantIds.map(participantName).join('・')} · {d.status === 'success' ? '成功' : d.status === 'failed' ? '失敗' : '待機中'} · 試行{d.attempts}回</div></div>{d.status === 'failed' && <SecondaryButton onClick={() => dispatch({ type: 'retry-sample-delivery', id: d.id })}>再試行（表示例）</SecondaryButton>}</li>)}</ul>
        {!deliveries.length && <p className={styles.muted}>この予定に合成配信結果はありません。</p>}
      </section>
      {pendingTeamSteps.length > 0 && <section className={styles.panel}><h2>共有の確認待ち</h2><ul className={styles.rows}>{pendingTeamSteps.map(({ i, t }) => <li className={styles.event} key={`${i.id}-${t.participantId}`}><h3>{participantLabel(t.participantId)}</h3><p>{accountName(i.to)}さんへの共有</p><div className={styles.actions}><ActionButton onClick={() => dispatch({ type: 'review-sample-team-step', id: i.id, participantId: t.participantId, approve: true })}>確認して承認（合成）</ActionButton><SecondaryButton onClick={() => dispatch({ type: 'review-sample-team-step', id: i.id, participantId: t.participantId, approve: false })}>見送る</SecondaryButton></div></li>)}</ul></section>}
    </div>}
    {confirm && <section className={styles.confirm} role="dialog" aria-modal="false" aria-label={confirm.title}><h2>{confirm.title}</h2><p>{confirm.description}</p><div className={styles.actions}><ActionButton onClick={completeConfirmation}>{confirm.submit}</ActionButton><SecondaryButton onClick={() => setConfirm(null)}>キャンセル</SecondaryButton></div></section>}
  </main>;
}

/** Mount only in the opt-in, local preview harness. No live app provider is used. */
export default FamilyPreviewScreen;
