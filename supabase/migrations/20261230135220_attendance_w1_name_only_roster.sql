-- W1: name-only team creation and independently added roster names.
-- Existing account/team checks, API entry point, RLS and previous migration remain unchanged.
BEGIN;
ALTER TABLE attendance_next_private.team_owner
  ALTER COLUMN participant_id DROP NOT NULL,
  ADD COLUMN creation_request_id uuid;
CREATE UNIQUE INDEX team_owner_creation_request
  ON attendance_next_private.team_owner (user_id,creation_request_id)
  WHERE creation_request_id IS NOT NULL;
ALTER TABLE attendance_next_private.participant ADD COLUMN registration_request_id uuid;
CREATE UNIQUE INDEX participant_registration_request
  ON attendance_next_private.participant (team_id,registration_request_id)
  WHERE registration_request_id IS NOT NULL;

-- One normal team-creation transaction for the new workflow and the previous
-- self-linked registration. A request correlates a committed result, never identity.
CREATE FUNCTION attendance_next_private.create_named_team(
  owner_id uuid, team_name text, request_id uuid
) RETURNS uuid LANGUAGE plpgsql SET search_path = '' AS $team$
DECLARE
  new_team uuid := gen_random_uuid();
  label text := btrim(regexp_replace(normalize(team_name, NFKC), '[[:space:]]+', ' ', 'g'));
  previous uuid;
  previous_label text;
BEGIN
  IF owner_id IS NULL OR coalesce(char_length(label), 0) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'チーム名を確認してください。';
  END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text, 0));
  IF request_id IS NOT NULL THEN
    SELECT t.id,t.name INTO previous,previous_label
    FROM attendance_next_private.team_owner o
    JOIN attendance_next_private.team t ON t.id = o.team_id
    WHERE o.user_id = owner_id AND o.creation_request_id = request_id;
    IF FOUND THEN
      IF previous_label IS DISTINCT FROM label THEN RAISE EXCEPTION '作成内容を確認してください。'; END IF;
      RETURN previous;
    END IF;
  END IF;
  -- Preserve the same-name-team rule of #54.
  IF EXISTS (
    SELECT FROM attendance_next_private.team_owner o
    JOIN attendance_next_private.team t ON t.id = o.team_id
    WHERE o.user_id = owner_id AND t.name = label
  ) THEN
    RAISE EXCEPTION '同じ名前のチームを作成済みです。';
  END IF;
  INSERT INTO attendance_next_private.team (id,name) VALUES (new_team,label);
  INSERT INTO attendance_next_private.team_owner (team_id,user_id,creation_request_id)
  VALUES (new_team,owner_id,request_id);
  RETURN new_team;
END;
$team$;
REVOKE ALL ON FUNCTION attendance_next_private.create_named_team(uuid,text,uuid) FROM PUBLIC, anon, authenticated;

-- Preserve #54's existing transaction and explicit self-selection while
-- sharing the same team creation. The W1 form never calls this older workflow.
CREATE OR REPLACE FUNCTION attendance_next_private.register_team(
  owner_id uuid, team_name text, participant_names text[], self_index integer
) RETURNS uuid LANGUAGE plpgsql AS $register$
DECLARE
  new_team uuid;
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

  new_team := attendance_next_private.create_named_team(owner_id,label,NULL);
  -- The explicitly selected zero-based position identifies the participant.
  -- Other rows with the same name still receive independent IDs.
  INSERT INTO attendance_next_private.participant (team_id, id, name)
    SELECT new_team, CASE WHEN p.ordinal = self_index + 1 THEN self_participant ELSE gen_random_uuid() END, p.name
    FROM unnest(names) WITH ORDINALITY AS p(name, ordinal);
  INSERT INTO attendance_next_private.enrollment (team_id, participant_id, from_date)
    SELECT new_team, p.id, registered_on FROM attendance_next_private.participant p WHERE p.team_id = new_team;
  UPDATE attendance_next_private.team_owner SET participant_id = self_participant WHERE team_id = new_team;
  RETURN new_team;
END;
$register$;


CREATE FUNCTION attendance_next_private.add_named_participant(
  selected_team uuid, participant_name text, request_id uuid
) RETURNS uuid LANGUAGE plpgsql SET search_path = '' AS $participant$
DECLARE
  label text := btrim(regexp_replace(normalize(participant_name, NFKC), '[[:space:]]+', ' ', 'g'));
  registered_on date := (statement_timestamp() AT TIME ZONE 'Asia/Tokyo')::date;
  added uuid := gen_random_uuid();
  previous uuid;
  previous_label text;
BEGIN
  IF request_id IS NULL OR coalesce(char_length(label),0) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION '氏名を確認してください。';
  END IF;
  PERFORM FROM attendance_next_private.team WHERE id = selected_team FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'チームを確認してください。'; END IF;
  SELECT p.id,p.name INTO previous,previous_label
  FROM attendance_next_private.participant p
  WHERE p.team_id = selected_team AND p.registration_request_id = request_id;
  IF FOUND THEN
    IF previous_label IS DISTINCT FROM label THEN RAISE EXCEPTION '追加内容を確認してください。'; END IF;
    RETURN previous;
  END IF;
  INSERT INTO attendance_next_private.participant(team_id,id,name,registration_request_id)
    VALUES(selected_team,added,label,request_id);
  INSERT INTO attendance_next_private.enrollment(team_id,participant_id,from_date)
    VALUES(selected_team,added,registered_on);
  RETURN added;
END;
$participant$;
REVOKE ALL ON FUNCTION attendance_next_private.add_named_participant(uuid,text,uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION attendance_next_api.workspace(op text, payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $rpc$
DECLARE
  caller uuid := auth.uid();
  selected uuid := (payload->>'teamId')::uuid;
  self_id uuid;
  result jsonb;
BEGIN
  IF caller IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean, false) THEN
    RAISE insufficient_privilege;
  END IF;
  IF op = 'teams' THEN
    SELECT jsonb_agg(jsonb_build_object('id',t.id,'name',t.name,'participantId',o.participant_id)
                       || CASE WHEN o.creation_request_id IS NULL THEN '{}'::jsonb
                          ELSE jsonb_build_object('creationRequestId',o.creation_request_id) END
                     ORDER BY t.name, t.id) INTO result
    FROM attendance_next_private.team_owner o JOIN attendance_next_private.team t ON t.id = o.team_id
    WHERE o.user_id = caller;
    RETURN coalesce(result,'[]');
  ELSIF op = 'team-create' THEN
    IF payload->>'requestId' IS NULL THEN RAISE EXCEPTION '作成結果の確認情報がありません。'; END IF;
    RETURN to_jsonb(attendance_next_private.create_named_team(
      caller,payload->>'name',(payload->>'requestId')::uuid));
  ELSIF op = 'register' THEN
    RETURN to_jsonb(attendance_next_private.register_team(caller,payload->>'name',
      ARRAY(SELECT jsonb_array_elements_text(payload->'names')), (payload->>'selfIndex')::integer));
  END IF;

  SELECT o.participant_id INTO self_id FROM attendance_next_private.team_owner o
  WHERE o.team_id = selected AND o.user_id = caller;
  IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
  IF op = 'publish' THEN
    RETURN to_jsonb(attendance_next_private.publish_event(caller,selected,payload->>'title',
      (payload->>'startsAt')::timestamptz, (payload->>'endsAt')::timestamptz));
  ELSIF op = 'roster' THEN
    SELECT jsonb_agg(r ORDER BY r.participant_id) INTO result
    FROM attendance_next_private.attendance_next_roster_read(
      selected,(payload->>'onDate')::date,(payload->>'cursor')::uuid,51) r;
  ELSIF op = 'participant-add' THEN
    RETURN to_jsonb(attendance_next_private.add_named_participant(
      selected,payload->>'name',(payload->>'requestId')::uuid));
  ELSIF op = 'participant-result' THEN
    SELECT jsonb_build_object('id',p.id,'name',p.name,'teamId',p.team_id) INTO result
    FROM attendance_next_private.participant p
    WHERE p.team_id = selected AND p.registration_request_id = (payload->>'requestId')::uuid
      AND EXISTS (SELECT FROM attendance_next_private.enrollment e
        WHERE e.team_id=p.team_id AND e.participant_id=p.id
          AND e.from_date<=(statement_timestamp() AT TIME ZONE 'Asia/Tokyo')::date
          AND (e.until_date IS NULL OR e.until_date>(statement_timestamp() AT TIME ZONE 'Asia/Tokyo')::date));
    RETURN coalesce(result,'{}');
  ELSIF op = 'schedule' THEN
    SELECT jsonb_agg(r ORDER BY r.starts_at,r.occurrence_id) INTO result
    FROM attendance_next_private.attendance_next_schedule_read(
      selected,(payload->>'from')::timestamptz,(payload->>'until')::timestamptz,(payload->>'cursor')::uuid,51) r;
  ELSIF (payload->>'participantId')::uuid IS DISTINCT FROM self_id THEN
    RAISE insufficient_privilege;
  ELSIF op = 'answers' THEN
    IF jsonb_array_length(payload->'occurrenceIds') > 50 THEN RAISE EXCEPTION 'Too many occurrences'; END IF;
    SELECT jsonb_agg(r) INTO result FROM jsonb_array_elements_text(payload->'occurrenceIds') AS items(id)
      CROSS JOIN LATERAL attendance_next_private.attendance_next_answer_read(selected,items.id::uuid,self_id) r;
  ELSIF op = 'answer' THEN
    SELECT jsonb_agg(r) INTO result FROM attendance_next_private.attendance_next_answer_read(
      selected,(payload->>'occurrenceId')::uuid,self_id) r;
  ELSIF op = 'commit' THEN
    RETURN attendance_next_private.attendance_next_answer_commit(
      selected,(payload->>'occurrenceId')::uuid,self_id,
      (payload->>'generation')::bigint,(payload->>'expectedRevision')::bigint,
      payload->'value'->>'status',payload->'value'->>'sharedNote',
      (payload->'value'->>'arrivalAt')::timestamptz,(payload->'value'->>'departureAt')::timestamptz);
  ELSE
    RAISE EXCEPTION 'Unknown operation';
  END IF;
  RETURN coalesce(result,'[]');
END;
$rpc$;
COMMIT;
