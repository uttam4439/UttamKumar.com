-- ==============================================================================
-- Migration 005: Explicit service_role DML grants for public.companies
-- Allows Edge Functions (ai-embed-companies, ai-hybrid-search telemetry)
-- using service_role / secret keys to upsert verified company rows and store
-- computed embeddings while anon & authenticated keep read-only SELECT access.
-- ==============================================================================

GRANT SELECT ON public.companies TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.companies TO service_role;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'companies' AND policyname = 'Service role manages companies'
  ) THEN
    CREATE POLICY "Service role manages companies"
      ON public.companies
      FOR ALL
      TO service_role
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;
