-- イベント/お知らせの既読統計 RPC。
-- announcement_reads / event_reads は RLS で「自分の行のみ」操作可（manage_reads 等）のため、
-- 管理者が他メンバー分を集計するには SECURITY DEFINER が必要。
-- 対象母数の判定は get_attendance_summary と同じ target_grad_years/target_group_ids ロジックに揃える。

-- お知らせの既読/未読数（母数 = 対象アクティブメンバーの所属家族ユーザー数）
-- announcement_reads は user_id ベースのため、対象ユーザー（管理者 + 対象メンバーの家族）で集計する。
CREATE OR REPLACE FUNCTION "public"."get_announcement_read_stats"("p_announcement_id" "uuid")
RETURNS TABLE("read" integer, "unread" integer, "total" integer)
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  v_team_id uuid;
  v_grad_years integer[];
  v_group_ids uuid[];
BEGIN
  SELECT a.team_id, a.target_grad_years, a.target_group_ids
    INTO v_team_id, v_grad_years, v_group_ids
  FROM public.announcements a WHERE a.id = p_announcement_id;

  IF v_team_id IS NULL THEN
    RAISE EXCEPTION 'お知らせが見つかりません';
  END IF;
  IF public.get_user_role_in_team(v_team_id) NOT IN ('owner', 'admin', 'manager') THEN
    RAISE EXCEPTION '既読統計を参照する権限がありません';
  END IF;

  RETURN QUERY
  WITH target_users AS (
    SELECT fu.user_id
    FROM public.members m
    JOIN public.family_users fu ON fu.family_id = m.family_id
    WHERE m.team_id = v_team_id
      AND m.status = 'active'
      AND (
        (COALESCE(array_length(v_grad_years, 1), 0) = 0
         AND COALESCE(array_length(v_group_ids, 1), 0) = 0)
        OR (m.graduation_year = ANY (v_grad_years))
        OR EXISTS (
          SELECT 1 FROM public.group_members gm
          WHERE gm.member_id = m.id AND gm.group_id = ANY (v_group_ids)
        )
      )
    GROUP BY fu.user_id
  )
  SELECT
    COUNT(*) FILTER (WHERE r.user_id IS NOT NULL)::integer,
    COUNT(*) FILTER (WHERE r.user_id IS NULL)::integer,
    COUNT(*)::integer
  FROM target_users tu
  LEFT JOIN public.announcement_reads r
    ON r.user_id = tu.user_id AND r.announcement_id = p_announcement_id;
END;
$$;
ALTER FUNCTION "public"."get_announcement_read_stats"("p_announcement_id" "uuid") OWNER TO "postgres";

-- イベントの既読/未読数（母数 = 対象アクティブメンバー。event_reads は member_id ベース）
CREATE OR REPLACE FUNCTION "public"."get_event_read_stats"("p_event_id" "uuid")
RETURNS TABLE("read" integer, "unread" integer, "total" integer)
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  v_team_id uuid;
  v_grad_years integer[];
  v_group_ids uuid[];
BEGIN
  SELECT e.team_id, e.target_grad_years, e.target_group_ids
    INTO v_team_id, v_grad_years, v_group_ids
  FROM public.events e WHERE e.id = p_event_id;

  IF v_team_id IS NULL THEN
    RAISE EXCEPTION 'イベントが見つかりません';
  END IF;
  IF public.get_user_role_in_team(v_team_id) NOT IN ('owner', 'admin', 'manager') THEN
    RAISE EXCEPTION '既読統計を参照する権限がありません';
  END IF;

  RETURN QUERY
  WITH target_members AS (
    SELECT m.id
    FROM public.members m
    WHERE m.team_id = v_team_id
      AND m.status = 'active'
      AND (
        (COALESCE(array_length(v_grad_years, 1), 0) = 0
         AND COALESCE(array_length(v_group_ids, 1), 0) = 0)
        OR (m.graduation_year = ANY (v_grad_years))
        OR EXISTS (
          SELECT 1 FROM public.group_members gm
          WHERE gm.member_id = m.id AND gm.group_id = ANY (v_group_ids)
        )
      )
  )
  SELECT
    COUNT(*) FILTER (WHERE r.member_id IS NOT NULL)::integer,
    COUNT(*) FILTER (WHERE r.member_id IS NULL)::integer,
    COUNT(*)::integer
  FROM target_members tm
  LEFT JOIN public.event_reads r
    ON r.member_id = tm.id AND r.event_id = p_event_id;
END;
$$;
ALTER FUNCTION "public"."get_event_read_stats"("p_event_id" "uuid") OWNER TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."get_announcement_read_stats"("p_announcement_id" "uuid") TO "authenticated";
GRANT EXECUTE ON FUNCTION "public"."get_announcement_read_stats"("p_announcement_id" "uuid") TO "service_role";
GRANT EXECUTE ON FUNCTION "public"."get_event_read_stats"("p_event_id" "uuid") TO "authenticated";
GRANT EXECUTE ON FUNCTION "public"."get_event_read_stats"("p_event_id" "uuid") TO "service_role";
