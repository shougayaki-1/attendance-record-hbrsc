-- iOS ネイティブアプリ向けの家族連携 RPC。
-- Web 版の claimMemberAction / unlinkMemberAction (src/actions/family-actions.ts) は service-role で
-- RLS を回避して実行しているが、iOS は anon キー + ユーザー JWT のため直接実行できない。
-- そこで同等処理を SECURITY DEFINER 関数として用意し、authenticated から呼べるようにする。

-- コード + PIN で member_invitations を照合し、自分の家族に子供メンバーを連携する。
-- レート制限・家族の自動作成・ロール付与・招待の使用済み化まで行う。
CREATE OR REPLACE FUNCTION "public"."claim_member_by_code"("p_code" "text", "p_pin" "text")
RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_fail_count int;
  v_family_id uuid;
  v_invite record;
  v_member_id uuid;
  v_existing_family uuid;
  v_success_count int := 0;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'message', 'ログインしてください');
  END IF;

  -- レート制限: 直近10分の失敗が5回以上ならブロック
  SELECT count(*) INTO v_fail_count
  FROM public.claim_attempts
  WHERE user_id = v_user_id AND success = false
    AND attempted_at > now() - interval '10 minutes';
  IF v_fail_count >= 5 THEN
    RETURN jsonb_build_object('success', false, 'message', '試行回数が上限を超えました。しばらく時間を置いてから再試行してください。');
  END IF;

  -- 家族が無ければ作成
  SELECT family_id INTO v_family_id FROM public.family_users WHERE user_id = v_user_id LIMIT 1;
  IF v_family_id IS NULL THEN
    INSERT INTO public.families (name, owner_id) VALUES ('My Family', v_user_id) RETURNING id INTO v_family_id;
    INSERT INTO public.family_users (family_id, user_id) VALUES (v_family_id, v_user_id);
  END IF;

  -- 招待照合 (code は大文字化して比較、PIN は完全一致、未失効・未使用)
  SELECT * INTO v_invite
  FROM public.member_invitations
  WHERE upper(code) = upper(trim(p_code)) AND pin = trim(p_pin)
    AND expires_at > now() AND used_at IS NULL
  LIMIT 1;

  IF v_invite IS NULL THEN
    INSERT INTO public.claim_attempts (user_id, success) VALUES (v_user_id, false);
    RETURN jsonb_build_object('success', false, 'message', 'コードまたはPINが正しくないか、期限切れです');
  END IF;

  -- 対象メンバーのうち未連携のものだけ自分の家族に紐付け
  IF v_invite.target_member_ids IS NOT NULL THEN
    FOREACH v_member_id IN ARRAY v_invite.target_member_ids LOOP
      SELECT family_id INTO v_existing_family FROM public.members WHERE id = v_member_id;
      IF v_existing_family IS NULL THEN
        UPDATE public.members SET family_id = v_family_id, claim_code = NULL WHERE id = v_member_id;
        v_success_count := v_success_count + 1;
      END IF;
    END LOOP;
  END IF;

  IF v_success_count > 0 THEN
    INSERT INTO public.claim_attempts (user_id, success) VALUES (v_user_id, true);
    UPDATE public.member_invitations SET used_at = now() WHERE id = v_invite.id;

    -- スタッフ招待ならロール付与
    IF v_invite.role IS NOT NULL AND v_invite.role <> 'general' THEN
      INSERT INTO public.team_admins (team_id, user_id, role)
      VALUES (v_invite.team_id, v_user_id, v_invite.role::public.admin_role)
      ON CONFLICT (team_id, user_id) DO UPDATE SET role = EXCLUDED.role;
    END IF;

    RETURN jsonb_build_object('success', true, 'count', v_success_count,
      'message', v_success_count || '件のメンバーと連携しました');
  ELSE
    RETURN jsonb_build_object('success', false, 'message', '連携可能なメンバーが見つかりませんでした（既に連携済みの可能性があります）');
  END IF;
END;
$$;
ALTER FUNCTION "public"."claim_member_by_code"("p_code" "text", "p_pin" "text") OWNER TO "postgres";
GRANT EXECUTE ON FUNCTION "public"."claim_member_by_code"("p_code" "text", "p_pin" "text") TO "authenticated";

-- 自分の家族に属するメンバーの連携を解除する。
CREATE OR REPLACE FUNCTION "public"."unlink_member"("p_member_id" "uuid")
RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_member_family uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'message', 'ログインしてください');
  END IF;

  SELECT family_id INTO v_member_family FROM public.members WHERE id = p_member_id;
  IF v_member_family IS NULL THEN
    RETURN jsonb_build_object('success', false, 'message', '連携されていないメンバーです');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.family_users WHERE user_id = v_user_id AND family_id = v_member_family
  ) THEN
    RETURN jsonb_build_object('success', false, 'message', '権限がありません');
  END IF;

  UPDATE public.members SET family_id = NULL WHERE id = p_member_id;
  RETURN jsonb_build_object('success', true);
END;
$$;
ALTER FUNCTION "public"."unlink_member"("p_member_id" "uuid") OWNER TO "postgres";
GRANT EXECUTE ON FUNCTION "public"."unlink_member"("p_member_id" "uuid") TO "authenticated";
