-- ==============================================================================
-- Migration: Live Opportunities Rich Discovery Metadata (Phase 2)
-- Project: Opportunity Finder (https://opportunityfinder.tech)
--
-- Extends `public.live_opportunities` additively without breaking existing rows,
-- triggers, or Phase 1 RLS security invariants:
--   1. Compensation transparency (min, max, currency, period, confirmed vs estimated)
--   2. Granular discovery source trail & 3-stage verification statuses
--   3. Structured eligibility, batch, document, skill & job description arrays
--   4. Support `'upcoming'` lifecycle state alongside open/expiring_soon/closed/expired
--   5. Refreshes `public.active_live_opportunities` (`WITH (security_invoker = TRUE)`)
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. ADDITIVE COLUMNS ON public.live_opportunities
-- ------------------------------------------------------------------------------
ALTER TABLE public.live_opportunities
    ADD COLUMN IF NOT EXISTS compensation_min NUMERIC,
    ADD COLUMN IF NOT EXISTS compensation_max NUMERIC,
    ADD COLUMN IF NOT EXISTS compensation_currency TEXT,
    ADD COLUMN IF NOT EXISTS compensation_period TEXT,
    ADD COLUMN IF NOT EXISTS compensation_type TEXT NOT NULL DEFAULT 'unknown',
    ADD COLUMN IF NOT EXISTS original_source_platform TEXT NOT NULL DEFAULT 'company_website',
    ADD COLUMN IF NOT EXISTS source_verification_status TEXT NOT NULL DEFAULT 'unverified',
    ADD COLUMN IF NOT EXISTS company_verification_status TEXT NOT NULL DEFAULT 'unverified',
    ADD COLUMN IF NOT EXISTS destination_verification_status TEXT NOT NULL DEFAULT 'unverified',
    ADD COLUMN IF NOT EXISTS discovery_date TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS eligible_degrees TEXT[] NOT NULL DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS graduation_batches TEXT[] NOT NULL DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS experience_requirements TEXT,
    ADD COLUMN IF NOT EXISTS required_skills TEXT[] NOT NULL DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS required_documents TEXT[] NOT NULL DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS age_requirements TEXT,
    ADD COLUMN IF NOT EXISTS internship_duration TEXT,
    ADD COLUMN IF NOT EXISTS responsibilities TEXT[] NOT NULL DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS requirements TEXT[] NOT NULL DEFAULT '{}';

-- Backfill discovery_date conservatively on any existing rows from published_at/created_at
UPDATE public.live_opportunities
SET discovery_date = COALESCE(discovery_date, published_at, created_at)
WHERE discovery_date IS NULL;

-- Safe idempotent constraints
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'live_opportunities_comp_min_chk'
    ) THEN
        ALTER TABLE public.live_opportunities
            ADD CONSTRAINT live_opportunities_comp_min_chk
            CHECK (compensation_min IS NULL OR compensation_min >= 0);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'live_opportunities_comp_range_chk'
    ) THEN
        ALTER TABLE public.live_opportunities
            ADD CONSTRAINT live_opportunities_comp_range_chk
            CHECK (compensation_max IS NULL OR compensation_max >= COALESCE(compensation_min, 0));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'live_opportunities_comp_currency_chk'
    ) THEN
        ALTER TABLE public.live_opportunities
            ADD CONSTRAINT live_opportunities_comp_currency_chk
            CHECK (compensation_currency IS NULL OR char_length(btrim(compensation_currency)) BETWEEN 3 AND 8);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'live_opportunities_comp_period_chk'
    ) THEN
        ALTER TABLE public.live_opportunities
            ADD CONSTRAINT live_opportunities_comp_period_chk
            CHECK (
                compensation_period IS NULL
                OR compensation_period IN ('monthly', 'yearly', 'hourly', 'one_time', 'unknown')
            );
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'live_opportunities_comp_type_chk'
    ) THEN
        ALTER TABLE public.live_opportunities
            ADD CONSTRAINT live_opportunities_comp_type_chk
            CHECK (
                compensation_type IN (
                    'confirmed_in_hand',
                    'estimated_in_hand',
                    'stipend_confirmed',
                    'stipend_estimated',
                    'unpaid',
                    'unknown'
                )
            );
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'live_opportunities_source_platform_chk'
    ) THEN
        ALTER TABLE public.live_opportunities
            ADD CONSTRAINT live_opportunities_source_platform_chk
            CHECK (
                original_source_platform IN ('instagram', 'linkedin', 'company_website', 'telegram', 'other')
            );
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'live_opportunities_source_verif_chk'
    ) THEN
        ALTER TABLE public.live_opportunities
            ADD CONSTRAINT live_opportunities_source_verif_chk
            CHECK (
                source_verification_status IN ('verified', 'checked', 'pending', 'flagged', 'unverified')
            );
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'live_opportunities_company_verif_chk'
    ) THEN
        ALTER TABLE public.live_opportunities
            ADD CONSTRAINT live_opportunities_company_verif_chk
            CHECK (
                company_verification_status IN ('verified', 'checked', 'pending', 'unverified')
            );
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'live_opportunities_dest_verif_chk'
    ) THEN
        ALTER TABLE public.live_opportunities
            ADD CONSTRAINT live_opportunities_dest_verif_chk
            CHECK (
                destination_verification_status IN ('verified', 'checked', 'pending', 'unverified')
            );
    END IF;
END $$;

-- Extend opportunity_status constraint to also allow explicit 'upcoming' windows
ALTER TABLE public.live_opportunities
    DROP CONSTRAINT IF EXISTS live_opportunities_opportunity_status_check;

ALTER TABLE public.live_opportunities
    ADD CONSTRAINT live_opportunities_opportunity_status_check
    CHECK (opportunity_status IN ('upcoming', 'open', 'expiring_soon', 'expired', 'closed', 'archived'));

-- ------------------------------------------------------------------------------
-- 2. UPDATE BEFORE-WRITE TRIGGER FOR UPCOMING WINDOWS & BACKEND STATUS ACCURACY
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.before_live_opportunity_write()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_computed_deadline_state TEXT;
BEGIN
    NEW.company_name := btrim(NEW.company_name);
    NEW.title := btrim(NEW.title);
    NEW.slug := lower(btrim(NEW.slug));
    NEW.location := btrim(NEW.location);
    NEW.deadline_timezone := btrim(NEW.deadline_timezone);
    NEW.original_source_url := btrim(NEW.original_source_url);
    NEW.official_application_url := btrim(NEW.official_application_url);
    NEW.updated_at := NOW();

    IF NOT EXISTS (
        SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name = NEW.deadline_timezone
    ) THEN
        RAISE EXCEPTION 'Invalid deadline_timezone "%". Use a valid IANA timezone (e.g., Asia/Kolkata, UTC).', NEW.deadline_timezone
            USING ERRCODE = '22023';
    END IF;

    -- Separate review policy for unknown deadlines (never fabricate application_end_at)
    IF NEW.is_deadline_unknown IS TRUE THEN
        IF NEW.application_end_at IS NOT NULL THEN
            RAISE EXCEPTION 'Records with is_deadline_unknown = TRUE must keep application_end_at NULL.'
                USING ERRCODE = '22023';
        END IF;
        IF NEW.deadline_review_status = 'not_required' THEN
            NEW.deadline_review_status := 'pending_review';
        END IF;
        IF NEW.next_deadline_review_at IS NULL AND NEW.deadline_review_status IN ('pending_review', 'confirmed_ongoing') THEN
            NEW.next_deadline_review_at := NOW() + INTERVAL '14 days';
        END IF;
    ELSE
        NEW.deadline_review_status := 'not_required';
        NEW.next_deadline_review_at := NULL;
    END IF;

    -- Automatically mark future start window as 'upcoming' rather than 'open'
    IF NEW.application_start_at IS NOT NULL AND NEW.application_start_at > NOW() AND NEW.opportunity_status = 'open' THEN
        NEW.opportunity_status := 'upcoming';
    END IF;

    -- Prevent expired deadlines from being saved or activated as upcoming/open/expiring_soon
    IF NEW.is_deadline_unknown IS FALSE AND NEW.application_end_at IS NOT NULL THEN
        v_computed_deadline_state := public.check_opportunity_deadline_status(NEW.application_end_at, FALSE, INTERVAL '72 hours');
        IF NEW.opportunity_status IN ('upcoming', 'open', 'expiring_soon') THEN
            IF v_computed_deadline_state = 'expired' THEN
                RAISE EXCEPTION 'Expired opportunity cannot be marked active (application_end_at: %).', NEW.application_end_at
                    USING ERRCODE = '22023';
            END IF;
            IF v_computed_deadline_state = 'expiring_soon'
               AND NEW.opportunity_status = 'open'
               AND (NEW.application_start_at IS NULL OR NEW.application_start_at <= NOW()) THEN
                NEW.opportunity_status := 'expiring_soon';
            END IF;
        END IF;
    END IF;

    IF NEW.opportunity_status = 'expired' AND NEW.expired_at IS NULL THEN
        NEW.expired_at := NOW();
    END IF;
    IF NEW.opportunity_status = 'closed' AND NEW.closed_at IS NULL THEN
        NEW.closed_at := NOW();
    END IF;

    -- Guard publication vs verification & lifecycle states
    IF NEW.publication_status = 'published' THEN
        IF NEW.verification_status <> 'verified' THEN
            RAISE EXCEPTION 'Only verified opportunities can hold publication_status = published.'
                USING ERRCODE = '22023';
        END IF;

        IF TG_OP = 'INSERT' OR (TG_OP = 'UPDATE' AND OLD.publication_status <> 'published') THEN
            IF NEW.opportunity_status NOT IN ('upcoming', 'open', 'expiring_soon') THEN
                RAISE EXCEPTION 'Cannot publish an opportunity with status "%".', NEW.opportunity_status
                    USING ERRCODE = '22023';
            END IF;
            IF NEW.is_deadline_unknown IS FALSE AND NEW.application_end_at IS NOT NULL AND NEW.application_end_at <= NOW() THEN
                RAISE EXCEPTION 'Cannot publish an opportunity whose application deadline has already passed.'
                    USING ERRCODE = '22023';
            END IF;
            NEW.published_at := COALESCE(NEW.published_at, NOW());
            NEW.published_by := COALESCE(NEW.published_by, (SELECT auth.uid()));
        END IF;

        NEW.approved_at := COALESCE(NEW.approved_at, NOW());
        NEW.last_verified_at := COALESCE(NEW.last_verified_at, NOW());
    END IF;

    RETURN NEW;
END;
$$;

-- ------------------------------------------------------------------------------
-- 3. RLS POLICIES & SECURITY-INVOKER VIEW REFRESH
-- Allows anon & authenticated callers to see published, verified upcoming/open/
-- expiring_soon opportunities cleanly (and published closed/expired so UI can
-- display closed state with no active apply CTA without exposing drafts).
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Anon users read active verified published opportunities" ON public.live_opportunities;
CREATE POLICY "Anon users read active verified published opportunities"
    ON public.live_opportunities
    FOR SELECT
    TO anon
    USING (
        publication_status = 'published'
        AND verification_status = 'verified'
        AND opportunity_status IN ('upcoming', 'open', 'expiring_soon', 'closed', 'expired')
    );

DROP POLICY IF EXISTS "Authenticated users read active public or admin opportunities" ON public.live_opportunities;
CREATE POLICY "Authenticated users read active public or admin opportunities"
    ON public.live_opportunities
    FOR SELECT
    TO authenticated
    USING (
        (
            publication_status = 'published'
            AND verification_status = 'verified'
            AND opportunity_status IN ('upcoming', 'open', 'expiring_soon', 'closed', 'expired')
        )
        OR (SELECT private.is_live_opportunity_admin())
    );

-- Must DROP & recreate OR add columns at end; since columns changed, replace safely preserving security_invoker
DROP VIEW IF EXISTS public.active_live_opportunities;
CREATE VIEW public.active_live_opportunities
WITH (security_invoker = TRUE)
AS
SELECT
    id,
    company_id,
    company_name,
    company_website,
    title,
    slug,
    description,
    opportunity_type,
    location,
    country,
    state,
    city,
    work_mode,
    eligibility,
    employment_type,
    application_start_at,
    application_end_at,
    is_deadline_unknown,
    deadline_timezone,
    deadline_review_status,
    interview_date,
    reporting_time,
    walk_in_venue,
    original_source_url,
    official_application_url,
    contributor_name,
    contributor_social_url,
    verification_status,
    publication_status,
    opportunity_status,
    published_at,
    last_verified_at,
    created_at,
    updated_at,
    compensation_min,
    compensation_max,
    compensation_currency,
    compensation_period,
    compensation_type,
    original_source_platform,
    source_verification_status,
    company_verification_status,
    destination_verification_status,
    discovery_date,
    eligible_degrees,
    graduation_batches,
    experience_requirements,
    required_skills,
    required_documents,
    age_requirements,
    internship_duration,
    responsibilities,
    requirements
FROM public.live_opportunities
WHERE publication_status = 'published'
  AND verification_status = 'verified'
  AND opportunity_status IN ('upcoming', 'open', 'expiring_soon')
  AND (application_end_at IS NULL OR application_end_at > NOW());

REVOKE ALL ON public.active_live_opportunities FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.active_live_opportunities TO anon, authenticated, service_role;

-- Partial index to keep public reads across published statuses fast
CREATE INDEX IF NOT EXISTS idx_live_opp_public_published_board
    ON public.live_opportunities (opportunity_status, published_at DESC)
    WHERE publication_status = 'published' AND verification_status = 'verified';
