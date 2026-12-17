-- ==============================================================================
-- Migration 006: CareerGuard v2 Intelligent Background Verification & Caching
-- - Extends risk_level check constraint to support 5 evidence categories
-- - Adds optional job_title column for user-vs-page cross-checking
-- - Adds structured company_verification, job_posting_inspection,
--   application_destination, and evidence_summary JSONB columns
-- - Adds RLS-protected career_guard_domain_cache table for fast domain caching
-- ==============================================================================

ALTER TABLE public.career_guard_assessments
    ADD COLUMN IF NOT EXISTS job_title TEXT CHECK (job_title IS NULL OR char_length(job_title) <= 200);

DO $$
DECLARE
    constraint_name text;
BEGIN
    SELECT c.conname INTO constraint_name
    FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    JOIN pg_namespace n ON t.relnamespace = n.oid
    WHERE n.nspname = 'public'
      AND t.relname = 'career_guard_assessments'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) LIKE '%risk_level%';

    IF constraint_name IS NOT NULL THEN
        EXECUTE format('ALTER TABLE public.career_guard_assessments DROP CONSTRAINT %I', constraint_name);
    END IF;
END $$;

ALTER TABLE public.career_guard_assessments
    ADD CONSTRAINT career_guard_assessments_risk_level_check CHECK (
        risk_level IN (
            'LEGITIMATE OPPORTUNITY',
            'LIKELY LEGITIMATE',
            'NEEDS CAUTION',
            'HIGH RISK',
            'UNABLE TO VERIFY',
            'Lower Risk – Verified Source',
            'Caution – Needs Verification',
            'High Risk – Suspicious Activity'
        )
    );

ALTER TABLE public.career_guard_scan_results
    ADD COLUMN IF NOT EXISTS company_verification JSONB NOT NULL DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS job_posting_inspection JSONB NOT NULL DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS application_destination JSONB NOT NULL DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS evidence_summary JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS public.career_guard_domain_cache (
    registrable_domain TEXT PRIMARY KEY,
    dns_verified BOOLEAN NOT NULL DEFAULT false,
    dns_records JSONB NOT NULL DEFAULT '{}'::jsonb,
    https_reachable BOOLEAN,
    waf_protected BOOLEAN NOT NULL DEFAULT false,
    matched_company_id TEXT,
    matched_company_name TEXT,
    matched_careers_url TEXT,
    reputation_status TEXT NOT NULL DEFAULT 'unavailable',
    reputation_threats JSONB NOT NULL DEFAULT '[]'::jsonb,
    cached_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '6 hours')
);

CREATE INDEX IF NOT EXISTS idx_cg_domain_cache_expires_at
    ON public.career_guard_domain_cache(expires_at);

REVOKE ALL ON public.career_guard_domain_cache FROM anon, authenticated;
GRANT ALL ON TABLE public.career_guard_domain_cache TO service_role;

ALTER TABLE public.career_guard_domain_cache ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "No direct client access to career_guard_domain_cache" ON public.career_guard_domain_cache;
CREATE POLICY "No direct client access to career_guard_domain_cache"
    ON public.career_guard_domain_cache
    FOR ALL
    TO anon, authenticated
    USING (false)
    WITH CHECK (false);

CREATE OR REPLACE FUNCTION public.cleanup_expired_career_guard_data()
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
    DELETE FROM public.career_guard_assessments WHERE expires_at < NOW();
    DELETE FROM public.career_guard_reports WHERE expires_at < NOW();
    DELETE FROM public.career_guard_rate_limits WHERE window_started_at < (NOW() - INTERVAL '1 hour');
    DELETE FROM public.career_guard_domain_cache WHERE expires_at < NOW();
END;
$$;

REVOKE ALL ON FUNCTION public.cleanup_expired_career_guard_data() FROM PUBLIC, anon, authenticated;
