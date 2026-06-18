-- iOS 統計ダッシュボード用。直近期間の出席率推移・活動内訳・個人ランキングを一括集計する。
CREATE OR REPLACE FUNCTION public.get_team_stats(
  p_team_id uuid,
  p_since timestamptz DEFAULT (now() - interval '6 months'),
  p_graduation_year integer DEFAULT NULL,
  p_member_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_result jsonb;
BEGIN
  IF public.get_user_role_in_team(p_team_id) NOT IN ('owner', 'admin', 'manager') THEN
    RAISE EXCEPTION '統計を参照する権限がありません';
  END IF;

  WITH selected_members AS (
    SELECT m.id, m.name
    FROM public.members m
    WHERE m.team_id = p_team_id
      AND m.status = 'active'
      AND (p_graduation_year IS NULL OR m.graduation_year = p_graduation_year)
      AND (p_member_id IS NULL OR m.id = p_member_id)
  ),
  team_events AS (
    SELECT e.id, e.title, e.start_at, e.event_type,
           e.target_grad_years, e.target_group_ids
    FROM public.events e
    WHERE e.team_id = p_team_id AND e.start_at >= p_since
  ),
  eligible_pairs AS (
    SELECT e.id AS event_id, m.id AS member_id
    FROM team_events e
    CROSS JOIN selected_members m
    JOIN public.members full_member ON full_member.id = m.id
    WHERE (
      (COALESCE(array_length(e.target_grad_years, 1), 0) = 0
       AND COALESCE(array_length(e.target_group_ids, 1), 0) = 0)
      OR full_member.graduation_year = ANY(e.target_grad_years)
      OR EXISTS (
        SELECT 1 FROM public.group_members gm
        WHERE gm.member_id = m.id AND gm.group_id = ANY(e.target_group_ids)
      )
    )
  ),
  event_stats AS (
    SELECT e.id, e.title, e.start_at, e.event_type,
           COUNT(ep.member_id)::integer AS total,
           COUNT(a.member_id) FILTER (WHERE a.status = 'present')::integer AS present
    FROM team_events e
    LEFT JOIN eligible_pairs ep ON ep.event_id = e.id
    LEFT JOIN public.attendances a
      ON a.event_id = e.id AND a.member_id = ep.member_id
    GROUP BY e.id, e.title, e.start_at, e.event_type
  ),
  ranking AS (
    SELECT m.id, m.name,
           COUNT(a.member_id) FILTER (WHERE a.status = 'present')::integer AS present_count,
           COUNT(ep.event_id)::integer AS total_events
    FROM selected_members m
    LEFT JOIN eligible_pairs ep ON ep.member_id = m.id
    LEFT JOIN public.attendances a
      ON a.event_id = ep.event_id AND a.member_id = m.id
    GROUP BY m.id, m.name
  ),
  type_stats AS (
    SELECT COALESCE(event_type, 'その他') AS name, COUNT(*)::integer AS count
    FROM team_events GROUP BY COALESCE(event_type, 'その他')
  )
  SELECT jsonb_build_object(
    'member_count', (SELECT COUNT(*)::integer FROM selected_members),
    'event_count', (SELECT COUNT(*)::integer FROM team_events),
    'overall_present', (SELECT COALESCE(SUM(present), 0)::integer FROM event_stats),
    'overall_total', (SELECT COALESCE(SUM(total), 0)::integer FROM event_stats),
    'events', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', id, 'title', title, 'start_at', start_at, 'event_type', event_type,
        'present', present, 'total', total,
        'rate', CASE WHEN total > 0 THEN ROUND(present::numeric * 100 / total)::integer ELSE 0 END
      ) ORDER BY start_at) FROM event_stats
    ), '[]'::jsonb),
    'ranking', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'member_id', id, 'name', name, 'present_count', present_count,
        'total_events', total_events,
        'rate', CASE WHEN total_events > 0 THEN ROUND(present_count::numeric * 100 / total_events)::integer ELSE 0 END
      ) ORDER BY present_count DESC, name)
      FROM (SELECT * FROM ranking ORDER BY present_count DESC, name LIMIT 10) top_ranking
    ), '[]'::jsonb),
    'event_types', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('name', name, 'count', count) ORDER BY count DESC)
      FROM type_stats
    ), '[]'::jsonb)
  ) INTO v_result;

  RETURN v_result;
END;
$$;

ALTER FUNCTION public.get_team_stats(uuid, timestamptz, integer, uuid) OWNER TO postgres;
GRANT EXECUTE ON FUNCTION public.get_team_stats(uuid, timestamptz, integer, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_team_stats(uuid, timestamptz, integer, uuid) TO service_role;
