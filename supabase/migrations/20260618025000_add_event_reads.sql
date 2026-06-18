-- 本番DBには存在していたが migration 履歴から欠落していた event_reads を再現可能にする。
-- イベント既読はメンバー単位で保持し、同一イベント・メンバーは1行に限定する。
CREATE TABLE IF NOT EXISTS public.event_reads (
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  read_at timestamptz DEFAULT now(),
  PRIMARY KEY (event_id, member_id)
);

CREATE INDEX IF NOT EXISTS event_reads_member_id_idx
  ON public.event_reads(member_id);

ALTER TABLE public.event_reads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "manage_event_reads" ON public.event_reads;
CREATE POLICY "manage_event_reads" ON public.event_reads
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.members m
      WHERE m.id = event_reads.member_id
        AND (
          m.family_id IN (SELECT public.get_my_family_ids())
          OR public.get_user_role_in_team(m.team_id) IN ('owner', 'admin', 'manager')
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.members m
      WHERE m.id = event_reads.member_id
        AND (
          m.family_id IN (SELECT public.get_my_family_ids())
          OR public.get_user_role_in_team(m.team_id) IN ('owner', 'admin', 'manager')
        )
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.event_reads TO authenticated;
GRANT ALL ON public.event_reads TO service_role;
