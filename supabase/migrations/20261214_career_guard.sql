-- ==============================================================================
-- CareerGuard by Opportunity Finder — Database Schema, RLS & Retention
-- Stores non-PII security assessment telemetry, scan results, and user reports.
-- ==============================================================================

-- 1. CAREER GUARD ASSESSMENTS
CREATE TABLE IF NOT EXISTS public.career_guard_assessments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    opportunity_type TEXT NOT NULL,
    company_name TEXT,
    source TEXT,
    questionnaire_answers JSONB NOT NULL DEFAULT '{}'::jsonb,
    submitted_url TEXT NOT NULL,
    normalized_domain TEXT,
    risk_level TEXT NOT NULL CHECK (
        risk_level IN (
            'Lower Risk – Verified Source',
            'Caution – Needs Verification',
            'High Risk – Suspicious Activity'
        )
    ),
    assessment_status TEXT NOT NULL DEFAULT 'completed' CHECK (
        assessment_status IN ('completed', 'partial_verification', 'failed_url')
    ),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cg_assessments_domain ON public.career_guard_assessments(normalized_domain);
CREATE INDEX IF NOT EXISTS idx_cg_assessments_risk_level ON public.career_guard_assessments(risk_level);
CREATE INDEX IF NOT EXISTS idx_cg_assessments_expires_at ON public.career_guard_assessments(expires_at);
CREATE INDEX IF NOT EXISTS idx_cg_assessments_created_at ON public.career_guard_assessments(created_at DESC);

-- 2. CAREER GUARD SCAN RESULTS
CREATE TABLE IF NOT EXISTS public.career_guard_scan_results (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    assessment_id UUID NOT NULL REFERENCES public.career_guard_assessments(id) ON DELETE CASCADE,
    domain_check JSONB NOT NULL DEFAULT '{}'::jsonb,
    reputation_check JSONB NOT NULL DEFAULT '{}'::jsonb,
    redirect_check JSONB NOT NULL DEFAULT '{}'::jsonb,
    official_domain_match JSONB NOT NULL DEFAULT '{}'::jsonb,
    technical_findings JSONB NOT NULL DEFAULT '[]'::jsonb,
    scanned_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cg_scan_assessment_id ON public.career_guard_scan_results(assessment_id);
CREATE INDEX IF NOT EXISTS idx_cg_scan_scanned_at ON public.career_guard_scan_results(scanned_at DESC);

-- 3. CAREER GUARD REPORTS
CREATE TABLE IF NOT EXISTS public.career_guard_reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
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
    description TEXT NOT NULL CHECK (char_length(description) <= 1500),
    evidence_reference TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'confirmed', 'dismissed')),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '90 days'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cg_reports_status ON public.career_guard_reports(status);
CREATE INDEX IF NOT EXISTS idx_cg_reports_expires_at ON public.career_guard_reports(expires_at);
CREATE INDEX IF NOT EXISTS idx_cg_reports_created_at ON public.career_guard_reports(created_at DESC);

-- 4. TRANSIENT RATE LIMIT BUCKETS (Stores salted SHA-256 hash only; never raw IPs)
CREATE TABLE IF NOT EXISTS public.career_guard_rate_limits (
    bucket_key TEXT PRIMARY KEY,
    request_count INTEGER NOT NULL DEFAULT 1,
    window_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. RETENTION CLEANUP FUNCTION
CREATE OR REPLACE FUNCTION public.cleanup_expired_career_guard_data()
RETURNS void AS $$
BEGIN
    DELETE FROM public.career_guard_assessments WHERE expires_at < NOW();
    DELETE FROM public.career_guard_reports WHERE expires_at < NOW();
    DELETE FROM public.career_guard_rate_limits WHERE window_started_at < (NOW() - INTERVAL '1 hour');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 6. ROW LEVEL SECURITY (RLS)
ALTER TABLE public.career_guard_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.career_guard_scan_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.career_guard_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.career_guard_rate_limits ENABLE ROW LEVEL SECURITY;

-- Public users cannot read other people's assessments or scan logs.
-- Edge Functions using service_role manage writes/reads safely.
CREATE POLICY "Admins can view and manage career_guard_assessments"
    ON public.career_guard_assessments
    FOR ALL
    TO authenticated
    USING (auth.jwt() ->> 'role' = 'service_role' OR auth.jwt() ->> 'email' LIKE '%@uttamkumar.com')
    WITH CHECK (auth.jwt() ->> 'role' = 'service_role' OR auth.jwt() ->> 'email' LIKE '%@uttamkumar.com');

CREATE POLICY "Admins can view and manage career_guard_scan_results"
    ON public.career_guard_scan_results
    FOR ALL
    TO authenticated
    USING (auth.jwt() ->> 'role' = 'service_role' OR auth.jwt() ->> 'email' LIKE '%@uttamkumar.com')
    WITH CHECK (auth.jwt() ->> 'role' = 'service_role' OR auth.jwt() ->> 'email' LIKE '%@uttamkumar.com');

-- Allow anonymous users to submit non-PII community reports while restricting reads to admins/service_role
CREATE POLICY "Public users can insert career_guard_reports"
    ON public.career_guard_reports
    FOR INSERT
    TO anon, authenticated
    WITH CHECK (char_length(description) > 0 AND char_length(description) <= 1500);

CREATE POLICY "Admins can view and manage career_guard_reports"
    ON public.career_guard_reports
    FOR ALL
    TO authenticated
    USING (auth.jwt() ->> 'role' = 'service_role' OR auth.jwt() ->> 'email' LIKE '%@uttamkumar.com')
    WITH CHECK (auth.jwt() ->> 'role' = 'service_role' OR auth.jwt() ->> 'email' LIKE '%@uttamkumar.com');

CREATE POLICY "Service role only for rate limits"
    ON public.career_guard_rate_limits
    FOR ALL
    TO authenticated
    USING (auth.jwt() ->> 'role' = 'service_role')
    WITH CHECK (auth.jwt() ->> 'role' = 'service_role');
