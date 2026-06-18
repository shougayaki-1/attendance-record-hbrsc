-- Web/iOS 共通の組織作成トランザクション。
-- 呼び出し元は Next.js の service-role クライアントに限定する。
CREATE OR REPLACE FUNCTION public.create_team_with_defaults(
  p_owner_id uuid,
  p_name text,
  p_category public.team_category
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_team_id uuid;
  v_family_id uuid;
  v_staff_group_id uuid;
  v_member_id uuid;
  v_member_name text;
  v_avatar_url text;
BEGIN
  IF p_owner_id IS NULL OR NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_owner_id) THEN
    RAISE EXCEPTION '認証ユーザーが見つかりません';
  END IF;

  INSERT INTO teams (name, category, owner_id, fiscal_year_start_month, fiscal_year_start_day)
  VALUES (p_name, p_category, p_owner_id, 4, 1)
  RETURNING id INTO v_team_id;

  INSERT INTO groups (team_id, name) VALUES (v_team_id, '選手');
  INSERT INTO groups (team_id, name) VALUES (v_team_id, 'スタッフ')
  RETURNING id INTO v_staff_group_id;

  SELECT family_id INTO v_family_id
  FROM family_users
  WHERE user_id = p_owner_id
  ORDER BY created_at
  LIMIT 1;

  IF v_family_id IS NULL THEN
    INSERT INTO families (name, owner_id)
    VALUES ('My Family', p_owner_id)
    RETURNING id INTO v_family_id;

    INSERT INTO family_users (family_id, user_id)
    VALUES (v_family_id, p_owner_id);
  END IF;

  SELECT
    COALESCE(NULLIF(trim(name), ''), split_part(COALESCE(email, ''), '@', 1), 'オーナー'),
    avatar_url
  INTO v_member_name, v_avatar_url
  FROM profiles
  WHERE id = p_owner_id;

  v_member_name := COALESCE(NULLIF(v_member_name, ''), 'オーナー');

  INSERT INTO members (
    team_id, family_id, name, birth_month, role, status, avatar_url
  ) VALUES (
    v_team_id, v_family_id, v_member_name, 4, 'owner', 'active', v_avatar_url
  ) RETURNING id INTO v_member_id;

  INSERT INTO group_members (group_id, member_id)
  VALUES (v_staff_group_id, v_member_id);

  RETURN v_team_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_team_with_defaults(uuid, text, public.team_category) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_team_with_defaults(uuid, text, public.team_category) FROM anon;
REVOKE ALL ON FUNCTION public.create_team_with_defaults(uuid, text, public.team_category) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.create_team_with_defaults(uuid, text, public.team_category) TO service_role;
