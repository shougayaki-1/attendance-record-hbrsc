-- Load after the ordinary read and answer definitions. The caller supplies
-- owner_id from the signed-in account, never from an editable form field.
BEGIN;

CREATE TABLE attendance_v2_review.team_owner (
  team_id uuid PRIMARY KEY REFERENCES attendance_v2_review.team(id),
  user_id uuid NOT NULL,
  participant_id uuid NOT NULL,
  FOREIGN KEY (team_id, participant_id) REFERENCES attendance_v2_review.participant(team_id, id)
);
CREATE INDEX team_owner_by_user ON attendance_v2_review.team_owner (user_id, team_id);

CREATE FUNCTION attendance_v2_review.register_team(
  owner_id uuid, team_name text, participant_names text[], self_index integer
) RETURNS uuid LANGUAGE plpgsql AS $register$
DECLARE
  new_team uuid := gen_random_uuid();
  self_participant uuid := gen_random_uuid();
  registered_on date := (statement_timestamp() AT TIME ZONE 'Asia/Tokyo')::date;
  label text := btrim(regexp_replace(normalize(team_name, NFKC), '[[:space:]]+', ' ', 'g'));
  member_name text;
  names text[] := ARRAY[]::text[];
BEGIN
  IF owner_id IS NULL OR coalesce(char_length(label), 0) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'チーム名と作成者を確認してください。';
  END IF;
  IF array_ndims(participant_names) IS DISTINCT FROM 1 OR cardinality(participant_names) NOT BETWEEN 1 AND 30
     OR self_index IS NULL OR self_index < 0 OR self_index >= cardinality(participant_names) THEN
    RAISE EXCEPTION '参加者を1〜30人入力し、自分の氏名を1人選択してください。';
  END IF;
  FOREACH member_name IN ARRAY participant_names LOOP
    member_name := btrim(regexp_replace(normalize(member_name, NFKC), '[[:space:]]+', ' ', 'g'));
    IF coalesce(char_length(member_name), 0) NOT BETWEEN 1 AND 100 THEN
      RAISE EXCEPTION '氏名は1〜100文字で入力してください。';
    END IF;
    names := array_append(names, member_name);
  END LOOP;

  -- There may be no team row to lock on a creator's first submission.
  -- Serialize even that case, then check the actual owner and normalized name.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text, 0));
  IF EXISTS (
    SELECT FROM attendance_v2_review.team_owner o
    JOIN attendance_v2_review.team t ON t.id = o.team_id
    WHERE o.user_id = owner_id AND t.name = label
  ) THEN
    RAISE EXCEPTION '同じ名前のチームを作成済みです。';
  END IF;
  INSERT INTO attendance_v2_review.team (id, name) VALUES (new_team, label);
  -- The explicitly selected zero-based position identifies the participant.
  -- Other rows with the same name still receive independent IDs.
  INSERT INTO attendance_v2_review.participant (team_id, id, name)
    SELECT new_team, CASE WHEN p.ordinal = self_index + 1 THEN self_participant ELSE gen_random_uuid() END, p.name
    FROM unnest(names) WITH ORDINALITY AS p(name, ordinal);
  INSERT INTO attendance_v2_review.enrollment (team_id, participant_id, from_date)
    SELECT new_team, p.id, registered_on FROM attendance_v2_review.participant p WHERE p.team_id = new_team;
  INSERT INTO attendance_v2_review.team_owner (team_id, user_id, participant_id)
    VALUES (new_team, owner_id, self_participant);
  RETURN new_team;
END;
$register$;

CREATE FUNCTION attendance_v2_review.publish_event(
  owner_id uuid, team_id uuid, title text, starts_at timestamptz, ends_at timestamptz
) RETURNS uuid LANGUAGE plpgsql AS $publish$
DECLARE
  new_event uuid := gen_random_uuid();
  event_title text := btrim(regexp_replace(normalize(title, NFKC), '[[:space:]]+', ' ', 'g'));
  published timestamptz;
  team_settings attendance_v2_review.team;
  people attendance_v2_review.roster_read_row[];
BEGIN
  SELECT t.* INTO team_settings
  FROM attendance_v2_review.team_owner o JOIN attendance_v2_review.team t ON t.id = o.team_id
  WHERE o.team_id = $2 AND o.user_id = $1
  FOR UPDATE OF t, o;
  IF NOT FOUND THEN RAISE EXCEPTION '予定を作成するチームを確認してください。'; END IF;
  IF coalesce(char_length(event_title), 0) NOT BETWEEN 1 AND 100 OR $4 IS NULL OR NOT isfinite($4)
     OR ($5 IS NOT NULL AND (NOT isfinite($5) OR $5 <= $4)) THEN
    RAISE EXCEPTION '予定名と開催日時を確認してください。';
  END IF;
  IF EXISTS (
    SELECT FROM attendance_v2_review.occurrence o
    WHERE o.team_id = $2 AND o.starts_at = $4 AND o.title = event_title
  ) THEN
    RAISE EXCEPTION '同じ開始日時に同名の予定を作成済みです。';
  END IF;

  -- One dated selection feeds both the active set and its initial history.
  -- A 31st row signals an incomplete roster for this 30-person workflow.
  SELECT array_agg(r) INTO people
  FROM attendance_v2_review.attendance_next_roster_read($2, ($4 AT TIME ZONE 'Asia/Tokyo')::date, NULL, 31) r;
  IF coalesce(cardinality(people), 0) NOT BETWEEN 1 AND 30 THEN
    RAISE EXCEPTION '開催日の参加者数を確認してください。';
  END IF;
  published := clock_timestamp();
  IF $4 <= published THEN RAISE EXCEPTION '開催開始は未来の日時を指定してください。'; END IF;

  INSERT INTO attendance_v2_review.occurrence
    (team_id, id, title, starts_at, ends_at, state, late_policy, target_mode, revision)
    VALUES ($2, new_event, event_title, $4, $5, 'published', team_settings.default_late_policy, 'dynamic', 1);
  INSERT INTO attendance_v2_review.target_plan_version
    (team_id, occurrence_id, plan_revision, mode, target_mode, created_at)
    VALUES ($2, new_event, 1, 'all', 'dynamic', published);
  INSERT INTO attendance_v2_review.publication_revision
    (team_id, occurrence_id, publication_revision, plan_revision, published_at, audience, title, starts_at, ends_at)
    VALUES ($2, new_event, 1, 1, published, team_settings.default_audience, event_title, $4, $5);
  INSERT INTO attendance_v2_review.occurrence_participant
    (team_id, occurrence_id, participant_id, generation, since_at, state)
    SELECT $2, new_event, p.participant_id, 1, published, 'active' FROM unnest(people) p;
  INSERT INTO attendance_v2_review.target_membership_revision
    (team_id, occurrence_id, participant_id, history_sequence, generation, state, recorded_at,
     reason, participant_name, grade, groups_snapshot)
    SELECT $2, new_event, p.participant_id, 1, 1, 'active', published, 'included', p.name, p.grade, to_jsonb(p.group_ids)
    FROM unnest(people) p;
  INSERT INTO attendance_v2_review.occurrence_counts
    SELECT c.* FROM attendance_v2_review.live_counts c
    WHERE c.team_id = $2 AND c.occurrence_id = new_event AND c.target_count = cardinality(people);
  IF NOT FOUND THEN RAISE EXCEPTION '開催回の対象人数を確認できません。'; END IF;
  RETURN new_event;
END;
$publish$;

COMMIT;
