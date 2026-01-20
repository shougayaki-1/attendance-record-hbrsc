-- 家族参加処理をトランザクション化するRPC
CREATE OR REPLACE FUNCTION "public"."join_family_transaction"(
  "p_invite_token" text,
  "p_user_id" uuid
) RETURNS jsonb
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  v_invite record;
  v_target_family_id uuid;
  v_source_family_ids uuid[];
  v_source_family_id uuid;
  v_source_user_id uuid;
  v_already_joined boolean;
  v_result jsonb;
BEGIN
  -- 1. 招待トークンの検証 (有効期限チェック、未使用チェック)
  SELECT * INTO v_invite
  FROM public.family_invitations
  WHERE token = p_invite_token
    AND expires_at > now()
    AND used_at IS NULL
  LIMIT 1;

  IF v_invite IS NULL THEN
    RETURN jsonb_build_object('success', false, 'message', '無効な招待リンクです');
  END IF;

  v_target_family_id := v_invite.family_id;

  -- 2. ユーザーが現在所属している家族IDを取得
  SELECT array_agg(family_id) INTO v_source_family_ids
  FROM public.family_users
  WHERE user_id = p_user_id;

  -- 既に参加済みかチェック
  IF v_target_family_id = ANY(v_source_family_ids) THEN
    v_already_joined := true;
  ELSE
    v_already_joined := false;
  END IF;

  -- 3. 他の家族グループからの移行処理
  -- 現在所属している家族のうち、ターゲットでないものをループ処理
  IF v_source_family_ids IS NOT NULL THEN
    FOREACH v_source_family_id IN ARRAY v_source_family_ids
    LOOP
      IF v_source_family_id != v_target_family_id THEN
        -- A. メンバー(子供)の所属を移動
        UPDATE public.members
        SET family_id = v_target_family_id
        WHERE family_id = v_source_family_id;

        -- B. その家族に所属していた他のユーザーも移動 (例: 夫婦で既に共有していた場合)
        FOR v_source_user_id IN 
          SELECT user_id FROM public.family_users WHERE family_id = v_source_family_id
        LOOP
          -- 移動先に既にいない場合のみ追加
          IF NOT EXISTS (
            SELECT 1 FROM public.family_users 
            WHERE family_id = v_target_family_id AND user_id = v_source_user_id
          ) THEN
            INSERT INTO public.family_users (family_id, user_id)
            VALUES (v_target_family_id, v_source_user_id);
          END IF;
        END LOOP;

        -- C. 元の家族紐付けを削除
        DELETE FROM public.family_users WHERE family_id = v_source_family_id;

        -- D. 元の家族自体を削除 (メンバーもユーザーもいなくなったはず)
        DELETE FROM public.families WHERE id = v_source_family_id;
      END IF;
    END LOOP;
  END IF;

  -- 4. ターゲット家族への参加登録
  IF NOT v_already_joined THEN
    INSERT INTO public.family_users (family_id, user_id)
    VALUES (v_target_family_id, p_user_id)
    ON CONFLICT (family_id, user_id) DO NOTHING;
  END IF;

  -- 5. 招待を使用済みに更新
  UPDATE public.family_invitations
  SET used_at = now()
  WHERE id = v_invite.id;

  RETURN jsonb_build_object('success', true);

EXCEPTION WHEN OTHERS THEN
  -- エラー時はロールバックされる
  RETURN jsonb_build_object('success', false, 'message', '参加処理中にエラーが発生しました: ' || SQLERRM);
END;
$$;

ALTER FUNCTION "public"."join_family_transaction" OWNER TO "postgres";
GRANT EXECUTE ON FUNCTION "public"."join_family_transaction" TO "authenticated";
GRANT EXECUTE ON FUNCTION "public"."join_family_transaction" TO "service_role";