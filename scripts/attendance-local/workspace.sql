-- The only app-facing operation. Never accept an account ID from a request.
CREATE SCHEMA attendance_next_api;
REVOKE ALL ON SCHEMA attendance_next_api FROM PUBLIC, anon, authenticated;
CREATE FUNCTION attendance_next_api.workspace(op text, payload jsonb)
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
                     ORDER BY t.name, t.id) INTO result
    FROM attendance_next_private.team_owner o JOIN attendance_next_private.team t ON t.id = o.team_id
    WHERE o.user_id = caller;
    RETURN coalesce(result,'[]');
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
REVOKE ALL ON FUNCTION attendance_next_api.workspace(text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA attendance_next_api TO authenticated;
GRANT EXECUTE ON FUNCTION attendance_next_api.workspace(text,jsonb) TO authenticated;

CREATE FUNCTION public.attendance_next_workspace(op text, payload jsonb)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $entry$
  SELECT attendance_next_api.workspace($1, $2);
$entry$;
REVOKE ALL ON FUNCTION public.attendance_next_workspace(text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.attendance_next_workspace(text,jsonb) TO authenticated;
