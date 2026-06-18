-- iOS の招待コード（コード+PIN）発行 RPC。
-- Web の src/actions/member-invite-actions.ts（createMemberInvite / regenerateAllTeamInvitations）を移植。
-- RLS の manage_member_invitations は team_admin に書き込みを許すが、未連携メンバーの SELECT 制約や
-- メール単位のマージ・role 集約を一括で安全に行うため SECURITY DEFINER 関数として実装する。

-- ランダム招待コード（6文字 HEX 大文字）
CREATE OR REPLACE FUNCTION "public"."_app_gen_invite_code"() RETURNS text
    LANGUAGE "sql" VOLATILE
    AS $$ SELECT upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6)); $$;
ALTER FUNCTION "public"."_app_gen_invite_code"() OWNER TO "postgres";

-- ランダム PIN（4桁）
CREATE OR REPLACE FUNCTION "public"."_app_gen_invite_pin"() RETURNS text
    LANGUAGE "sql" VOLATILE
    AS $$ SELECT lpad((floor(random() * 9000) + 1000)::integer::text, 4, '0'); $$;
ALTER FUNCTION "public"."_app_gen_invite_pin"() OWNER TO "postgres";

-- =====================================================================
-- 指定メンバーへの招待を発行（createMemberInvite と同等。24時間有効）
-- 単一メールの有効招待があればマージ、無ければ新規発行。token を返す。
-- =====================================================================
CREATE OR REPLACE FUNCTION "public"."admin_create_member_invite"(
  p_team_id uuid, p_member_ids uuid[], p_role text DEFAULT 'general'
)
RETURNS jsonb
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  v_emails text[];
  v_email text;
  v_existing record;
  v_token text;
BEGIN
  PERFORM public._app_require_member_admin(p_team_id);

  IF array_length(p_member_ids, 1) IS NULL THEN
    RAISE EXCEPTION '対象メンバーが指定されていません';
  END IF;

  SELECT array_agg(DISTINCT lower(trim(email))) INTO v_emails
  FROM members WHERE id = ANY(p_member_ids) AND email IS NOT NULL AND trim(email) <> '';

  IF array_length(v_emails, 1) = 1 THEN
    v_email := v_emails[1];
    SELECT * INTO v_existing FROM member_invitations
    WHERE team_id = p_team_id AND lower(email) = v_email
      AND used_at IS NULL AND expires_at > now()
    LIMIT 1;
  END IF;

  IF v_existing.id IS NOT NULL THEN
    UPDATE member_invitations SET
      target_member_ids = (SELECT array_agg(DISTINCT x) FROM unnest(v_existing.target_member_ids || p_member_ids) x)
    WHERE id = v_existing.id;
    RETURN jsonb_build_object('success', true, 'token', v_existing.token);
  END IF;

  v_token := gen_random_uuid()::text;
  INSERT INTO member_invitations (token, team_id, target_member_ids, role, created_by, expires_at, email, code, pin)
  VALUES (v_token, p_team_id, p_member_ids, COALESCE(p_role, 'general'), auth.uid(),
          now() + interval '1 day', v_email,
          public._app_gen_invite_code(), public._app_gen_invite_pin());

  RETURN jsonb_build_object('success', true, 'token', v_token);
END;
$$;
ALTER FUNCTION "public"."admin_create_member_invite"(uuid, uuid[], text) OWNER TO "postgres";

-- =====================================================================
-- 未承認招待を全削除し、未連携アクティブメンバーへ再発行（regenerateAllTeamInvitations と同等）
-- メールごとにグループ化し最上位 role を採用、メール無しは個別発行。
-- =====================================================================
CREATE OR REPLACE FUNCTION "public"."admin_regenerate_invitations"(
  p_team_id uuid, p_expires_in text DEFAULT '30'
)
RETURNS jsonb
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  v_expires timestamptz;
  v_count integer := 0;
  grp record;
  m record;
BEGIN
  PERFORM public._app_require_member_admin(p_team_id);

  IF p_expires_in = 'forever' THEN
    v_expires := now() + interval '100 years';
  ELSE
    v_expires := now() + (p_expires_in::integer * interval '1 day');
  END IF;

  DELETE FROM member_invitations WHERE team_id = p_team_id AND used_at IS NULL;

  -- メールあり: メール単位でまとめ、role は admin>manager>coach>general の最上位
  FOR grp IN
    SELECT lower(trim(email)) AS email_key,
           array_agg(id) AS member_ids,
           (array_agg(role ORDER BY CASE role
              WHEN 'admin' THEN 3 WHEN 'manager' THEN 2 WHEN 'coach' THEN 1 ELSE 0 END DESC))[1] AS top_role
    FROM members
    WHERE team_id = p_team_id AND family_id IS NULL AND status = 'active'
      AND email IS NOT NULL AND trim(email) <> ''
    GROUP BY lower(trim(email))
  LOOP
    INSERT INTO member_invitations (token, team_id, target_member_ids, role, created_by, expires_at, email, code, pin)
    VALUES (gen_random_uuid()::text, p_team_id, grp.member_ids, COALESCE(grp.top_role, 'general'),
            auth.uid(), v_expires, grp.email_key,
            public._app_gen_invite_code(), public._app_gen_invite_pin());
    v_count := v_count + 1;
  END LOOP;

  -- メールなし: 個別発行
  FOR m IN
    SELECT id, role FROM members
    WHERE team_id = p_team_id AND family_id IS NULL AND status = 'active'
      AND (email IS NULL OR trim(email) = '')
  LOOP
    INSERT INTO member_invitations (token, team_id, target_member_ids, role, created_by, expires_at, email, code, pin)
    VALUES (gen_random_uuid()::text, p_team_id, ARRAY[m.id], COALESCE(m.role, 'general'),
            auth.uid(), v_expires, NULL,
            public._app_gen_invite_code(), public._app_gen_invite_pin());
    v_count := v_count + 1;
  END LOOP;

  RETURN jsonb_build_object('success', true, 'count', v_count);
END;
$$;
ALTER FUNCTION "public"."admin_regenerate_invitations"(uuid, text) OWNER TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."admin_create_member_invite"(uuid, uuid[], text) TO "authenticated";
GRANT EXECUTE ON FUNCTION "public"."admin_regenerate_invitations"(uuid, text) TO "authenticated";
