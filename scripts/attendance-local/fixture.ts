import { ordinaryDataBoundary } from '@/lib/attendance-next/ordinary-data-boundary';
import { planRosterIntake } from '@/lib/attendance-next/roster-intake';
import { planOccurrencePublication } from '@/lib/attendance-next/occurrence-publication';
import { emptyDatabase, type LocalSql } from './database';
import { localSource } from './source';

const teamId = '10000000-0000-4000-8000-000000000001';
const occurrenceId = '20000000-0000-4000-8000-000000000001';
const participant = (n: number) => '30000000-0000-4000-8000-' + String(n).padStart(12, '0');
const key = {teamId, occurrenceId, participantId: participant(1)};

// Synthetic setup for the single, all-participant S01 event only. Registration
// and publication are local fixtures, not new application write endpoints.
async function prepare(sql: LocalSql) {
  const data = ordinaryDataBoundary(localSource(sql));
  const {now, today, onDate, untilDate} = JSON.parse(await sql(`
    SELECT json_build_object('now', n, 'today', d, 'onDate', d + 7, 'untilDate', d + 8)
    FROM (SELECT n, (n AT TIME ZONE 'Asia/Tokyo')::date d FROM (SELECT now() n) clock) dates;
  `)) as Record<'now'|'today'|'onDate'|'untilDate', string>;
  const intake = planRosterIntake({
    teamId, teamName: '架空の練習チーム',
    participants: Array.from({length: 10}, (_, i) => ({
      participantId: participant(i + 1), name: '架空参加者' + (i + 1), from: today,
    })),
  });
  if (intake.state !== 'write-required') throw Error(intake.message);
  await sql(`
    BEGIN;
    INSERT INTO team(id, name) VALUES (:'team', :'name');
    INSERT INTO participant(team_id, id, name)
      SELECT :'team', "participantId", name
      FROM jsonb_to_recordset(:'people') AS p("participantId" uuid, name text);
    INSERT INTO enrollment(team_id, participant_id, from_date)
      SELECT :'team', "participantId", "from"
      FROM jsonb_to_recordset(:'people') AS p("participantId" uuid, "from" date);
    COMMIT;
  `, {team: teamId, name: intake.next.team.name, people: JSON.stringify(intake.next.participants)});

  const people = await data.readRoster({teamId, onDate, cursor: null});
  if (people.state !== 'ready' || people.value.nextCursor !== null || people.value.rows.length !== 10) {
    throw Error('開催日の名簿10人を確認できません。');
  }
  const publication = planOccurrencePublication({
    teamId, id: occurrenceId, title: '架空の単発練習', startsAt: onDate + 'T09:00:00+09:00',
    endsAt: onDate + 'T11:00:00+09:00', targetPlan: {mode: 'all'},
  }, {...people.value, complete: true}, now);
  if (publication.state !== 'write-required') throw Error(publication.message);
  const o = publication.next.occurrence;
  const params = {team: o.teamId, event: o.id, title: o.title, start: o.startsAt, end: o.endsAt!,
    mode: o.targetMode, policy: o.latePolicy, published: o.publishedAt, revision: String(o.revision),
    targets: JSON.stringify(publication.next.targetHistory)};

  await sql(`
    INSERT INTO occurrence(team_id, id, title, starts_at, ends_at, state, late_policy, target_mode)
    VALUES (:'team', :'event', :'title', :'start', :'end', 'draft', :'policy', :'mode');
  `, params);
  const draft = await data.readSchedule({teamId, from: onDate, until: untilDate, cursor: null});
  if (draft.state !== 'ready' || draft.value.rows.length !== 0) throw Error('下書きの予定一覧を確認してください。');

  await sql(`
    BEGIN;
    UPDATE occurrence SET state = 'published', revision = :'revision'
      WHERE team_id = :'team' AND id = :'event' AND state = 'draft';
    INSERT INTO target_plan_version(team_id, occurrence_id, plan_revision, mode, target_mode, created_at)
      VALUES (:'team', :'event', :'revision', 'all', :'mode', :'published');
    INSERT INTO publication_revision(team_id, occurrence_id, publication_revision, plan_revision, published_at,
                                     audience, title, starts_at, ends_at)
      SELECT o.team_id, o.id, o.revision, o.revision, :'published', t.default_audience, title, starts_at, ends_at
      FROM occurrence o JOIN team t ON t.id = o.team_id
      WHERE o.team_id = :'team' AND o.id = :'event';
    INSERT INTO occurrence_participant(team_id, occurrence_id, participant_id, generation, since_at, state)
      SELECT :'team', :'event', "participantId", generation, "sinceAt", state
      FROM jsonb_to_recordset(:'targets') p("participantId" uuid, generation bigint, "sinceAt" timestamptz, state text);
    INSERT INTO target_membership_revision(team_id, occurrence_id, participant_id, history_sequence, generation, state,
                                            recorded_at, reason, participant_name, grade, groups_snapshot)
      SELECT :'team', :'event', "participantId", "historySequence", generation, state,
             "recordedAt", reason, "participantName", grade, "groupIds"
      FROM jsonb_to_recordset(:'targets') p("participantId" uuid, "historySequence" bigint, generation bigint,
          state text, "recordedAt" timestamptz, reason text, "participantName" text, grade int, "groupIds" jsonb);
    INSERT INTO occurrence_counts SELECT * FROM live_counts WHERE team_id = :'team' AND occurrence_id = :'event';
    COMMIT;
  `, params);
  return {data, onDate, untilDate, teamName: await sql("SELECT name FROM team WHERE id = :'team';", {team: teamId})};
}

export async function openS01() {
  const db = await emptyDatabase();
  try {
    const session = {
      ...await prepare(db.sql), key, sql: db.sql, close: db.close,
      async reopen() {
        await db.restart();
        session.data = ordinaryDataBoundary(localSource(db.sql));
        session.teamName = await db.sql("SELECT name FROM team WHERE id = :'team';", {team: teamId});
      },
      async inspect(): Promise<{current: string[]; history: string[]}> {
        return JSON.parse(await db.sql(`
          SELECT json_build_object(
            'current', ARRAY(SELECT status FROM response_current WHERE team_id = :'team' AND occurrence_id = :'event'
                             ORDER BY participant_id),
            'history', ARRAY(SELECT status FROM response_history WHERE team_id = :'team' AND occurrence_id = :'event'
                             ORDER BY participant_id, history_sequence));
        `, {team: teamId, event: occurrenceId}));
      },
    };
    return session;
  } catch (error) {
    await db.close();
    throw error;
  }
}
