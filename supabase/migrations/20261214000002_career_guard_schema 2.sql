-- ==============================================================================
-- Migration 002: CareerGuard Security Assessment Tables, RLS & Retention
-- Stores non-PII security telemetry, capability-scoped assessments, scan results,
-- community scam reports, and transient IP-hash rate limit buckets.
-- ==============================================================================

-- 1. CAREER GUARD ASSESSMENTS
CREATE TABLE IF NOT EXISTS public.career_guard_assessments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    access_token_hash TEXT NOT NULL,
    opportunity_type TEXT NOT NULL CHECK (char_length(opportunity_type) > 0 AND char_length(opportunity_type) <= 100),
    company_name TEXT CHECK (company_name IS NULL OR char_length(company_name) <= 160),
    source TEXT CHECK (source IS NULL OR char_length(source) <= 100),
    questionnaire_answers JSONB NOT NULL DEFAULT '{}'::jsonb,
    submitted_url TEXT NOT NULL CHECK (char_length(submitted_url) <= 2048),
    normalized_domain TEXT CHECK (normalized_domain IS NULL OR char_length(normalized_domain) <= 255),
    risk_level TEXT NOT NULL CHECK (
        risk_level IN (
            'Lower Risk – Verified Source',
            'Caution – Needs Verification',
            'High Risk – Suspicious Activity'
        )
    ),
    assessment_status TEXT NOT NULL DEFAULT 'pending' CHECK (
        assessment_status IN ('pending', 'completed', 'failed', 'inconclusive')
    ),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cg_assessments_domain ON public.career_guard_assessments(normalized_domain);
CREATE INDEX IF NOT EXISTS idx_cg_assessments_risk_level ON public.career_guard_assessments(risk_level);
CREATE INDEX IF NOT EXISTS idx_cg_assessments_status ON public.career_guard_assessments(assessment_status);
CREATE INDEX IF NOT EXISTS idx_cg_assessments_expires_at ON public.career_guard_assessments(expires_at);
CREATE INDEX IF NOT EXISTS idx_cg_assessments_created_at ON public.career_guard_assessments(created_at DESC);

DROP TRIGGER IF EXISTS set_cg_assessments_updated_at ON public.career_guard_assessments;
CREATE TRIGGER set_cg_assessments_updated_at
    BEFORE UPDATE ON public.career_guard_assessments
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- 2. CAREER GUARD SCAN RESULTS
CREATE TABLE IF NOT EXISTS public.career_guard_scan_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assessment_id UUID NOT NULL REFERENCES public.career_guard_assessments(id) ON DELETE CASCADE,
    scan_status TEXT NOT NULL DEFAULT 'pending' CHECK (
        scan_status IN ('pending', 'completed', 'failed', 'inconclusive')
    ),
    domain_check JSONB NOT NULL DEFAULT '{}'::jsonb,
    reputation_check JSONB NOT NULL DEFAULT '{}'::jsonb,
    redirect_check JSONB NOT NULL DEFAULT '{}'::jsonb,
    official_domain_match JSONB NOT NULL DEFAULT '{}'::jsonb,
    technical_findings JSONB NOT NULL DEFAULT '[]'::jsonb,
    error_message TEXT CHECK (error_message IS NULL OR char_length(error_message) <= 500),
    scanned_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cg_scan_assessment_id ON public.career_guard_scan_results(assessment_id);
CREATE INDEX IF NOT EXISTS idx_cg_scan_status ON public.career_guard_scan_results(scan_status);
CREATE INDEX IF NOT EXISTS idx_cg_scan_scanned_at ON public.career_guard_scan_results(scanned_at DESC);

-- 3. CAREER GUARD REPORTS
CREATE TABLE IF NOT EXISTS public.career_guard_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assessment_id UUID REFERENCES public.career_guard_assessments(id) ON DELETE SET NULL,
    report_category TEXT NOT NULL CHECK (
        report_category IN (
            'phishing_impersonation',
            'upfront_payment_demand',
            'credential_harvesting',
            'broken_or_suspicious_redirect',
            'other'
        )
    ),
    description TEXT NOT NULL CHECK (char_length(description) > 0 AND char_length(description) <= 1500),
    evidence_reference TEXT CHECK (evidence_reference IS NULL OR char_length(evidence_reference) <= 400),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'confirmed', 'dismissed')),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '90 days'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cg_reports_assessment_id ON public.career_guard_reports(assessment_id);
CREATE INDEX IF NOT EXISTS idx_cg_reports_status ON public.career_guard_reports(status);
CREATE INDEX IF NOT EXISTS idx_cg_reports_expires_at ON public.career_guard_reports(expires_at);
CREATE INDEX IF NOT EXISTS idx_cg_reports_created_at ON public.career_guard_reports(created_at DESC);

-- 4. TRANSIENT RATE LIMIT BUCKETS (Salted SHA-256 hashes only)
CREATE TABLE IF NOT EXISTS public.career_guard_rate_limits (
    bucket_key TEXT PRIMARY KEY,
    request_count INTEGER NOT NULL DEFAULT 1,
    window_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. RETENTION CLEANUP FUNCTION (Restricted: not executable by anon/authenticated)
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
END;
$$;

REVOKE ALL ON FUNCTION public.cleanup_expired_career_guard_data() FROM PUBLIC, anon, authenticated;

-- 6. ROW LEVEL SECURITY (Zero unrestricted anonymous reads or cross-user leakage)
REVOKE ALL ON public.career_guard_assessments, public.career_guard_scan_results, public.career_guard_reports, public.career_guard_rate_limits FROM anon, authenticated;

ALTER TABLE public.career_guard_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.career_guard_scan_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.career_guard_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.career_guard_rate_limits ENABLE ROW LEVEL SECURITY;

-- Deny all direct PostgREST access on private assessment/scan/rate-limit tables to anon & non-admin users.
-- Edge Functions mediate creation, URL scan updates, and capability-token-verified retrieval safely via service_role.
CREATE POLICY "No direct client access to career_guard_assessments"
    ON public.career_guard_assessments
    FOR ALL
    TO anon, authenticated
    USING (false)
    WITH CHECK (false);

CREATE POLICY "No direct client access to career_guard_scan_results"
    ON public.career_guard_scan_results
    FOR ALL
    TO anon, authenticated
    USING (false)
    WITH CHECK (false);

CREATE POLICY "No direct client access to career_guard_reports"
    ON public.career_guard_reports
    FOR ALL
    TO anon, authenticated
    USING (false)
    WITH CHECK (false);

CREATE POLICY "No direct client access to career_guard_rate_limits"
    ON public.career_guard_rate_limits
    FOR ALL
    TO anon, authenticated
    USING (false)
    WITH CHECK (false);
