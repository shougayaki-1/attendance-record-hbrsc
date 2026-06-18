-- iOS ネイティブ版のメンバー/グループ管理を可能にする RPC 群。
-- iOS は Next.js Server Actions を呼べないため、Web 側 src/actions/member-actions.ts の
-- 横断的ロジック（claim_code/招待生成・卒業年計算・グループ自動同期・role 伝播・カスケード削除）
-- を SECURITY DEFINER 関数として PostgreSQL 側へ移植する。
--
-- 防御方針は get_attendance_summary と同じ:
--   先頭で get_user_role_in_team(p_team_id) を検証し、owner/admin 以外は例外を投げる。

-- =====================================================================
-- 内部ヘルパー（src/lib/grade-logic.ts の SQL 版）
-- =====================================================================

-- 現在の年度（会計年度開始月日を考慮、JST 基準）
CREATE OR REPLACE FUNCTION "public"."_app_current_fiscal_year"(p_month integer, p_day integer)
RETURNS integer
    LANGUAGE "plpgsql" IMMUTABLE
    AS $$
DECLARE
  v_now timestamp := (now() AT TIME ZONE 'Asia/Tokyo');
  v_year integer := extract(year from v_now)::integer;
  v_mon integer := extract(month from v_now)::integer;
  v_d integer := extract(day from v_now)::integer;
BEGIN
  IF v_mon < p_month OR (v_mon = p_month AND v_d < p_day) THEN
    RETURN v_year - 1;
  END IF;
  RETURN v_year;
END;
$$;
ALTER FUNCTION "public"."_app_current_fiscal_year"(integer, integer) OWNER TO "postgres";

-- 生年月日から卒業年度を算出（calculateGraduationYearFromDob と同等）
CREATE OR REPLACE FUNCTION "public"."_app_grad_year_from_dob"(
  p_dob date, p_base_age integer, p_month integer, p_day integer
)
RETURNS integer
    LANGUAGE "plpgsql" IMMUTABLE
    AS $$
DECLARE
  v_year integer;
  v_mon integer;
  v_d integer;
  v_birth_fy integer;
BEGIN
  IF p_dob IS NULL THEN
    RETURN NULL;
  END IF;
  v_year := extract(year from p_dob)::integer;
  v_mon := extract(month from p_dob)::integer;
  v_d := extract(day from p_dob)::integer;
  v_birth_fy := v_year;
  IF v_mon < p_month OR (v_mon = p_month AND v_d < p_day) THEN
    v_birth_fy := v_year - 1;
  END IF;
  RETURN v_birth_fy + p_base_age;
END;
$$;
ALTER FUNCTION "public"."_app_grad_year_from_dob"(date, integer, integer, integer) OWNER TO "postgres";

-- デフォルトグループ（選手・スタッフ）を保証（ensureDefaultGroups と同等）
CREATE OR REPLACE FUNCTION "public"."_app_ensure_default_groups"(p_team_id uuid)
RETURNS void
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM groups WHERE team_id = p_team_id AND name = '選手') THEN
    INSERT INTO groups (team_id, name) VALUES (p_team_id, '選手');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM groups WHERE team_id = p_team_id AND name = 'スタッフ') THEN
    INSERT INTO groups (team_id, name) VALUES (p_team_id, 'スタッフ');
  END IF;
END;
$$;
ALTER FUNCTION "public"."_app_ensure_default_groups"(uuid) OWNER TO "postgres";

-- メンバー1人のグループ自動同期（syncMemberGroups と同等）
-- 手動割当グループは保持しつつ、role/学年に応じた自動グループと親グループを再計算する。
CREATE OR REPLACE FUNCTION "public"."_app_sync_member_groups"(p_team_id uuid, p_member_id uuid)
RETURNS void
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  v_role text;
  v_grad integer;
  v_fmonth integer;
  v_fday integer;
  v_current_fy integer;
  v_offset integer;
  v_player_id uuid;
  v_staff_id uuid;
  v_next uuid[] := '{}';
  v_added boolean := true;
  g record;
BEGIN
  SELECT role, graduation_year INTO v_role, v_grad
    FROM members WHERE id = p_member_id;
  IF NOT FOUND THEN RETURN; END IF;

  SELECT COALESCE(fiscal_year_start_month, 4), COALESCE(fiscal_year_start_day, 1)
    INTO v_fmonth, v_fday FROM teams WHERE id = p_team_id;

  SELECT id INTO v_player_id FROM groups WHERE team_id = p_team_id AND name = '選手' LIMIT 1;
  SELECT id INTO v_staff_id FROM groups WHERE team_id = p_team_id AND name = 'スタッフ' LIMIT 1;

  -- 1. 既存所属のうち「自動グループ（選手/スタッフ・学年オフセット指定あり）」以外は保持
  SELECT COALESCE(array_agg(gm.group_id), '{}') INTO v_next
  FROM group_members gm
  JOIN groups gr ON gr.id = gm.group_id
  WHERE gm.member_id = p_member_id
    AND gr.name NOT IN ('選手', 'スタッフ')
    AND COALESCE(array_length(gr.target_grad_offsets, 1), 0) = 0;

  -- 2. role に応じた自動グループ
  v_role := COALESCE(v_role, 'general');
  IF v_role = 'general' THEN
    IF v_player_id IS NOT NULL AND NOT (v_player_id = ANY(v_next)) THEN
      v_next := array_append(v_next, v_player_id);
    END IF;
  ELSE
    IF v_staff_id IS NOT NULL AND NOT (v_staff_id = ANY(v_next)) THEN
      v_next := array_append(v_next, v_staff_id);
    END IF;
  END IF;

  -- 3. 学年オフセット一致グループ
  IF v_grad IS NOT NULL THEN
    v_current_fy := public._app_current_fiscal_year(v_fmonth, v_fday);
    v_offset := v_grad - v_current_fy;
    FOR g IN SELECT id, target_grad_offsets FROM groups WHERE team_id = p_team_id LOOP
      IF g.target_grad_offsets IS NOT NULL AND v_offset = ANY(g.target_grad_offsets)
         AND NOT (g.id = ANY(v_next)) THEN
        v_next := array_append(v_next, g.id);
      END IF;
    END LOOP;
  END IF;

  -- 4. 親グループを再帰的に追加
  WHILE v_added LOOP
    v_added := false;
    FOR g IN
      SELECT gr.parent_group_id AS pid
      FROM groups gr
      WHERE gr.id = ANY(v_next)
        AND gr.parent_group_id IS NOT NULL
        AND NOT (gr.parent_group_id = ANY(v_next))
    LOOP
      v_next := array_append(v_next, g.pid);
      v_added := true;
    END LOOP;
  END LOOP;

  -- 5. 入れ替え
  DELETE FROM group_members WHERE member_id = p_member_id;
  IF array_length(v_next, 1) > 0 THEN
    INSERT INTO group_members (member_id, group_id)
    SELECT p_member_id, unnest(v_next);
  END IF;
END;
$$;
ALTER FUNCTION "public"."_app_sync_member_groups"(uuid, uuid) OWNER TO "postgres";

-- 手動割当グループの保存（saveManualGroups と同等）
CREATE OR REPLACE FUNCTION "public"."_app_save_manual_groups"(p_member_id uuid, p_group_ids uuid[])
RETURNS void
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  DELETE FROM group_members WHERE member_id = p_member_id;
  IF array_length(p_group_ids, 1) > 0 THEN
    INSERT INTO group_members (member_id, group_id)
    SELECT p_member_id, unnest(p_group_ids);
  END IF;
END;
$$;
ALTER FUNCTION "public"."_app_save_manual_groups"(uuid, uuid[]) OWNER TO "postgres";

-- 権限ガード（owner/admin のみ）
CREATE OR REPLACE FUNCTION "public"."_app_require_member_admin"(p_team_id uuid)
RETURNS void
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  IF public.get_user_role_in_team(p_team_id) NOT IN ('owner', 'admin') THEN
    RAISE EXCEPTION 'メンバーを管理する権限がありません';
  END IF;
END;
$$;
ALTER FUNCTION "public"."_app_require_member_admin"(uuid) OWNER TO "postgres";

-- =====================================================================
-- 公開 RPC: メンバー追加（addMemberSimple と同等）
-- =====================================================================
CREATE OR REPLACE FUNCTION "public"."admin_add_member"(
  p_team_id uuid,
  p_name text,
  p_birthday date DEFAULT NULL,
  p_role text DEFAULT 'general',
  p_email text DEFAULT NULL,
  p_group_ids uuid[] DEFAULT '{}',
  p_expires_in text DEFAULT 'forever'
)
RETURNS jsonb
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  v_category text;
  v_fmonth integer;
  v_fday integer;
  v_base_age integer;
  v_birth_month integer := 4;
  v_grad integer;
  v_claim_code text;
  v_member_id uuid;
  v_expires_at timestamptz;
  v_existing record;
  v_roles text[] := ARRAY['general','coach','manager','admin'];
  v_final_role text;
  v_tries integer := 0;
BEGIN
  PERFORM public._app_require_member_admin(p_team_id);

  IF p_name IS NULL OR length(trim(p_name)) = 0 THEN
    RAISE EXCEPTION '名前を入力してください';
  END IF;

  SELECT category::text, COALESCE(fiscal_year_start_month, 4), COALESCE(fiscal_year_start_day, 1),
         COALESCE(base_graduation_age, 12)
    INTO v_category, v_fmonth, v_fday, v_base_age
  FROM teams WHERE id = p_team_id;

  IF p_birthday IS NOT NULL THEN
    v_birth_month := extract(month from p_birthday)::integer;
    IF v_category = 'school' THEN
      v_grad := public._app_grad_year_from_dob(p_birthday, v_base_age, v_fmonth, v_fday);
    END IF;
  END IF;

  -- claim_code は UNIQUE 衝突を最大3回までリトライ
  LOOP
    v_tries := v_tries + 1;
    v_claim_code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    BEGIN
      INSERT INTO members (team_id, name, birth_month, birthday, graduation_year, claim_code, role, email)
      VALUES (p_team_id, trim(p_name), v_birth_month, p_birthday, v_grad, v_claim_code,
              COALESCE(p_role, 'general'), NULLIF(p_email, ''))
      RETURNING id INTO v_member_id;
      EXIT;
    EXCEPTION WHEN unique_violation THEN
      IF v_tries >= 3 THEN RAISE EXCEPTION 'コード生成に失敗しました'; END IF;
    END;
  END LOOP;

  -- グループ割当 + 自動同期
  IF array_length(p_group_ids, 1) > 0 THEN
    PERFORM public._app_save_manual_groups(v_member_id, p_group_ids);
  END IF;
  PERFORM public._app_ensure_default_groups(p_team_id);
  PERFORM public._app_sync_member_groups(p_team_id, v_member_id);

  -- 招待（Code + PIN）作成 / マージ
  IF p_expires_in = 'forever' THEN
    v_expires_at := now() + interval '100 years';
  ELSE
    v_expires_at := now() + (p_expires_in::integer * interval '1 day');
  END IF;

  SELECT * INTO v_existing FROM member_invitations
  WHERE team_id = p_team_id AND email = NULLIF(p_email, '')
    AND used_at IS NULL AND expires_at > now()
  LIMIT 1;

  IF v_existing.id IS NOT NULL AND NULLIF(p_email, '') IS NOT NULL THEN
    IF array_position(v_roles, COALESCE(p_role,'general')) > array_position(v_roles, COALESCE(v_existing.role,'general')) THEN
      v_final_role := COALESCE(p_role, 'general');
    ELSE
      v_final_role := v_existing.role;
    END IF;
    UPDATE member_invitations SET
      target_member_ids = (SELECT array_agg(DISTINCT x) FROM unnest(v_existing.target_member_ids || v_member_id) x),
      role = v_final_role,
      expires_at = v_expires_at
    WHERE id = v_existing.id;
  ELSE
    INSERT INTO member_invitations (token, team_id, target_member_ids, role, created_by, expires_at, email, code, pin)
    VALUES (
      gen_random_uuid()::text, p_team_id, ARRAY[v_member_id], COALESCE(p_role, 'general'), auth.uid(),
      v_expires_at, NULLIF(p_email, ''),
      upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6)),
      lpad((floor(random() * 9000) + 1000)::integer::text, 4, '0')
    );
  END IF;

  RETURN jsonb_build_object('success', true, 'member_id', v_member_id);
END;
$$;
ALTER FUNCTION "public"."admin_add_member"(uuid, text, date, text, text, uuid[], text) OWNER TO "postgres";

-- =====================================================================
-- 公開 RPC: メンバー更新（updateMember と同等）
-- =====================================================================
CREATE OR REPLACE FUNCTION "public"."admin_update_member"(
  p_member_id uuid,
  p_team_id uuid,
  p_name text,
  p_birthday date DEFAULT NULL,
  p_role text DEFAULT 'general',
  p_email text DEFAULT NULL,
  p_group_ids uuid[] DEFAULT '{}'
)
RETURNS jsonb
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  v_category text;
  v_fmonth integer;
  v_fday integer;
  v_base_age integer;
  v_birth_month integer := 4;
  v_grad integer;
  v_family_id uuid;
  fu record;
BEGIN
  PERFORM public._app_require_member_admin(p_team_id);

  IF p_name IS NULL OR length(trim(p_name)) = 0 THEN
    RAISE EXCEPTION '名前を入力してください';
  END IF;

  SELECT category::text, COALESCE(fiscal_year_start_month, 4), COALESCE(fiscal_year_start_day, 1),
         COALESCE(base_graduation_age, 12)
    INTO v_category, v_fmonth, v_fday, v_base_age
  FROM teams WHERE id = p_team_id;

  IF p_birthday IS NOT NULL THEN
    v_birth_month := extract(month from p_birthday)::integer;
    IF v_category = 'school' THEN
      v_grad := public._app_grad_year_from_dob(p_birthday, v_base_age, v_fmonth, v_fday);
    END IF;
  END IF;

  -- role を家族ユーザーの team_admins へ伝播
  SELECT family_id INTO v_family_id FROM members WHERE id = p_member_id;
  IF v_family_id IS NOT NULL THEN
    FOR fu IN SELECT user_id FROM family_users WHERE family_id = v_family_id LOOP
      IF COALESCE(p_role, 'general') = 'general' THEN
        DELETE FROM team_admins WHERE team_id = p_team_id AND user_id = fu.user_id;
      ELSE
        INSERT INTO team_admins (team_id, user_id, role)
        VALUES (p_team_id, fu.user_id, p_role::admin_role)
        ON CONFLICT (team_id, user_id) DO UPDATE SET role = EXCLUDED.role;
      END IF;
    END LOOP;
  END IF;

  UPDATE members SET
    name = trim(p_name),
    birth_month = v_birth_month,
    birthday = p_birthday,
    graduation_year = v_grad,
    role = COALESCE(p_role, 'general'),
    email = NULLIF(p_email, '')
  WHERE id = p_member_id;

  PERFORM public._app_save_manual_groups(p_member_id, p_group_ids);
  PERFORM public._app_ensure_default_groups(p_team_id);
  PERFORM public._app_sync_member_groups(p_team_id, p_member_id);

  RETURN jsonb_build_object('success', true, 'member_id', p_member_id);
END;
$$;
ALTER FUNCTION "public"."admin_update_member"(uuid, uuid, text, date, text, text, uuid[]) OWNER TO "postgres";

-- =====================================================================
-- 公開 RPC: メンバー削除（deleteMember と同等。招待ターゲット除去 + カスケード）
-- =====================================================================
CREATE OR REPLACE FUNCTION "public"."admin_delete_member"(p_member_id uuid, p_team_id uuid)
RETURNS jsonb
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  inv record;
  v_new uuid[];
BEGIN
  PERFORM public._app_require_member_admin(p_team_id);

  FOR inv IN
    SELECT id, target_member_ids FROM member_invitations
    WHERE target_member_ids @> ARRAY[p_member_id]
  LOOP
    v_new := array_remove(inv.target_member_ids, p_member_id);
    IF array_length(v_new, 1) IS NULL THEN
      DELETE FROM member_invitations WHERE id = inv.id;
    ELSE
      UPDATE member_invitations SET target_member_ids = v_new WHERE id = inv.id;
    END IF;
  END LOOP;

  DELETE FROM group_members WHERE member_id = p_member_id;
  DELETE FROM attendances WHERE member_id = p_member_id;
  DELETE FROM members WHERE id = p_member_id AND team_id = p_team_id;

  RETURN jsonb_build_object('success', true);
END;
$$;
ALTER FUNCTION "public"."admin_delete_member"(uuid, uuid) OWNER TO "postgres";

-- =====================================================================
-- 公開 RPC: チーム全メンバーのグループ再同期（syncAllTeamMembersGroups と同等）
-- =====================================================================
CREATE OR REPLACE FUNCTION "public"."admin_sync_all_team_members_groups"(p_team_id uuid)
RETURNS jsonb
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  m record;
  v_count integer := 0;
BEGIN
  PERFORM public._app_require_member_admin(p_team_id);
  PERFORM public._app_ensure_default_groups(p_team_id);
  FOR m IN SELECT id FROM members WHERE team_id = p_team_id LOOP
    PERFORM public._app_sync_member_groups(p_team_id, m.id);
    v_count := v_count + 1;
  END LOOP;
  RETURN jsonb_build_object('success', true, 'count', v_count);
END;
$$;
ALTER FUNCTION "public"."admin_sync_all_team_members_groups"(uuid) OWNER TO "postgres";

-- 権限付与
GRANT EXECUTE ON FUNCTION "public"."admin_add_member"(uuid, text, date, text, text, uuid[], text) TO "authenticated";
GRANT EXECUTE ON FUNCTION "public"."admin_update_member"(uuid, uuid, text, date, text, text, uuid[]) TO "authenticated";
GRANT EXECUTE ON FUNCTION "public"."admin_delete_member"(uuid, uuid) TO "authenticated";
GRANT EXECUTE ON FUNCTION "public"."admin_sync_all_team_members_groups"(uuid) TO "authenticated";
