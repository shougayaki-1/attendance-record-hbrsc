-- Local review only. Load after attendance-v2-core.sql in a new disposable database.
BEGIN;

-- Mirror AnswerValue including JavaScript's UTF-16 note length.
CREATE FUNCTION attendance_v2_review.valid_response(text, text, timestamptz, timestamptz)
RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT $1 IS NOT NULL AND $1 IN ('present','absent','late','early-leave')
    AND ($1 = 'late') = ($3 IS NOT NULL) AND ($1 = 'early-leave') = ($4 IS NOT NULL)
    AND ($3 IS NULL OR isfinite($3)) AND ($4 IS NULL OR isfinite($4))
    AND CASE WHEN $2 IS NULL THEN true WHEN char_length($2) > 500 THEN false
             WHEN octet_length($2) <= 500 THEN true
             ELSE (SELECT sum(CASE WHEN ascii(ch) > 65535 THEN 2 ELSE 1 END)
                   FROM regexp_split_to_table($2, '') ch) <= 500 END;
$$;

ALTER TABLE attendance_v2_review.response_current
  ADD COLUMN shared_note text,
  ADD CHECK (attendance_v2_review.valid_response(status, shared_note, arrival_at, departure_at));
ALTER TABLE attendance_v2_review.response_history
  ADD COLUMN shared_note text,
  ADD CHECK (attendance_v2_review.valid_response(status, shared_note, arrival_at, departure_at));

CREATE TABLE attendance_v2_review.occurrence_counts (
  team_id uuid NOT NULL,
  occurrence_id uuid NOT NULL,
  target_count integer NOT NULL CHECK (target_count >= 0),
  answered_count integer NOT NULL CHECK (answered_count >= 0),
  unanswered_count integer NOT NULL CHECK (unanswered_count >= 0),
  planned_present_count integer NOT NULL CHECK (planned_present_count BETWEEN 0 AND answered_count),
  PRIMARY KEY (team_id, occurrence_id),
  FOREIGN KEY (team_id, occurrence_id) REFERENCES attendance_v2_review.occurrence(team_id, id),
  CHECK (target_count = answered_count + unanswered_count)
);

-- Membership and response sequences are independent. A rejoined participant
-- may have history from earlier generations but no current answer in this one.
CREATE VIEW attendance_v2_review.current_facts AS
SELECT t.team_id, t.occurrence_id, t.participant_id, t.state, t.generation,
       coalesce(a.response_revision, 0) AS response_revision, a.status,
       r.generation IS NOT NULL AS awaiting_new_answer, a.shared_note, a.arrival_at, a.departure_at,
       (m.generation, m.state) IS NOT DISTINCT FROM (t.generation, t.state)
       AND (r.generation IS NULL OR (t.state = 'active' AND r.generation = t.generation))
       AND CASE WHEN a.status IS NULL THEN
              h.generation IS NULL OR h.generation < t.generation
              OR (t.state = 'excluded' AND h.generation = t.generation AND h.reason = 'excluded')
           ELSE t.state = 'active' AND a.generation = t.generation AND h.reason <> 'excluded'
              AND (h.generation, h.response_revision, h.status, h.shared_note, h.arrival_at, h.departure_at)
                  IS NOT DISTINCT FROM
                  (a.generation, a.response_revision, a.status, a.shared_note, a.arrival_at, a.departure_at)
           END AS consistent
FROM attendance_v2_review.occurrence_participant t
LEFT JOIN attendance_v2_review.response_current a USING (team_id, occurrence_id, participant_id)
LEFT JOIN attendance_v2_review.response_again r USING (team_id, occurrence_id, participant_id)
LEFT JOIN LATERAL (
  SELECT b.generation, b.state FROM attendance_v2_review.target_membership_revision b
  WHERE (b.team_id, b.occurrence_id, b.participant_id) = (t.team_id, t.occurrence_id, t.participant_id)
  ORDER BY b.history_sequence DESC LIMIT 1
) m ON true
LEFT JOIN LATERAL (
  SELECT b.* FROM attendance_v2_review.response_history b
  WHERE (b.team_id, b.occurrence_id, b.participant_id) = (t.team_id, t.occurrence_id, t.participant_id)
  ORDER BY b.history_sequence DESC LIMIT 1
) h ON true;

-- Reanswer requests preserve the former answer for display only.
CREATE VIEW attendance_v2_review.live_counts AS
SELECT o.team_id, o.id AS occurrence_id,
       count(*) FILTER (WHERE t.state = 'active')::int AS target_count,
       count(*) FILTER (WHERE t.status IS NOT NULL AND NOT t.awaiting_new_answer)::int AS answered_count,
       count(*) FILTER (WHERE t.state = 'active' AND (t.status IS NULL OR t.awaiting_new_answer))::int AS unanswered_count,
       count(*) FILTER (WHERE t.status <> 'absent' AND NOT t.awaiting_new_answer)::int AS planned_present_count
FROM attendance_v2_review.occurrence o
LEFT JOIN attendance_v2_review.current_facts t ON (t.team_id, t.occurrence_id) = (o.team_id, o.id)
GROUP BY o.team_id, o.id
HAVING bool_and(t.participant_id IS NULL OR t.consistent IS TRUE);

-- Keep the initial publication time distinct from later changes to the plan.
CREATE VIEW attendance_v2_review.published_counts AS
SELECT c.*, first_publication.published_at
FROM attendance_v2_review.occurrence_counts c
JOIN attendance_v2_review.live_counts v USING
     (team_id, occurrence_id, target_count, answered_count, unanswered_count, planned_present_count)
JOIN attendance_v2_review.occurrence o ON (o.team_id, o.id) = (c.team_id, c.occurrence_id)
CROSS JOIN LATERAL (
  SELECT p.published_at FROM attendance_v2_review.publication_revision p
  WHERE (p.team_id, p.occurrence_id) = (c.team_id, c.occurrence_id)
  ORDER BY p.publication_revision LIMIT 1
) first_publication
WHERE o.state = 'published' AND o.revision > 0
  AND first_publication.published_at <= statement_timestamp() AND first_publication.published_at < o.starts_at;

-- One invocation, one transaction. The occurrence lock also serializes the
-- first response (no current row yet) and count changes by other participants.
CREATE FUNCTION attendance_v2_review.attendance_next_answer_commit(
  team_id uuid, occurrence_id uuid, participant_id uuid, generation bigint, expected_revision bigint,
  answer_status text, shared_note text, arrival_at timestamptz, departure_at timestamptz
) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE
  o attendance_v2_review.occurrence;
  t attendance_v2_review.occurrence_participant;
  old_answer attendance_v2_review.current_facts;
  published_at timestamptz;
  saved_at timestamptz;
  next_sequence bigint;
  next_revision bigint;
  was_answered boolean;
  planned_delta integer;
BEGIN
  SELECT * INTO o FROM attendance_v2_review.occurrence e
    WHERE (e.team_id, e.id) = ($1, $2) FOR UPDATE;
  IF NOT FOUND OR o.state <> 'published' OR o.revision < 1 THEN
    RETURN jsonb_build_object('state','rejected','message','回答できる開催回を確認してください。');
  END IF;
  SELECT * INTO t FROM attendance_v2_review.occurrence_participant p
    WHERE (p.team_id, p.occurrence_id, p.participant_id) = ($1, $2, $3) FOR UPDATE;
  IF NOT FOUND OR t.state <> 'active' THEN
    RETURN jsonb_build_object('state','rejected','message','対象者の開催回を確認してください。');
  END IF;
  PERFORM FROM attendance_v2_review.occurrence_counts c
    WHERE (c.team_id, c.occurrence_id) = ($1, $2) FOR UPDATE;
  PERFORM FROM attendance_v2_review.response_current a
    WHERE (a.team_id, a.occurrence_id, a.participant_id) = ($1, $2, $3) FOR UPDATE;
  PERFORM FROM attendance_v2_review.response_again r
    WHERE (r.team_id, r.occurrence_id, r.participant_id) = ($1, $2, $3) FOR UPDATE;
  SELECT c.published_at INTO STRICT published_at FROM attendance_v2_review.published_counts c
    WHERE (c.team_id, c.occurrence_id) = ($1, $2);
  SELECT * INTO STRICT old_answer FROM attendance_v2_review.current_facts f
    WHERE (f.team_id, f.occurrence_id, f.participant_id) = ($1, $2, $3) AND f.consistent;

  saved_at := clock_timestamp();
  IF saved_at < published_at OR saved_at < t.since_at OR saved_at >= o.starts_at THEN
    RETURN jsonb_build_object('state','rejected','message','開催回の回答受付期間外です。');
  END IF;
  IF ($4, $5) IS DISTINCT FROM (old_answer.generation, old_answer.response_revision) THEN
    RETURN jsonb_build_object('state','conflict');
  END IF;
  IF saved_at >= o.deadline_at AND NOT (
      o.late_policy = 'first-until-start' AND t.since_at >= o.deadline_at AND t.since_at > published_at
      AND NOT EXISTS (SELECT FROM attendance_v2_review.response_history h
        WHERE (h.team_id, h.occurrence_id, h.participant_id, h.generation) = ($1, $2, $3, $4))
  ) THEN
    RETURN jsonb_build_object('state','rejected','message','回答締切を過ぎています。');
  END IF;
  IF NOT attendance_v2_review.valid_response($6, $7, $8, $9)
     OR coalesce($8, $9) < o.starts_at OR coalesce($8, $9) > o.ends_at THEN
    RETURN jsonb_build_object('state','rejected','message','回答内容と開催時間内の予定時刻を確認してください。');
  END IF;
  IF NOT old_answer.awaiting_new_answer AND
      (old_answer.status, old_answer.shared_note, old_answer.arrival_at, old_answer.departure_at)
      IS NOT DISTINCT FROM ($6, $7, $8, $9) THEN
    RETURN jsonb_build_object('state','unchanged','revision',$5);
  END IF;

  next_revision := $5 + 1;
  SELECT coalesce(max(h.history_sequence), 0) + 1 INTO next_sequence
    FROM attendance_v2_review.response_history h
    WHERE (h.team_id, h.occurrence_id, h.participant_id) = ($1, $2, $3);
  IF $5 = 0 THEN
    INSERT INTO attendance_v2_review.response_current
      (team_id, occurrence_id, participant_id, generation, response_revision, status, updated_at, shared_note, arrival_at, departure_at)
      VALUES ($1, $2, $3, $4, next_revision, $6, saved_at, $7, $8, $9);
  ELSE
    UPDATE attendance_v2_review.response_current a
      SET response_revision = next_revision, status = $6, updated_at = saved_at,
          shared_note = $7, arrival_at = $8, departure_at = $9
      WHERE (a.team_id, a.occurrence_id, a.participant_id, a.generation, a.response_revision) = ($1, $2, $3, $4, $5);
    IF NOT FOUND THEN RETURN jsonb_build_object('state','conflict'); END IF;
  END IF;
  INSERT INTO attendance_v2_review.response_history
    (team_id, occurrence_id, participant_id, history_sequence, generation, response_revision,
     status, recorded_at, updated_at, reason, shared_note, arrival_at, departure_at)
    VALUES ($1, $2, $3, next_sequence, $4, next_revision, $6, saved_at, saved_at,
            CASE WHEN $5 = 0 THEN 'answer' ELSE 'change' END, $7, $8, $9);
  DELETE FROM attendance_v2_review.response_again r
    WHERE (r.team_id, r.occurrence_id, r.participant_id, r.generation) = ($1, $2, $3, $4);

  was_answered := old_answer.status IS NOT NULL AND NOT old_answer.awaiting_new_answer;
  planned_delta := ($6 <> 'absent')::int - (was_answered AND old_answer.status <> 'absent')::int;
  UPDATE attendance_v2_review.occurrence_counts c
    SET answered_count = c.answered_count + (NOT was_answered)::int,
        unanswered_count = c.unanswered_count - (NOT was_answered)::int,
        planned_present_count = c.planned_present_count + planned_delta
    WHERE (c.team_id, c.occurrence_id) = ($1, $2);
  IF NOT FOUND THEN RAISE EXCEPTION 'Missing aggregate update'; END IF;
  RETURN jsonb_build_object('state','applied','revision',next_revision);
END;
$$;
COMMIT;
