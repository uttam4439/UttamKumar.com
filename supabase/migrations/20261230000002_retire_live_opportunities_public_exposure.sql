-- Retire public display access on legacy Live Opportunities objects
-- Preserves all tables and historical records intact (no DROP TABLE executed).

REVOKE SELECT ON TABLE public.live_opportunities FROM anon;
REVOKE SELECT ON TABLE public.active_live_opportunities FROM anon, authenticated;

DROP POLICY IF EXISTS "Anon users read active verified published opportunities" ON public.live_opportunities;
DROP POLICY IF EXISTS "Authenticated users read active public or admin opportunities" ON public.live_opportunities;

CREATE POLICY "Only admins read retired live opportunities"
  ON public.live_opportunities
  FOR SELECT
  TO authenticated
  USING ((SELECT private.is_live_opportunity_admin()));
