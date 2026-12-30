-- Review candidate only. Not placed in supabase/migrations; do not deploy.
-- Empty ordinary business model; no old rows imported or existing objects modified.
-- The new namespace remains a preparation target, not a product data source.
-- Production use requires separately approved protection and application integration.
BEGIN;
CREATE SCHEMA attendance_v2_review;

CREATE TABLE attendance_v2_review.team (
    id uuid PRIMARY KEY,
    name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 100),
    grade_enabled boolean NOT NULL DEFAULT false,
    default_audience text NOT NULL DEFAULT 'response-targets'
        CHECK (default_audience IN ('response-targets','team-all')),
    default_late_policy text NOT NULL DEFAULT 'first-until-start'
        CHECK (default_late_policy IN ('first-until-start','strict')),
    revision bigint NOT NULL DEFAULT 0 CHECK (revision >= 0)
);
CREATE TABLE attendance_v2_review.participant (
    team_id uuid NOT NULL REFERENCES attendance_v2_review.team(id),
    id uuid NOT NULL,
    name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 100),
    date_of_birth date,
    PRIMARY KEY (team_id,id)
);
CREATE TABLE attendance_v2_review.enrollment (
    team_id uuid NOT NULL, participant_id uuid NOT NULL,
    from_date date NOT NULL, until_date date,
    PRIMARY KEY (team_id,participant_id,from_date),
    FOREIGN KEY (team_id,participant_id) REFERENCES attendance_v2_review.participant(team_id,id),
    CHECK (until_date IS NULL OR until_date > from_date)
);
CREATE TABLE attendance_v2_review.grade_policy_version (
    team_id uuid NOT NULL REFERENCES attendance_v2_review.team(id),
    version bigint NOT NULL CHECK (version > 0),
    applied_from_date date NOT NULL,
    grade_enabled boolean NOT NULL,
    grade_definitions jsonb NOT NULL CHECK (jsonb_typeof(grade_definitions) = 'array'),
    PRIMARY KEY (team_id,version), UNIQUE (team_id,applied_from_date)
);
CREATE TABLE attendance_v2_review.participant_grade_anchor (
    team_id uuid NOT NULL, participant_id uuid NOT NULL,
    effective_from date NOT NULL, base_year integer NOT NULL,
    grade integer NOT NULL CHECK (grade > 0),
    PRIMARY KEY (team_id,participant_id,effective_from),
    FOREIGN KEY (team_id,participant_id) REFERENCES attendance_v2_review.participant(team_id,id)
);
CREATE TABLE attendance_v2_review.group_category (
    team_id uuid NOT NULL REFERENCES attendance_v2_review.team(id), id uuid NOT NULL,
    name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 100),
    archived_at timestamptz,
    PRIMARY KEY (team_id,id)
);
CREATE TABLE attendance_v2_review.activity_group (
    team_id uuid NOT NULL REFERENCES attendance_v2_review.team(id), id uuid NOT NULL,
    name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 100),
    category_id uuid, archived_at timestamptz,
    PRIMARY KEY (team_id,id),
    FOREIGN KEY (team_id,category_id) REFERENCES attendance_v2_review.group_category(team_id,id)
);
CREATE TABLE attendance_v2_review.group_membership_period (
    team_id uuid NOT NULL, participant_id uuid NOT NULL, group_id uuid NOT NULL,
    from_date date NOT NULL, until_date date,
    PRIMARY KEY (team_id,participant_id,group_id,from_date),
    FOREIGN KEY (team_id,participant_id) REFERENCES attendance_v2_review.participant(team_id,id),
    FOREIGN KEY (team_id,group_id) REFERENCES attendance_v2_review.activity_group(team_id,id),
    CHECK (until_date IS NULL OR until_date > from_date)
);
CREATE TABLE attendance_v2_review.event_series (
    team_id uuid NOT NULL REFERENCES attendance_v2_review.team(id), id uuid NOT NULL,
    label text,
    PRIMARY KEY (team_id,id)
);
CREATE TABLE attendance_v2_review.occurrence (
    team_id uuid NOT NULL REFERENCES attendance_v2_review.team(id), id uuid NOT NULL,
    series_id uuid,
    title text NOT NULL,
    starts_at timestamptz NOT NULL, ends_at timestamptz, meeting_at timestamptz,
    location text, deadline_at timestamptz, capacity integer,
    state text NOT NULL CHECK (state IN ('draft','published','cancelled','finalized')),
    late_policy text NOT NULL CHECK (late_policy IN ('first-until-start','strict')),
    target_mode text NOT NULL CHECK (target_mode IN ('dynamic','fixed')),
    revision bigint NOT NULL DEFAULT 0 CHECK (revision >= 0),
    PRIMARY KEY (team_id,id),
    FOREIGN KEY (team_id,series_id) REFERENCES attendance_v2_review.event_series(team_id,id),
    CHECK (state IN ('draft','cancelled') OR char_length(btrim(title)) > 0),
    CHECK (ends_at IS NULL OR ends_at > starts_at),
    CHECK (meeting_at IS NULL OR meeting_at <= starts_at),
    CHECK (deadline_at IS NULL OR deadline_at <= starts_at),
    CHECK (capacity IS NULL OR (capacity >= 1 AND target_mode = 'fixed'))
);
CREATE TABLE attendance_v2_review.target_plan_version (
    team_id uuid NOT NULL, occurrence_id uuid NOT NULL,
    plan_revision bigint NOT NULL CHECK (plan_revision > 0),
    mode text NOT NULL CHECK (mode IN ('unselected','all','conditions','fixed')),
    target_mode text NOT NULL CHECK (target_mode IN ('dynamic','fixed')),
    created_at timestamptz NOT NULL,
    PRIMARY KEY (team_id,occurrence_id,plan_revision),
    FOREIGN KEY (team_id,occurrence_id) REFERENCES attendance_v2_review.occurrence(team_id,id),
    CHECK (mode <> 'fixed' OR target_mode = 'fixed')
);
CREATE TABLE attendance_v2_review.target_condition (
    team_id uuid NOT NULL, occurrence_id uuid NOT NULL, plan_revision bigint NOT NULL,
    condition_no integer NOT NULL CHECK (condition_no >= 0),
    PRIMARY KEY (team_id,occurrence_id,plan_revision,condition_no),
    FOREIGN KEY (team_id,occurrence_id,plan_revision)
      REFERENCES attendance_v2_review.target_plan_version(team_id,occurrence_id,plan_revision)
);
CREATE TABLE attendance_v2_review.condition_grade (
    team_id uuid NOT NULL, occurrence_id uuid NOT NULL, plan_revision bigint NOT NULL,
    condition_no integer NOT NULL, grade integer NOT NULL CHECK (grade > 0),
    PRIMARY KEY (team_id,occurrence_id,plan_revision,condition_no,grade),
    FOREIGN KEY (team_id,occurrence_id,plan_revision,condition_no)
      REFERENCES attendance_v2_review.target_condition(team_id,occurrence_id,plan_revision,condition_no)
);
CREATE TABLE attendance_v2_review.condition_group (
    team_id uuid NOT NULL, occurrence_id uuid NOT NULL, plan_revision bigint NOT NULL,
    condition_no integer NOT NULL, group_id uuid NOT NULL,
    PRIMARY KEY (team_id,occurrence_id,plan_revision,condition_no,group_id),
    FOREIGN KEY (team_id,occurrence_id,plan_revision,condition_no)
      REFERENCES attendance_v2_review.target_condition(team_id,occurrence_id,plan_revision,condition_no),
    FOREIGN KEY (team_id,group_id) REFERENCES attendance_v2_review.activity_group(team_id,id)
);
CREATE TABLE attendance_v2_review.target_explicit_participant (
    team_id uuid NOT NULL, occurrence_id uuid NOT NULL, plan_revision bigint NOT NULL,
    participant_id uuid NOT NULL,
    PRIMARY KEY (team_id,occurrence_id,plan_revision,participant_id),
    FOREIGN KEY (team_id,occurrence_id,plan_revision)
      REFERENCES attendance_v2_review.target_plan_version(team_id,occurrence_id,plan_revision),
    FOREIGN KEY (team_id,participant_id) REFERENCES attendance_v2_review.participant(team_id,id)
);
CREATE TABLE attendance_v2_review.publication_revision (
    team_id uuid NOT NULL, occurrence_id uuid NOT NULL,
    publication_revision bigint NOT NULL CHECK (publication_revision > 0),
    plan_revision bigint NOT NULL, published_at timestamptz NOT NULL,
    audience text NOT NULL CHECK (audience IN ('response-targets','team-all')),
    title text NOT NULL CHECK (char_length(btrim(title)) > 0),
    starts_at timestamptz NOT NULL, ends_at timestamptz, location text,
    PRIMARY KEY (team_id,occurrence_id,publication_revision),
    FOREIGN KEY (team_id,occurrence_id,plan_revision)
      REFERENCES attendance_v2_review.target_plan_version(team_id,occurrence_id,plan_revision),
    CHECK (ends_at IS NULL OR ends_at > starts_at)
);
CREATE TABLE attendance_v2_review.occurrence_participant (
    team_id uuid NOT NULL, occurrence_id uuid NOT NULL, participant_id uuid NOT NULL,
    generation bigint NOT NULL CHECK (generation > 0),
    since_at timestamptz NOT NULL,
    state text NOT NULL CHECK (state IN ('active','excluded')),
    PRIMARY KEY (team_id,occurrence_id,participant_id),
    FOREIGN KEY (team_id,occurrence_id) REFERENCES attendance_v2_review.occurrence(team_id,id),
    FOREIGN KEY (team_id,participant_id) REFERENCES attendance_v2_review.participant(team_id,id)
);
CREATE TABLE attendance_v2_review.target_membership_revision (
    team_id uuid NOT NULL, occurrence_id uuid NOT NULL, participant_id uuid NOT NULL,
    history_sequence bigint NOT NULL CHECK (history_sequence > 0),
    generation bigint NOT NULL CHECK (generation > 0),
    state text NOT NULL CHECK (state IN ('active','excluded')),
    recorded_at timestamptz NOT NULL,
    reason text NOT NULL CHECK (reason IN ('included','excluded','finalized','correction')),
    participant_name text NOT NULL, grade integer,
    groups_snapshot jsonb NOT NULL CHECK (jsonb_typeof(groups_snapshot) = 'array'),
    PRIMARY KEY (team_id,occurrence_id,participant_id,history_sequence),
    FOREIGN KEY (team_id,occurrence_id,participant_id)
      REFERENCES attendance_v2_review.occurrence_participant(team_id,occurrence_id,participant_id)
);
CREATE TABLE attendance_v2_review.response_current (
    team_id uuid NOT NULL, occurrence_id uuid NOT NULL, participant_id uuid NOT NULL,
    generation bigint NOT NULL CHECK (generation > 0),
    response_revision bigint NOT NULL CHECK (response_revision > 0),
    status text NOT NULL CHECK (status IN ('present','absent','late','early-leave')),
    updated_at timestamptz NOT NULL, arrival_at timestamptz, departure_at timestamptz,
    PRIMARY KEY (team_id,occurrence_id,participant_id),
    FOREIGN KEY (team_id,occurrence_id,participant_id)
      REFERENCES attendance_v2_review.occurrence_participant(team_id,occurrence_id,participant_id)
);
CREATE TABLE attendance_v2_review.response_history (
    team_id uuid NOT NULL, occurrence_id uuid NOT NULL, participant_id uuid NOT NULL,
    history_sequence bigint NOT NULL CHECK (history_sequence > 0),
    generation bigint NOT NULL CHECK (generation > 0),
    response_revision bigint NOT NULL CHECK (response_revision > 0),
    status text NOT NULL CHECK (status IN ('present','absent','late','early-leave')),
    recorded_at timestamptz NOT NULL, updated_at timestamptz NOT NULL,
    reason text NOT NULL CHECK (reason IN ('answer','change','excluded','correction')),
    arrival_at timestamptz, departure_at timestamptz,
    PRIMARY KEY (team_id,occurrence_id,participant_id,history_sequence),
    FOREIGN KEY (team_id,occurrence_id,participant_id)
      REFERENCES attendance_v2_review.occurrence_participant(team_id,occurrence_id,participant_id)
);
CREATE TABLE attendance_v2_review.occurrence_record_revision (
    team_id uuid NOT NULL, occurrence_id uuid NOT NULL,
    record_revision bigint NOT NULL CHECK (record_revision > 0),
    recorded_at timestamptz NOT NULL,
    reason text NOT NULL CHECK (reason IN ('finalized','correction')),
    PRIMARY KEY (team_id,occurrence_id,record_revision),
    FOREIGN KEY (team_id,occurrence_id) REFERENCES attendance_v2_review.occurrence(team_id,id)
);
CREATE TABLE attendance_v2_review.record_participant (
    team_id uuid NOT NULL, occurrence_id uuid NOT NULL, record_revision bigint NOT NULL,
    participant_id uuid NOT NULL, target_history_sequence bigint NOT NULL,
    answer_history_sequence bigint,
    PRIMARY KEY (team_id,occurrence_id,record_revision,participant_id),
    FOREIGN KEY (team_id,occurrence_id,record_revision)
      REFERENCES attendance_v2_review.occurrence_record_revision(team_id,occurrence_id,record_revision),
    FOREIGN KEY (team_id,occurrence_id,participant_id,target_history_sequence)
      REFERENCES attendance_v2_review.target_membership_revision(team_id,occurrence_id,participant_id,history_sequence),
    FOREIGN KEY (team_id,occurrence_id,participant_id,answer_history_sequence)
      REFERENCES attendance_v2_review.response_history(team_id,occurrence_id,participant_id,history_sequence)
);
CREATE TABLE attendance_v2_review.response_again (
    team_id uuid NOT NULL, occurrence_id uuid NOT NULL, participant_id uuid NOT NULL,
    generation bigint NOT NULL CHECK (generation > 0), requested_at timestamptz NOT NULL,
    PRIMARY KEY (team_id,occurrence_id,participant_id),
    FOREIGN KEY (team_id,occurrence_id,participant_id)
      REFERENCES attendance_v2_review.occurrence_participant(team_id,occurrence_id,participant_id)
);

CREATE INDEX participant_by_name ON attendance_v2_review.participant (team_id,name,id);
CREATE INDEX membership_by_group ON attendance_v2_review.group_membership_period (team_id,group_id,from_date,participant_id);
CREATE INDEX group_by_category ON attendance_v2_review.activity_group (team_id,category_id,name,id);
CREATE INDEX occurrence_by_date ON attendance_v2_review.occurrence (team_id,starts_at,id);
CREATE INDEX occurrence_by_state_date ON attendance_v2_review.occurrence (team_id,state,starts_at,id);
CREATE INDEX target_by_occurrence ON attendance_v2_review.occurrence_participant (team_id,occurrence_id,state,participant_id);
CREATE INDEX target_by_participant ON attendance_v2_review.occurrence_participant (team_id,participant_id,occurrence_id);
CREATE INDEX condition_group_lookup ON attendance_v2_review.condition_group (team_id,group_id,occurrence_id,plan_revision);
CREATE INDEX explicit_participant_lookup ON attendance_v2_review.target_explicit_participant (team_id,participant_id,occurrence_id,plan_revision);
COMMIT;
