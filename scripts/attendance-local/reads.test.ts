import { expect, it } from 'vitest';
import type { ReadResult } from '@/lib/attendance-next/data-port';
import { openS01 } from './fixture';

const id = (n: number) => 'f2000000-0000-4000-8000-' + String(n).padStart(12, '0');
const ids = (count: number) => Array.from({ length: count }, (_, i) => id(i + 1));
function ready<T>(read: ReadResult<T>): T {
  if (read.state !== 'ready') throw Error(read.message);
  return read.value;
}

it('pages active registrations by UUID, including the start date and excluding the end date', async () => {
  const session = await openS01();
  try {
    const { data, key: { teamId }, onDate } = session;
    const query = { teamId, onDate, cursor: null };
    const initial = ready(await data.readRoster(query));
    expect(initial.rows).toHaveLength(10);
    expect(initial.rows.every(p => p.grade === undefined && !p.groupIds.length)).toBe(true);
    await session.sql(`
      WITH added AS (
        INSERT INTO participant (team_id, id, name)
        SELECT :'team', ('f2000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, '架空氏名'
        FROM generate_series(1,45) s(n) ORDER BY n DESC RETURNING team_id, id
      )
      INSERT INTO enrollment (team_id, participant_id, from_date, until_date)
      SELECT team_id, id, :'day'::date + CASE id WHEN :'future' THEN 1 WHEN :'left' THEN -1 ELSE 0 END,
             CASE WHEN id = :'left' THEN :'day'::date END FROM added;
    `, { team: teamId, day: onDate, future: id(44), left: id(45) });
    const first = ready(await data.readRoster(query));
    expect(first.rows).toHaveLength(50);
    expect(first.nextCursor).toBe(first.rows[49]?.participantId);
    const second = ready(await data.readRoster({ ...query, cursor: first.nextCursor }));
    expect(second.nextCursor).toBeNull();
    expect([...first.rows, ...second.rows].map(p => p.participantId))
      .toEqual([...initial.rows.map(p => p.participantId), ...ids(43)].sort());
    expect((await data.readRoster({ ...query, cursor: id(45) })).state).toBe('unconfirmed');
  } finally {
    await session.close();
  }
});

it('uses the effective grade policy, Japanese birthday cutoff and dated manual grade changes', async () => {
  const session = await openS01();
  try {
    const { data, key: { teamId } } = session;
    await session.sql(`
      UPDATE team SET grade_enabled = true WHERE id = :'team';
      INSERT INTO participant (team_id, id, name, date_of_birth) VALUES
        (:'team', :'p1', '架空1', '2016-03-31'), (:'team', :'p2', '架空2', '2016-04-01'),
        (:'team', :'p3', '架空3', '2016-04-02'), (:'team', :'p4', '架空4', NULL), (:'team', :'p5', '架空5', NULL);
      INSERT INTO enrollment (team_id, participant_id, from_date)
        SELECT team_id, id, '2026-03-01' FROM participant
        WHERE team_id = :'team' AND id IN (:'p1', :'p2', :'p3', :'p4', :'p5');
      INSERT INTO participant_grade_anchor (team_id, participant_id, effective_from, base_year, grade) VALUES
        (:'team', :'p4', '2026-04-01', 2026, 3), (:'team', :'p4', '2027-04-02', 2027, 5);
    `, { team: teamId, p1: id(1), p2: id(2), p3: id(3), p4: id(4), p5: id(5) });
    const read = (onDate: string) => data.readRoster({ teamId, onDate, cursor: null });
    expect((await read('2026-04-01')).state).toBe('unconfirmed');
    await session.sql(`
      INSERT INTO grade_policy_version (team_id, version, applied_from_date, grade_enabled, grade_definitions)
      VALUES (:'team', 1, '2026-04-01', true, '[]'), (:'team', 2, '2027-04-03', false, '[]');
    `, { team: teamId });
    const grades = async (day: string) => ready(await read(day)).rows
      .filter(p => ids(5).includes(p.participantId)).map(p => p.grade);
    expect(await grades('2026-04-01')).toEqual([5, 5, 4, 3, undefined]);
    expect(await grades('2027-03-31')).toEqual([5, 5, 4, 3, undefined]);
    expect(await grades('2027-04-01')).toEqual([6, 6, 5, 4, undefined]);
    expect(await grades('2027-04-02')).toEqual([6, 6, 5, 5, undefined]);
    expect(await grades('2027-04-03')).toEqual(Array(5).fill(undefined));
  } finally {
    await session.close();
  }
});

it('orders active groups, excludes archived groups and fails the read on overlapping periods', async () => {
  const session = await openS01();
  try {
    const { data, key: { teamId, participantId }, onDate, untilDate } = session;
    const variables = { team: teamId, person: participantId, day: onDate, a: id(1), b: id(2), c: id(3) };
    await session.sql(`
      INSERT INTO activity_group (team_id, id, name, archived_at) VALUES
        (:'team', :'b', 'B', NULL), (:'team', :'a', 'A', NULL),
        (:'team', :'c', 'C', :'day'::timestamp AT TIME ZONE 'Asia/Tokyo');
      INSERT INTO group_membership_period (team_id, participant_id, group_id, from_date, until_date) VALUES
        (:'team', :'person', :'b', :'day'::date, :'day'::date + 1),
        (:'team', :'person', :'a', :'day'::date - 1, NULL),
        (:'team', :'person', :'c', :'day'::date - 1, NULL);
    `, variables);
    const read = (day: string) => data.readRoster({ teamId, onDate: day, cursor: null });
    const groups = async (day: string) => ready(await read(day)).rows.find(p => p.participantId === participantId)?.groupIds;
    expect(await groups(onDate)).toEqual([id(1), id(2)]);
    expect(await groups(untilDate)).toEqual([id(1)]);
    await session.sql(`
      INSERT INTO group_membership_period (team_id, participant_id, group_id, from_date, until_date)
      VALUES (:'team', :'person', :'a', :'day'::date, :'day'::date + 1);
      INSERT INTO enrollment (team_id, participant_id, from_date) VALUES (:'team', :'person', :'day'::date + 1);
    `, variables);
    expect((await read(onDate)).state).toBe('unconfirmed');
    expect((await read(untilDate)).state).toBe('unconfirmed');
  } finally {
    await session.close();
  }
});

it('pages simultaneous starts in a half-open JST day and omits drafts and cancellations', async () => {
  const session = await openS01();
  try {
    const { data, key: { teamId, occurrenceId }, onDate, untilDate } = session;
    await session.sql(`
      INSERT INTO occurrence (team_id, id, title, starts_at, state, late_policy, target_mode, revision)
      SELECT :'team', ('f2000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, '架空予定' || n,
        (:'day'::date + CASE n WHEN 55 THEN interval '0 hours' WHEN 56 THEN interval '23:59:59'
          WHEN 57 THEN interval '-1 second' WHEN 58 THEN interval '1 day' ELSE interval '12 hours' END)
          AT TIME ZONE 'Asia/Tokyo',
        CASE n WHEN 59 THEN 'draft' WHEN 60 THEN 'cancelled' ELSE 'published' END,
        'first-until-start', 'dynamic', 1 FROM generate_series(1,60) s(n) ORDER BY n DESC;
      INSERT INTO target_plan_version (team_id, occurrence_id, plan_revision, mode, target_mode, created_at)
        SELECT team_id, id, 1, 'all', target_mode, starts_at - interval '10 days' FROM occurrence
        WHERE team_id = :'team' AND id <> :'original' AND state = 'published';
      INSERT INTO publication_revision (team_id, occurrence_id, publication_revision, plan_revision,
                                        published_at, audience, title, starts_at, ends_at)
        SELECT team_id, id, 1, 1, starts_at - interval '9 days', 'response-targets', title, starts_at, ends_at
        FROM occurrence WHERE team_id = :'team' AND id <> :'original' AND state = 'published';
      INSERT INTO occurrence_participant (team_id, occurrence_id, participant_id, generation, since_at, state)
        SELECT r.team_id, r.occurrence_id, p.id, 1, r.published_at, 'active'
        FROM publication_revision r JOIN participant p ON p.team_id = r.team_id
        WHERE r.team_id = :'team' AND r.occurrence_id <> :'original';
      INSERT INTO target_membership_revision (team_id, occurrence_id, participant_id, history_sequence,
                    generation, state, recorded_at, reason, participant_name, groups_snapshot)
        SELECT t.team_id, t.occurrence_id, t.participant_id, 1, t.generation, t.state, t.since_at, 'included', p.name, '[]'
        FROM occurrence_participant t JOIN participant p ON p.team_id = t.team_id AND p.id = t.participant_id
        WHERE t.team_id = :'team' AND t.occurrence_id <> :'original';
      INSERT INTO occurrence_counts SELECT * FROM live_counts
        WHERE team_id = :'team' AND occurrence_id <> :'original';
    `, { team: teamId, day: onDate, original: occurrenceId });
    const query = { teamId, from: onDate, until: untilDate, cursor: null };
    const first = ready(await data.readSchedule(query));
    expect(first.rows).toHaveLength(50);
    expect(first.nextCursor).toBe(id(48));
    const second = ready(await data.readSchedule({ ...query, cursor: first.nextCursor }));
    expect(second.nextCursor).toBeNull();
    const rows = [...first.rows, ...second.rows];
    expect(rows.map(row => row.occurrenceId)).toEqual([id(55), occurrenceId, ...ids(54), id(56)]);
    expect(rows.every(row => row.responseCounts.target === 10 && row.responseCounts.unanswered === 10)).toBe(true);
    expect((await data.readSchedule({ ...query, cursor: id(58) })).state).toBe('unconfirmed');
  } finally {
    await session.close();
  }
});
