-- Isolated synthetic fixtures only. Requires the review schema, shared notes,
-- published_counts and current_facts. No product routes use this file.
BEGIN;

CREATE TYPE attendance_v2_review.roster_read_row AS (
    participant_id uuid, name text, date_of_birth date, grade integer, group_ids uuid[]
);
CREATE TYPE attendance_v2_review.schedule_read_row AS (
    occurrence_id uuid, title text, starts_at timestamptz, ends_at timestamptz,
    target_count integer, answered_count integer, unanswered_count integer, planned_present_count integer
);
CREATE TYPE attendance_v2_review.answer_read_row AS (
    occurrence_id uuid, participant_id uuid, generation bigint, response_revision bigint,
    status text, awaiting_new_answer boolean, shared_note text, arrival_at timestamptz, departure_at timestamptz
);

CREATE FUNCTION attendance_v2_review.attendance_next_roster_read(
    team_id uuid, on_date date, after_participant_id uuid, page_limit integer
) RETURNS SETOF attendance_v2_review.roster_read_row
LANGUAGE plpgsql STABLE AS $roster$
DECLARE
    team_grades boolean;
    dated_grades boolean;
    school_year integer;
    person record;
BEGIN
    IF on_date IS NULL OR NOT isfinite(on_date) OR page_limit IS NULL OR page_limit < 1 THEN
        RAISE EXCEPTION 'Invalid roster date or page size';
    END IF;
    SELECT t.grade_enabled, (
        SELECT v.grade_enabled FROM attendance_v2_review.grade_policy_version v
        WHERE v.team_id = t.id AND v.applied_from_date <= on_date
        ORDER BY v.applied_from_date DESC LIMIT 1
    ) INTO team_grades, dated_grades
    FROM attendance_v2_review.team t WHERE t.id = $1;
    IF NOT FOUND OR (team_grades AND dated_grades IS NULL) THEN
        RAISE EXCEPTION 'Missing dated team settings';
    END IF;
    IF after_participant_id IS NOT NULL AND (
        SELECT count(*) FROM attendance_v2_review.enrollment e
        WHERE e.team_id = $1 AND e.participant_id = after_participant_id
          AND e.from_date <= on_date AND (e.until_date IS NULL OR on_date < e.until_date)
    ) <> 1 THEN
        RAISE EXCEPTION 'Invalid roster cursor';
    END IF;

    -- Japan's school year changes April 1. The birth cohort changes April 2.
    school_year := extract(year FROM on_date - interval '3 months')::integer;
    FOR person IN
        WITH page AS (
            SELECT e.participant_id, count(*) AS active_periods
            FROM attendance_v2_review.enrollment e
            WHERE e.team_id = $1 AND (after_participant_id IS NULL OR e.participant_id > after_participant_id)
              AND e.from_date <= on_date AND (e.until_date IS NULL OR on_date < e.until_date)
            GROUP BY e.participant_id ORDER BY e.participant_id LIMIT least(page_limit, 51)
        )
        SELECT p.id, p.name, p.date_of_birth, page.active_periods, groups.group_ids, groups.overlap,
               CASE WHEN dated_grades THEN
                   CASE WHEN p.date_of_birth IS NOT NULL
                        THEN school_year - extract(year FROM (p.date_of_birth - 1) - interval '3 months')::integer - 6
                        ELSE anchor.grade + school_year - anchor.base_year END
               END AS grade
        FROM page
        JOIN attendance_v2_review.participant p ON p.team_id = $1 AND p.id = page.participant_id
        LEFT JOIN LATERAL (
            SELECT a.grade, a.base_year FROM attendance_v2_review.participant_grade_anchor a
            WHERE a.team_id = p.team_id AND a.participant_id = p.id AND a.effective_from <= on_date
            ORDER BY a.effective_from DESC LIMIT 1
        ) anchor ON dated_grades AND p.date_of_birth IS NULL
        CROSS JOIN LATERAL (
            SELECT coalesce(array_agg(m.group_id ORDER BY m.group_id), ARRAY[]::uuid[]) AS group_ids,
                   count(*) <> count(DISTINCT m.group_id) AS overlap
            FROM attendance_v2_review.group_membership_period m
            JOIN attendance_v2_review.activity_group g ON g.team_id = m.team_id AND g.id = m.group_id
            WHERE m.team_id = p.team_id AND m.participant_id = p.id
              AND m.from_date <= on_date AND (m.until_date IS NULL OR on_date < m.until_date)
              AND (g.archived_at IS NULL OR on_date < (g.archived_at AT TIME ZONE 'Asia/Tokyo')::date)
        ) groups
        ORDER BY p.id
    LOOP
        IF person.active_periods <> 1 OR person.overlap THEN
            RAISE EXCEPTION 'Overlapping enrollment or group membership periods';
        END IF;
        RETURN NEXT (person.id, person.name, person.date_of_birth,
                     CASE WHEN person.grade > 0 THEN person.grade END, person.group_ids)
            ::attendance_v2_review.roster_read_row;
    END LOOP;
END;
$roster$;

CREATE FUNCTION attendance_v2_review.attendance_next_schedule_read(
    team_id uuid, from_time timestamptz, until_time timestamptz, after_occurrence_id uuid, page_limit integer
) RETURNS SETOF attendance_v2_review.schedule_read_row
LANGUAGE plpgsql STABLE AS $schedule$
DECLARE
    cursor_start timestamptz;
    item record;
BEGIN
    IF $1 IS NULL OR from_time IS NULL OR until_time IS NULL OR NOT isfinite(from_time)
       OR NOT isfinite(until_time) OR from_time >= until_time OR page_limit IS NULL OR page_limit < 1 THEN
        RAISE EXCEPTION 'Invalid schedule interval or page size';
    END IF;
    IF after_occurrence_id IS NOT NULL THEN
        SELECT o.starts_at INTO cursor_start FROM attendance_v2_review.occurrence o
        WHERE o.team_id = $1 AND o.id = after_occurrence_id AND o.state IN ('published', 'finalized')
          AND o.starts_at >= from_time AND o.starts_at < until_time;
        IF NOT FOUND THEN RAISE EXCEPTION 'Invalid schedule cursor'; END IF;
    END IF;

    FOR item IN
        WITH page AS (
            SELECT o.team_id, o.id, o.title, o.starts_at, o.ends_at, o.state
            FROM attendance_v2_review.occurrence o
            WHERE o.team_id = $1 AND o.state IN ('published', 'finalized')
              AND o.starts_at >= from_time AND o.starts_at < until_time
              AND (after_occurrence_id IS NULL OR (o.starts_at, o.id) > (cursor_start, after_occurrence_id))
            ORDER BY o.starts_at, o.id LIMIT least(page_limit, 51)
        )
        SELECT p.*, count(*) OVER (PARTITION BY p.id) AS copies, latest.record_revision, frozen.invalid,
               CASE p.state WHEN 'published' THEN c.target_count ELSE frozen.targets END AS targets,
               CASE p.state WHEN 'published' THEN c.answered_count ELSE frozen.answered END AS answered,
               CASE p.state WHEN 'published' THEN c.unanswered_count ELSE frozen.targets - frozen.answered END AS unanswered,
               CASE p.state WHEN 'published' THEN c.planned_present_count ELSE frozen.planned END AS planned
        FROM page p
        LEFT JOIN attendance_v2_review.published_counts c
          ON p.state = 'published' AND c.team_id = p.team_id AND c.occurrence_id = p.id
        LEFT JOIN LATERAL (
            SELECT r.record_revision FROM attendance_v2_review.occurrence_record_revision r
            WHERE p.state = 'finalized' AND r.team_id = p.team_id AND r.occurrence_id = p.id
            ORDER BY r.record_revision DESC LIMIT 1
        ) latest ON true
        -- Only the references of the selected record contribute, even if newer
        -- answers or a different enrollment now exist for those participants.
        CROSS JOIN LATERAL (
            SELECT count(*)::integer AS targets, count(a.status)::integer AS answered,
                   (count(*) FILTER (WHERE a.status IN ('present', 'late', 'early-leave')))::integer AS planned,
                   bool_or(t.state IS DISTINCT FROM 'active' OR
                       (rp.answer_history_sequence IS NOT NULL AND
                        (a.generation IS DISTINCT FROM t.generation OR a.reason = 'excluded'))) AS invalid
            FROM attendance_v2_review.record_participant rp
            LEFT JOIN attendance_v2_review.target_membership_revision t
              ON t.team_id = rp.team_id AND t.occurrence_id = rp.occurrence_id
             AND t.participant_id = rp.participant_id AND t.history_sequence = rp.target_history_sequence
            LEFT JOIN attendance_v2_review.response_history a
              ON a.team_id = rp.team_id AND a.occurrence_id = rp.occurrence_id
             AND a.participant_id = rp.participant_id AND a.history_sequence = rp.answer_history_sequence
            WHERE rp.team_id = p.team_id AND rp.occurrence_id = p.id AND rp.record_revision = latest.record_revision
        ) frozen
        ORDER BY p.starts_at, p.id
    LOOP
        IF item.copies <> 1 OR item.invalid OR (item.state = 'finalized' AND item.record_revision IS NULL)
           OR item.targets IS NULL OR item.answered IS NULL OR item.unanswered IS NULL OR item.planned IS NULL
           OR item.answered < 0 OR item.unanswered < 0 OR item.planned < 0
           OR item.targets <> item.answered + item.unanswered OR item.planned > item.answered THEN
            RAISE EXCEPTION 'Missing or inconsistent schedule totals or historical references';
        END IF;
        RETURN NEXT (item.id, item.title, item.starts_at, item.ends_at,
                     item.targets, item.answered, item.unanswered, item.planned)
            ::attendance_v2_review.schedule_read_row;
    END LOOP;
END;
$schedule$;

CREATE FUNCTION attendance_v2_review.attendance_next_answer_read(
    team_id uuid, occurrence_id uuid, participant_id uuid
) RETURNS SETOF attendance_v2_review.answer_read_row
LANGUAGE plpgsql STABLE AS $answer$
DECLARE
    phase text;
    version_no bigint;
    answer record;
BEGIN
    SELECT o.state INTO phase FROM attendance_v2_review.occurrence o
    WHERE o.team_id = $1 AND o.id = $2;
    IF phase = 'published' THEN
        RETURN QUERY SELECT $2, $3, c.generation, c.response_revision, c.status,
                            c.awaiting_new_answer, c.shared_note, c.arrival_at, c.departure_at
                     FROM attendance_v2_review.current_facts c
                     JOIN attendance_v2_review.published_counts p
                       ON (p.team_id, p.occurrence_id) = (c.team_id, c.occurrence_id)
                     WHERE (c.team_id, c.occurrence_id, c.participant_id) = ($1, $2, $3)
                       AND c.state = 'active' AND c.consistent;
        RETURN;
    END IF;
    IF phase IS DISTINCT FROM 'finalized' THEN RETURN; END IF;

    SELECT r.record_revision INTO version_no FROM attendance_v2_review.occurrence_record_revision r
    WHERE r.team_id = $1 AND r.occurrence_id = $2 ORDER BY r.record_revision DESC LIMIT 1;
    IF NOT FOUND THEN RAISE EXCEPTION 'Missing finalized record'; END IF;
    SELECT rp.answer_history_sequence, t.state, t.generation, a.generation AS answer_generation,
           a.response_revision, a.status, a.reason, a.shared_note, a.arrival_at, a.departure_at
    INTO answer
    FROM attendance_v2_review.record_participant rp
    LEFT JOIN attendance_v2_review.target_membership_revision t
      ON t.team_id = rp.team_id AND t.occurrence_id = rp.occurrence_id
     AND t.participant_id = rp.participant_id AND t.history_sequence = rp.target_history_sequence
    LEFT JOIN attendance_v2_review.response_history a
      ON a.team_id = rp.team_id AND a.occurrence_id = rp.occurrence_id
     AND a.participant_id = rp.participant_id AND a.history_sequence = rp.answer_history_sequence
    WHERE rp.team_id = $1 AND rp.occurrence_id = $2 AND rp.record_revision = version_no AND rp.participant_id = $3;
    -- A missing participant is not an unanswered participant.
    IF NOT FOUND THEN RETURN; END IF;
    IF answer.state IS DISTINCT FROM 'active' OR (answer.answer_history_sequence IS NOT NULL AND
       (answer.answer_generation IS DISTINCT FROM answer.generation OR answer.reason = 'excluded')) THEN
        RAISE EXCEPTION 'Inconsistent finalized answer references';
    END IF;
    RETURN NEXT ($2, $3, answer.generation, coalesce(answer.response_revision, 0::bigint), answer.status,
                 false, answer.shared_note, answer.arrival_at, answer.departure_at)
        ::attendance_v2_review.answer_read_row;
END;
$answer$;

COMMIT;
