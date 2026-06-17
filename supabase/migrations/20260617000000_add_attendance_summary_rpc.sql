-- イベント単位の出欠集計RPC
-- Live Activities / Widget / ダッシュボードでの「出席率」「回答状況」表示に利用する。
-- 対象メンバーの判定は Web 側 (events/page.tsx 等) のロジックと整合させる:
--   target_grad_years / target_group_ids が未指定なら全アクティブメンバーが対象。
--   いずれか指定されている場合は「卒業年が一致」OR「対象グループに所属」のメンバーが対象。
CREATE OR REPLACE FUNCTION "public"."get_attendance_summary"("p_event_id" "uuid")
RETURNS TABLE(
  "present" integer,
  "absent" integer,
  "late" integer,
  "early_leave" integer,
  "undecided" integer,
  "responded" integer,
  "total" integer
)
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  v_team_id uuid;
  v_grad_years integer[];
  v_group_ids uuid[];
BEGIN
  -- 1. イベントとターゲット条件を取得
  SELECT e.team_id, e.target_grad_years, e.target_group_ids
    INTO v_team_id, v_grad_years, v_group_ids
  FROM public.events e
  WHERE e.id = p_event_id;

  IF v_team_id IS NULL THEN
    RAISE EXCEPTION 'イベントが見つかりません';
  END IF;

  -- 2. 呼び出し元がこのチームを閲覧できるか確認 (SECURITY DEFINER の漏洩防止)
  IF NOT (v_team_id IN (SELECT public.get_my_team_ids())) THEN
    RAISE EXCEPTION 'このイベントを参照する権限がありません';
  END IF;

  -- 3. 対象メンバーを確定し、出欠レコードを左外部結合して集計
  RETURN QUERY
  WITH target_members AS (
    SELECT m.id
    FROM public.members m
    WHERE m.team_id = v_team_id
      AND m.status = 'active'
      AND (
        -- ターゲット未指定なら全員
        (COALESCE(array_length(v_grad_years, 1), 0) = 0
         AND COALESCE(array_length(v_group_ids, 1), 0) = 0)
        -- 卒業年が一致
        OR (m.graduation_year = ANY (v_grad_years))
        -- 対象グループに所属
        OR EXISTS (
          SELECT 1 FROM public.group_members gm
          WHERE gm.member_id = m.id
            AND gm.group_id = ANY (v_group_ids)
        )
      )
  )
  SELECT
    COUNT(*) FILTER (WHERE a.status = 'present')::integer,
    COUNT(*) FILTER (WHERE a.status = 'absent')::integer,
    COUNT(*) FILTER (WHERE a.status = 'late')::integer,
    COUNT(*) FILTER (WHERE a.status = 'early_leave')::integer,
    -- 出欠レコードが無いメンバーも「未定」として数える
    COUNT(*) FILTER (WHERE a.status IS NULL OR a.status = 'undecided')::integer,
    -- 回答済み = 未定以外の出欠レコードがあるメンバー
    COUNT(*) FILTER (WHERE a.status IS NOT NULL AND a.status <> 'undecided')::integer,
    COUNT(*)::integer
  FROM target_members tm
  LEFT JOIN public.attendances a
    ON a.member_id = tm.id AND a.event_id = p_event_id;
END;
$$;

ALTER FUNCTION "public"."get_attendance_summary"("p_event_id" "uuid") OWNER TO "postgres";
GRANT EXECUTE ON FUNCTION "public"."get_attendance_summary"("p_event_id" "uuid") TO "authenticated";
GRANT EXECUTE ON FUNCTION "public"."get_attendance_summary"("p_event_id" "uuid") TO "service_role";
