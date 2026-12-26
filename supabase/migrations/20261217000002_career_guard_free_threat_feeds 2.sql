-- ==============================================================================
-- Migration 007: CareerGuard Zero-Budget Threat Feeds, Dedup & Evidence Sources
-- - Stores community-synced threat indicators (Phishing.Database MIT feed,
--   URLhaus Community, PhishTank) keyed by SHA-256 hash for fast RLS-protected lookup
-- - Adds request_hash on career_guard_assessments for server-side request deduplication
-- - Adds evidence_sources JSONB on career_guard_scan_results for source transparency
-- ==============================================================================

ALTER TABLE public.career_guard_assessments
    ADD COLUMN IF NOT EXISTS request_hash TEXT CHECK (request_hash IS NULL OR char_length(request_hash) = 64);

CREATE INDEX IF NOT EXISTS idx_cg_assessments_request_hash_recent
    ON public.career_guard_assessments(request_hash, created_at DESC)
    WHERE request_hash IS NOT NULL;

ALTER TABLE public.career_guard_scan_results
    ADD COLUMN IF NOT EXISTS evidence_sources JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE TABLE IF NOT EXISTS public.career_guard_threat_feeds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source TEXT NOT NULL CHECK (
        source IN ('phishing_database', 'urlhaus', 'phishtank', 'community_verified')
    ),
    indicator_type TEXT NOT NULL CHECK (indicator_type IN ('url', 'domain', 'hostname')),
    indicator_hash TEXT NOT NULL CHECK (char_length(indicator_hash) = 64),
    indicator_value TEXT NOT NULL CHECK (char_length(indicator_value) > 0 AND char_length(indicator_value) <= 2048),
    threat_label TEXT NOT NULL DEFAULT 'phishing' CHECK (char_length(threat_label) <= 120),
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
    CONSTRAINT uq_cg_threat_feed_indicator UNIQUE (source, indicator_type, indicator_hash)
);

CREATE INDEX IF NOT EXISTS idx_cg_threat_feeds_hash_expires
    ON public.career_guard_threat_feeds(indicator_hash, expires_at DESC);

CREATE INDEX IF NOT EXISTS idx_cg_threat_feeds_expires_at
    ON public.career_guard_threat_feeds(expires_at);

REVOKE ALL ON public.career_guard_threat_feeds FROM anon, authenticated;
GRANT ALL ON TABLE public.career_guard_threat_feeds TO service_role;

ALTER TABLE public.career_guard_threat_feeds ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "No direct client access to career_guard_threat_feeds" ON public.career_guard_threat_feeds;
CREATE POLICY "No direct client access to career_guard_threat_feeds"
    ON public.career_guard_threat_feeds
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
    DELETE FROM public.career_guard_threat_feeds WHERE expires_at < NOW();
END;
$$;

REVOKE ALL ON FUNCTION public.cleanup_expired_career_guard_data() FROM PUBLIC, anon, authenticated;
