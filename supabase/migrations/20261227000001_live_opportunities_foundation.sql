-- ==============================================================================
-- Migration: Live Opportunities Database Foundation (Phase 1)
-- Project: Opportunity Finder (https://opportunityfinder.tech)
--
-- Creates:
--   1. private schema & private.admin_users + private.is_live_opportunity_admin()
--   2. public.opportunity_submissions (contributor intake + private PII)
--   3. public.live_opportunities (curated, verified, public-ready listings)
--   4. public.opportunity_status_history (immutable audit trail)
--   5. Lifecycle triggers, deadline/unknown-deadline safeguards, and secure
--      server-side moderation/publication RPC functions
--   6. Principle-of-least-privilege grants & Row Level Security (RLS) policies
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. PRIVATE SECURITY SCHEMA & ADMIN ALLOWLIST
-- Unexposed via PostgREST Data API. Holds admin allowlist and RLS/audit helpers.
-- ------------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS private;

REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

CREATE TABLE IF NOT EXISTS private.admin_users (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT CHECK (email IS NULL OR char_length(email) <= 320),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    notes TEXT CHECK (notes IS NULL OR char_length(notes) <= 500),
    granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE private.admin_users IS
    'Unexposed allowlist of authorized Opportunity Finder administrators for server-side and RLS moderation checks.';

ALTER TABLE private.admin_users ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE private.admin_users FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE private.admin_users TO service_role;

DROP TRIGGER IF EXISTS set_private_admin_users_updated_at ON private.admin_users;
CREATE TRIGGER set_private_admin_users_updated_at
    BEFORE UPDATE ON private.admin_users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- Helper evaluated inside RLS policies (initPlan-cacheable with SELECT wrapper).
-- Never trusts user-editable raw_user_meta_data; requires non-anonymous authenticated
-- user holding server-managed app_metadata.role = 'admin' or active private.admin_users row.
CREATE OR REPLACE FUNCTION private.is_live_opportunity_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT
        (SELECT auth.uid()) IS NOT NULL
        AND COALESCE(((SELECT auth.jwt()) ->> 'is_anonymous')::boolean, FALSE) = FALSE
        AND (
            ((SELECT auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
            OR EXISTS (
                SELECT 1
                FROM private.admin_users a
                WHERE a.user_id = (SELECT auth.uid())
                  AND a.is_active IS TRUE
            )
        );
$$;

REVOKE ALL ON FUNCTION private.is_live_opportunity_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_live_opportunity_admin() TO authenticated, service_role;

-- Internal authorization guard for privileged moderation & lifecycle RPCs.
-- Inside SECURITY DEFINER callers, current_user is always the function owner,
-- so we inspect Postgres's active role GUC (`current_setting('role', TRUE)`),
-- session_user (for direct DBA/migration sessions), and non-anonymous admin JWT/table state.
CREATE OR REPLACE FUNCTION private.assert_live_opportunity_operator()
RETURNS VOID
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_guc_role TEXT := NULLIF(current_setting('role', TRUE), 'none');
BEGIN
    IF v_guc_role = 'service_role' THEN
        RETURN;
    END IF;

    IF (v_guc_role IS NULL OR v_guc_role IN ('postgres', 'supabase_admin'))
       AND session_user IN ('postgres', 'supabase_admin') THEN
        RETURN;
    END IF;

    IF private.is_live_opportunity_admin() THEN
        RETURN;
    END IF;

    RAISE EXCEPTION 'Forbidden: admin or service_role authorization is required.'
        USING ERRCODE = '42501';
END;
$$;

REVOKE ALL ON FUNCTION private.assert_live_opportunity_operator() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.assert_live_opportunity_operator() TO authenticated, service_role;

-- Shared URL-friendly slug helper used when publishing submissions.
CREATE OR REPLACE FUNCTION private.slugify_live_opportunity(p_company TEXT, p_title TEXT, p_id UUID)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
    SELECT
        COALESCE(
            NULLIF(
                left(
                    trim(both '-' FROM regexp_replace(lower(concat_ws('-', p_company, p_title)), '[^a-z0-9]+', '-', 'g')),
                    180
                ),
                ''
            ),
            'opportunity'
        )
        || '-' || substr(replace(p_id::text, '-', ''), 1, 8);
$$;

REVOKE ALL ON FUNCTION private.slugify_live_opportunity(TEXT, TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.slugify_live_opportunity(TEXT, TEXT, UUID) TO service_role;

-- ------------------------------------------------------------------------------
-- 2. OPPORTUNITY SUBMISSIONS TABLE
-- Community-contributed jobs, internships, walk-in drives & campus drives.
-- Private contributor contact information (email) is isolated exclusively here.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.opportunity_submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Company identity (optional link to existing curated public.companies.id)
    company_id TEXT REFERENCES public.companies(id) ON DELETE SET NULL,
    company_name TEXT NOT NULL CHECK (char_length(btrim(company_name)) BETWEEN 1 AND 200),
    company_website TEXT CHECK (
        company_website IS NULL
        OR (char_length(company_website) BETWEEN 10 AND 500 AND company_website ~* '^https?://[^\s]+$')
    ),

    -- Core opportunity metadata
    title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 2 AND 240),
    description TEXT NOT NULL DEFAULT '' CHECK (char_length(description) <= 10000),
    opportunity_type TEXT NOT NULL CHECK (
        opportunity_type IN (
            'job',
            'internship',
            'walk_in_drive',
            'campus_drive',
            'off_campus_drive',
            'apprenticeship',
            'other'
        )
    ),
    location TEXT NOT NULL CHECK (char_length(btrim(location)) BETWEEN 1 AND 240),
    country TEXT CHECK (country IS NULL OR char_length(btrim(country)) <= 100),
    state TEXT CHECK (state IS NULL OR char_length(btrim(state)) <= 100),
    city TEXT CHECK (city IS NULL OR char_length(btrim(city)) <= 100),
    work_mode TEXT NOT NULL DEFAULT 'On-site' CHECK (work_mode IN ('Remote', 'Hybrid', 'On-site')),
    eligibility TEXT NOT NULL DEFAULT '' CHECK (char_length(eligibility) <= 2000),
    employment_type TEXT NOT NULL DEFAULT 'Full-time' CHECK (
        employment_type IN (
            'Full-time',
            'Part-time',
            'Internship',
            'Contract',
            'Walk-in / Drive',
            'Apprenticeship',
            'Other'
        )
    ),

    -- Deadlines & walk-in drive details (never fabricate missing deadlines)
    application_start_at TIMESTAMPTZ,
    application_end_at TIMESTAMPTZ,
    is_deadline_unknown BOOLEAN NOT NULL DEFAULT FALSE,
    deadline_timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata' CHECK (
        char_length(btrim(deadline_timezone)) BETWEEN 2 AND 64
    ),
    interview_date DATE,
    reporting_time TEXT CHECK (reporting_time IS NULL OR char_length(btrim(reporting_time)) <= 80),
    walk_in_venue TEXT CHECK (walk_in_venue IS NULL OR char_length(btrim(walk_in_venue)) <= 500),

    -- Verification & official application links
    original_source_url TEXT CHECK (
        original_source_url IS NULL
        OR (char_length(original_source_url) BETWEEN 10 AND 2048 AND original_source_url ~* '^https?://[^\s]+$')
    ),
    official_application_url TEXT CHECK (
        official_application_url IS NULL
        OR (char_length(official_application_url) BETWEEN 10 AND 2048 AND official_application_url ~* '^https?://[^\s]+$')
    ),

    -- Contributor details (contributor_email is strictly private)
    submitted_by_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    contributor_name TEXT NOT NULL CHECK (char_length(btrim(contributor_name)) BETWEEN 1 AND 120),
    contributor_email TEXT NOT NULL CHECK (
        char_length(contributor_email) BETWEEN 5 AND 320
        AND contributor_email ~* '^[^\s@]+@[^\s@]+\.[^\s@]+$'
    ),
    contributor_social_url TEXT CHECK (
        contributor_social_url IS NULL
        OR (char_length(contributor_social_url) BETWEEN 10 AND 500 AND contributor_social_url ~* '^https?://[^\s]+$')
    ),

    -- Separate moderation & verification statuses
    submission_status TEXT NOT NULL DEFAULT 'pending' CHECK (
        submission_status IN ('pending', 'under_review', 'approved', 'rejected', 'needs_correction')
    ),
    verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK (
        verification_status IN ('verified', 'needs_review', 'unverified')
    ),

    -- Admin review / approval audit fields
    reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    review_notes TEXT CHECK (review_notes IS NULL OR char_length(review_notes) <= 2000),
    rejection_reason TEXT CHECK (rejection_reason IS NULL OR char_length(rejection_reason) <= 1000),
    approved_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT opportunity_submissions_deadline_unknown_chk CHECK (
        (is_deadline_unknown = FALSE) OR (application_end_at IS NULL)
    ),
    CONSTRAINT opportunity_submissions_date_order_chk CHECK (
        application_start_at IS NULL
        OR application_end_at IS NULL
        OR application_end_at >= application_start_at
    ),
    CONSTRAINT opportunity_submissions_has_url_chk CHECK (
        original_source_url IS NOT NULL OR official_application_url IS NOT NULL
    ),
    CONSTRAINT opportunity_submissions_rejection_reason_chk CHECK (
        submission_status <> 'rejected'
        OR (rejection_reason IS NOT NULL AND char_length(btrim(rejection_reason)) > 0)
    ),
    CONSTRAINT opportunity_submissions_correction_notes_chk CHECK (
        submission_status <> 'needs_correction'
        OR (review_notes IS NOT NULL AND char_length(btrim(review_notes)) > 0)
    )
);

COMMENT ON TABLE public.opportunity_submissions IS
    'Moderated contributor intake queue for live jobs, internships, walk-in drives, and campus recruitment drives. Private contributor emails are never publicly exposed.';

-- Foreign key & query indexes
CREATE INDEX IF NOT EXISTS idx_opp_sub_company_id
    ON public.opportunity_submissions (company_id)
    WHERE company_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_opp_sub_submitted_by_user_id
    ON public.opportunity_submissions (submitted_by_user_id)
    WHERE submitted_by_user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_opp_sub_reviewed_by
    ON public.opportunity_submissions (reviewed_by)
    WHERE reviewed_by IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_opp_sub_moderation_queue
    ON public.opportunity_submissions (submission_status, verification_status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_opp_sub_active_queue_partial
    ON public.opportunity_submissions (created_at DESC)
    WHERE submission_status IN ('pending', 'under_review', 'needs_correction');

CREATE INDEX IF NOT EXISTS idx_opp_sub_official_url
    ON public.opportunity_submissions (official_application_url)
    WHERE official_application_url IS NOT NULL;

-- ------------------------------------------------------------------------------
-- 3. LIVE OPPORTUNITIES TABLE
-- Publicly curated, verified opportunities.
-- Strictly separates verification_status, publication_status, and opportunity_status.
-- Omits contributor_email so public reads can never expose private contact PII.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.live_opportunities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Links back to original contributor submission (1:1 max) & company directory
    submission_id UUID UNIQUE REFERENCES public.opportunity_submissions(id) ON DELETE SET NULL,
    company_id TEXT REFERENCES public.companies(id) ON DELETE SET NULL,
    company_name TEXT NOT NULL CHECK (char_length(btrim(company_name)) BETWEEN 1 AND 200),
    company_website TEXT CHECK (
        company_website IS NULL
        OR (char_length(company_website) BETWEEN 10 AND 500 AND company_website ~* '^https?://[^\s]+$')
    ),

    -- Opportunity content
    title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 2 AND 240),
    slug TEXT UNIQUE NOT NULL CHECK (
        char_length(btrim(slug)) BETWEEN 3 AND 260
        AND slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
    ),
    description TEXT NOT NULL DEFAULT '' CHECK (char_length(description) <= 10000),
    opportunity_type TEXT NOT NULL CHECK (
        opportunity_type IN (
            'job',
            'internship',
            'walk_in_drive',
            'campus_drive',
            'off_campus_drive',
            'apprenticeship',
            'other'
        )
    ),
    location TEXT NOT NULL CHECK (char_length(btrim(location)) BETWEEN 1 AND 240),
    country TEXT CHECK (country IS NULL OR char_length(btrim(country)) <= 100),
    state TEXT CHECK (state IS NULL OR char_length(btrim(state)) <= 100),
    city TEXT CHECK (city IS NULL OR char_length(btrim(city)) <= 100),
    work_mode TEXT NOT NULL DEFAULT 'On-site' CHECK (work_mode IN ('Remote', 'Hybrid', 'On-site')),
    eligibility TEXT NOT NULL DEFAULT '' CHECK (char_length(eligibility) <= 2000),
    employment_type TEXT NOT NULL DEFAULT 'Full-time' CHECK (
        employment_type IN (
            'Full-time',
            'Part-time',
            'Internship',
            'Contract',
            'Walk-in / Drive',
            'Apprenticeship',
            'Other'
        )
    ),

    -- Application schedule & explicit unknown-deadline review policy
    application_start_at TIMESTAMPTZ,
    application_end_at TIMESTAMPTZ,
    is_deadline_unknown BOOLEAN NOT NULL DEFAULT FALSE,
    deadline_timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata' CHECK (
        char_length(btrim(deadline_timezone)) BETWEEN 2 AND 64
    ),
    deadline_review_status TEXT NOT NULL DEFAULT 'not_required' CHECK (
        deadline_review_status IN ('not_required', 'pending_review', 'confirmed_ongoing', 'stale_review_needed')
    ),
    next_deadline_review_at TIMESTAMPTZ,

    -- Walk-in / interview logistics
    interview_date DATE,
    reporting_time TEXT CHECK (reporting_time IS NULL OR char_length(btrim(reporting_time)) <= 80),
    walk_in_venue TEXT CHECK (walk_in_venue IS NULL OR char_length(btrim(walk_in_venue)) <= 500),

    -- Verified source & application portals
    original_source_url TEXT NOT NULL CHECK (
        char_length(original_source_url) BETWEEN 10 AND 2048
        AND original_source_url ~* '^https?://[^\s]+$'
    ),
    official_application_url TEXT NOT NULL CHECK (
        char_length(official_application_url) BETWEEN 10 AND 2048
        AND official_application_url ~* '^https?://[^\s]+$'
    ),

    -- Public attribution (optional display; never stores contributor_email)
    contributor_name TEXT CHECK (contributor_name IS NULL OR char_length(btrim(contributor_name)) <= 120),
    contributor_social_url TEXT CHECK (
        contributor_social_url IS NULL
        OR (char_length(contributor_social_url) BETWEEN 10 AND 500 AND contributor_social_url ~* '^https?://[^\s]+$')
    ),

    -- Three orthogonal status domains (verification != publication != lifecycle)
    verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK (
        verification_status IN ('verified', 'needs_review', 'unverified')
    ),
    publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (
        publication_status IN ('draft', 'published', 'unpublished')
    ),
    opportunity_status TEXT NOT NULL DEFAULT 'open' CHECK (
        opportunity_status IN ('open', 'expiring_soon', 'expired', 'closed', 'archived')
    ),

    -- Approval & publication audit metadata
    approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    approved_by_role TEXT CHECK (
        approved_by_role IS NULL OR approved_by_role IN ('admin', 'service_role', 'postgres')
    ),
    approved_at TIMESTAMPTZ,
    approval_notes TEXT CHECK (approval_notes IS NULL OR char_length(approval_notes) <= 2000),
    published_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    published_at TIMESTAMPTZ,
    last_verified_at TIMESTAMPTZ,
    expired_at TIMESTAMPTZ,
    closed_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT live_opportunities_deadline_unknown_chk CHECK (
        (is_deadline_unknown = FALSE AND deadline_review_status = 'not_required')
        OR (
            is_deadline_unknown = TRUE
            AND application_end_at IS NULL
            AND deadline_review_status IN ('pending_review', 'confirmed_ongoing', 'stale_review_needed')
        )
    ),
    CONSTRAINT live_opportunities_date_order_chk CHECK (
        application_start_at IS NULL
        OR application_end_at IS NULL
        OR application_end_at >= application_start_at
    ),
    CONSTRAINT live_opportunities_published_requires_verified_chk CHECK (
        publication_status <> 'published'
        OR (verification_status = 'verified' AND published_at IS NOT NULL)
    )
);

COMMENT ON TABLE public.live_opportunities IS
    'Curated live jobs, internships, walk-in drives, and campus drives. Verification status, publication status, and active deadline lifecycle are strictly separated.';

-- Foreign key, partial public-feed, sweeper, and admin indexes
CREATE INDEX IF NOT EXISTS idx_live_opp_company_id
    ON public.live_opportunities (company_id)
    WHERE company_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_live_opp_approved_by
    ON public.live_opportunities (approved_by)
    WHERE approved_by IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_live_opp_published_by
    ON public.live_opportunities (published_by)
    WHERE published_by IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_live_opp_public_active_recent
    ON public.live_opportunities (published_at DESC, application_end_at ASC NULLS LAST)
    WHERE publication_status = 'published'
      AND verification_status = 'verified'
      AND opportunity_status IN ('open', 'expiring_soon');

CREATE INDEX IF NOT EXISTS idx_live_opp_public_type_active
    ON public.live_opportunities (opportunity_type, published_at DESC)
    WHERE publication_status = 'published'
      AND verification_status = 'verified'
      AND opportunity_status IN ('open', 'expiring_soon');

CREATE INDEX IF NOT EXISTS idx_live_opp_deadline_sweep
    ON public.live_opportunities (application_end_at ASC)
    WHERE is_deadline_unknown = FALSE
      AND application_end_at IS NOT NULL
      AND opportunity_status IN ('open', 'expiring_soon');

CREATE INDEX IF NOT EXISTS idx_live_opp_unknown_deadline_review
    ON public.live_opportunities (deadline_review_status, next_deadline_review_at ASC)
    WHERE is_deadline_unknown = TRUE
      AND opportunity_status IN ('open', 'expiring_soon');

CREATE INDEX IF NOT EXISTS idx_live_opp_admin_board
    ON public.live_opportunities (publication_status, verification_status, opportunity_status, updated_at DESC);

-- ------------------------------------------------------------------------------
-- 4. OPPORTUNITY STATUS HISTORY TABLE
-- Append-only audit log recording all submission, verification, publication,
-- opportunity lifecycle, and unknown-deadline review status transitions.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.opportunity_status_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type TEXT NOT NULL CHECK (entity_type IN ('submission', 'opportunity')),
    submission_id UUID REFERENCES public.opportunity_submissions(id) ON DELETE CASCADE,
    opportunity_id UUID REFERENCES public.live_opportunities(id) ON DELETE CASCADE,
    status_domain TEXT NOT NULL CHECK (
        status_domain IN ('submission', 'verification', 'opportunity', 'publication', 'deadline_review')
    ),
    previous_status TEXT,
    new_status TEXT NOT NULL CHECK (char_length(btrim(new_status)) > 0),
    reason TEXT CHECK (reason IS NULL OR char_length(reason) <= 1000),
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    changed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    changed_by_role TEXT NOT NULL DEFAULT 'system' CHECK (
        changed_by_role IN ('system', 'admin', 'service_role', 'postgres', 'contributor')
    ),
    changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT opportunity_status_history_target_chk CHECK (
        (entity_type = 'submission' AND submission_id IS NOT NULL)
        OR (entity_type = 'opportunity' AND opportunity_id IS NOT NULL)
    )
);

COMMENT ON TABLE public.opportunity_status_history IS
    'Append-only audit trail for submission moderation, verification, publication, and opportunity deadline lifecycle transitions.';

CREATE INDEX IF NOT EXISTS idx_opp_hist_submission_id
    ON public.opportunity_status_history (submission_id, changed_at DESC)
    WHERE submission_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_opp_hist_opportunity_id
    ON public.opportunity_status_history (opportunity_id, changed_at DESC)
    WHERE opportunity_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_opp_hist_changed_by
    ON public.opportunity_status_history (changed_by)
    WHERE changed_by IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_opp_hist_changed_at
    ON public.opportunity_status_history (changed_at DESC);

-- ------------------------------------------------------------------------------
-- 5. LIFECYCLE HELPERS, VALIDATION TRIGGERS & AUDIT TRIGGERS
-- ------------------------------------------------------------------------------

-- Reusable read-only deadline evaluation helper.
-- Unknown deadlines (p_is_deadline_unknown = TRUE or p_end_at IS NULL) never auto-expire.
CREATE OR REPLACE FUNCTION public.check_opportunity_deadline_status(
    p_end_at TIMESTAMPTZ,
    p_is_deadline_unknown BOOLEAN,
    p_expiring_window INTERVAL DEFAULT INTERVAL '72 hours'
)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
    SELECT CASE
        WHEN COALESCE(p_is_deadline_unknown, FALSE) IS TRUE OR p_end_at IS NULL THEN 'open'
        WHEN p_end_at <= NOW() THEN 'expired'
        WHEN p_end_at <= (NOW() + COALESCE(p_expiring_window, INTERVAL '72 hours')) THEN 'expiring_soon'
        ELSE 'open'
    END;
$$;

REVOKE ALL ON FUNCTION public.check_opportunity_deadline_status(TIMESTAMPTZ, BOOLEAN, INTERVAL) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_opportunity_deadline_status(TIMESTAMPTZ, BOOLEAN, INTERVAL) TO anon, authenticated, service_role;

-- Validation & normalization trigger on opportunity_submissions.
CREATE OR REPLACE FUNCTION private.before_opportunity_submission_write()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    NEW.company_name := btrim(NEW.company_name);
    NEW.title := btrim(NEW.title);
    NEW.location := btrim(NEW.location);
    NEW.contributor_name := btrim(NEW.contributor_name);
    NEW.contributor_email := lower(btrim(NEW.contributor_email));
    NEW.deadline_timezone := btrim(NEW.deadline_timezone);
    NEW.updated_at := NOW();

    IF NEW.original_source_url IS NOT NULL THEN
        NEW.original_source_url := btrim(NEW.original_source_url);
    END IF;
    IF NEW.official_application_url IS NOT NULL THEN
        NEW.official_application_url := btrim(NEW.official_application_url);
    END IF;
    IF NEW.contributor_social_url IS NOT NULL THEN
        NEW.contributor_social_url := btrim(NEW.contributor_social_url);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name = NEW.deadline_timezone
    ) THEN
        RAISE EXCEPTION 'Invalid deadline_timezone "%". Use a valid IANA timezone (e.g., Asia/Kolkata, UTC).', NEW.deadline_timezone
            USING ERRCODE = '22023';
    END IF;

    IF NEW.is_deadline_unknown IS TRUE AND NEW.application_end_at IS NOT NULL THEN
        RAISE EXCEPTION 'Unknown-deadline submissions must leave application_end_at NULL instead of inventing a date.'
            USING ERRCODE = '22023';
    END IF;

    IF NEW.submission_status = 'approved' AND NEW.approved_at IS NULL THEN
        NEW.approved_at := NOW();
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_before_opp_sub_write ON public.opportunity_submissions;
CREATE TRIGGER trg_before_opp_sub_write
    BEFORE INSERT OR UPDATE ON public.opportunity_submissions
    FOR EACH ROW
    EXECUTE FUNCTION private.before_opportunity_submission_write();

-- Automatic submission audit logger into opportunity_status_history.
CREATE OR REPLACE FUNCTION private.log_opportunity_submission_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_actor_id UUID := (SELECT auth.uid());
    v_guc_role TEXT := NULLIF(current_setting('role', TRUE), 'none');
    v_actor_role TEXT;
    v_reason TEXT;
BEGIN
    v_actor_role := CASE
        WHEN v_guc_role = 'service_role' THEN 'service_role'
        WHEN v_actor_id IS NOT NULL AND private.is_live_opportunity_admin() THEN 'admin'
        WHEN (v_guc_role IS NULL OR v_guc_role IN ('postgres', 'supabase_admin'))
             AND session_user IN ('postgres', 'supabase_admin') THEN 'postgres'
        ELSE 'contributor'
    END;

    IF TG_OP = 'INSERT' THEN
        INSERT INTO public.opportunity_status_history (
            entity_type, submission_id, status_domain, previous_status, new_status,
            reason, changed_by, changed_by_role, metadata
        )
        VALUES (
            'submission', NEW.id, 'submission', NULL, NEW.submission_status,
            'Initial contributor submission recorded.', v_actor_id, v_actor_role,
            jsonb_build_object('verification_status', NEW.verification_status, 'opportunity_type', NEW.opportunity_type)
        );
        RETURN NEW;
    END IF;

    IF NEW.submission_status IS DISTINCT FROM OLD.submission_status THEN
        v_reason := COALESCE(NULLIF(NEW.rejection_reason, ''), NULLIF(NEW.review_notes, ''), 'Submission status updated.');
        INSERT INTO public.opportunity_status_history (
            entity_type, submission_id, status_domain, previous_status, new_status,
            reason, changed_by, changed_by_role
        )
        VALUES (
            'submission', NEW.id, 'submission', OLD.submission_status, NEW.submission_status,
            left(v_reason, 1000), v_actor_id, v_actor_role
        );
    END IF;

    IF NEW.verification_status IS DISTINCT FROM OLD.verification_status THEN
        INSERT INTO public.opportunity_status_history (
            entity_type, submission_id, status_domain, previous_status, new_status,
            reason, changed_by, changed_by_role
        )
        VALUES (
            'submission', NEW.id, 'verification', OLD.verification_status, NEW.verification_status,
            left(COALESCE(NULLIF(NEW.review_notes, ''), 'Submission verification status updated.'), 1000),
            v_actor_id, v_actor_role
        );
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_log_opp_sub_changes ON public.opportunity_submissions;
CREATE TRIGGER trg_log_opp_sub_changes
    AFTER INSERT OR UPDATE ON public.opportunity_submissions
    FOR EACH ROW
    EXECUTE FUNCTION private.log_opportunity_submission_changes();

-- Validation, deadline safeguard, and publication guard trigger on live_opportunities.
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

    -- Prevent expired deadlines from being saved or activated as open/expiring_soon
    IF NEW.is_deadline_unknown IS FALSE AND NEW.application_end_at IS NOT NULL THEN
        v_computed_deadline_state := public.check_opportunity_deadline_status(NEW.application_end_at, FALSE, INTERVAL '72 hours');
        IF NEW.opportunity_status IN ('open', 'expiring_soon') THEN
            IF v_computed_deadline_state = 'expired' THEN
                RAISE EXCEPTION 'Expired opportunity cannot be marked open or expiring_soon (application_end_at: %).', NEW.application_end_at
                    USING ERRCODE = '22023';
            END IF;
            IF v_computed_deadline_state = 'expiring_soon' AND NEW.opportunity_status = 'open' THEN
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
            IF NEW.opportunity_status NOT IN ('open', 'expiring_soon') THEN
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

DROP TRIGGER IF EXISTS trg_before_live_opp_write ON public.live_opportunities;
CREATE TRIGGER trg_before_live_opp_write
    BEFORE INSERT OR UPDATE ON public.live_opportunities
    FOR EACH ROW
    EXECUTE FUNCTION private.before_live_opportunity_write();

-- Automatic live_opportunities audit logger into opportunity_status_history.
CREATE OR REPLACE FUNCTION private.log_live_opportunity_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_actor_id UUID := (SELECT auth.uid());
    v_guc_role TEXT := NULLIF(current_setting('role', TRUE), 'none');
    v_actor_role TEXT;
BEGIN
    v_actor_role := CASE
        WHEN current_setting('app.lifecycle_actor_role', TRUE) = 'system' THEN 'system'
        WHEN v_guc_role = 'service_role' THEN 'service_role'
        WHEN v_actor_id IS NOT NULL AND private.is_live_opportunity_admin() THEN 'admin'
        WHEN (v_guc_role IS NULL OR v_guc_role IN ('postgres', 'supabase_admin'))
             AND session_user IN ('postgres', 'supabase_admin') THEN 'postgres'
        ELSE 'system'
    END;

    IF TG_OP = 'INSERT' THEN
        INSERT INTO public.opportunity_status_history (
            entity_type, submission_id, opportunity_id, status_domain, previous_status, new_status,
            reason, changed_by, changed_by_role, metadata
        )
        VALUES (
            'opportunity', NEW.submission_id, NEW.id, 'opportunity', NULL, NEW.opportunity_status,
            COALESCE(NULLIF(NEW.approval_notes, ''), 'Live opportunity record created.'),
            COALESCE(NEW.approved_by, v_actor_id), v_actor_role,
            jsonb_build_object(
                'verification_status', NEW.verification_status,
                'publication_status', NEW.publication_status,
                'is_deadline_unknown', NEW.is_deadline_unknown
            )
        );
        RETURN NEW;
    END IF;

    IF NEW.opportunity_status IS DISTINCT FROM OLD.opportunity_status THEN
        INSERT INTO public.opportunity_status_history (
            entity_type, submission_id, opportunity_id, status_domain, previous_status, new_status,
            reason, changed_by, changed_by_role
        )
        VALUES (
            'opportunity', NEW.submission_id, NEW.id, 'opportunity', OLD.opportunity_status, NEW.opportunity_status,
            CASE
                WHEN NEW.opportunity_status = 'expired' THEN 'Application deadline elapsed.'
                WHEN NEW.opportunity_status = 'expiring_soon' THEN 'Application deadline within expiring-soon threshold.'
                ELSE COALESCE(NULLIF(NEW.approval_notes, ''), 'Opportunity lifecycle status updated.')
            END,
            v_actor_id, v_actor_role
        );
    END IF;

    IF NEW.publication_status IS DISTINCT FROM OLD.publication_status THEN
        INSERT INTO public.opportunity_status_history (
            entity_type, submission_id, opportunity_id, status_domain, previous_status, new_status,
            reason, changed_by, changed_by_role
        )
        VALUES (
            'opportunity', NEW.submission_id, NEW.id, 'publication', OLD.publication_status, NEW.publication_status,
            'Publication visibility updated.', v_actor_id, v_actor_role
        );
    END IF;

    IF NEW.verification_status IS DISTINCT FROM OLD.verification_status THEN
        INSERT INTO public.opportunity_status_history (
            entity_type, submission_id, opportunity_id, status_domain, previous_status, new_status,
            reason, changed_by, changed_by_role
        )
        VALUES (
            'opportunity', NEW.submission_id, NEW.id, 'verification', OLD.verification_status, NEW.verification_status,
            'Verification state updated.', v_actor_id, v_actor_role
        );
    END IF;

    IF NEW.deadline_review_status IS DISTINCT FROM OLD.deadline_review_status THEN
        INSERT INTO public.opportunity_status_history (
            entity_type, submission_id, opportunity_id, status_domain, previous_status, new_status,
            reason, changed_by, changed_by_role
        )
        VALUES (
            'opportunity', NEW.submission_id, NEW.id, 'deadline_review', OLD.deadline_review_status, NEW.deadline_review_status,
            'Unknown-deadline review state updated.', v_actor_id, v_actor_role
        );
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_log_live_opp_changes ON public.live_opportunities;
CREATE TRIGGER trg_log_live_opp_changes
    AFTER INSERT OR UPDATE ON public.live_opportunities
    FOR EACH ROW
    EXECUTE FUNCTION private.log_live_opportunity_changes();

-- ------------------------------------------------------------------------------
-- 6. SERVER-SIDE MODERATION, APPROVAL, PUBLICATION & LIFECYCLE FUNCTIONS
-- Callable only by authorized admin or service_role/postgres.
-- ------------------------------------------------------------------------------

-- Synchronizes deadlines without fabricating dates for unknown-deadline items.
CREATE OR REPLACE FUNCTION public.sync_live_opportunity_lifecycles(
    p_expiring_window INTERVAL DEFAULT INTERVAL '72 hours',
    p_unknown_review_days INTEGER DEFAULT 14
)
RETURNS TABLE (
    expired_count INTEGER,
    expiring_soon_count INTEGER,
    unknown_deadline_flagged_count INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_expired INTEGER := 0;
    v_expiring INTEGER := 0;
    v_flagged INTEGER := 0;
BEGIN
    PERFORM private.assert_live_opportunity_operator();
    PERFORM set_config('app.lifecycle_actor_role', 'system', TRUE);

    -- 1. Move elapsed known-deadline opportunities from open/expiring_soon -> expired
    WITH expired_rows AS (
        UPDATE public.live_opportunities
        SET
            opportunity_status = 'expired',
            expired_at = COALESCE(expired_at, NOW())
        WHERE is_deadline_unknown IS FALSE
          AND application_end_at IS NOT NULL
          AND application_end_at <= NOW()
          AND opportunity_status IN ('open', 'expiring_soon')
        RETURNING id
    )
    SELECT count(*)::integer INTO v_expired FROM expired_rows;

    -- 2. Move open known-deadline opportunities entering the closing window -> expiring_soon
    WITH expiring_rows AS (
        UPDATE public.live_opportunities
        SET opportunity_status = 'expiring_soon'
        WHERE is_deadline_unknown IS FALSE
          AND application_end_at IS NOT NULL
          AND application_end_at > NOW()
          AND application_end_at <= (NOW() + COALESCE(p_expiring_window, INTERVAL '72 hours'))
          AND opportunity_status = 'open'
        RETURNING id
    )
    SELECT count(*)::integer INTO v_expiring FROM expiring_rows;

    -- 3. Unknown-deadline policy: NEVER expire automatically by inventing dates.
    -- Instead mark overdue unknown-deadline records as needing admin verification.
    WITH stale_unknown_rows AS (
        UPDATE public.live_opportunities
        SET deadline_review_status = 'stale_review_needed'
        WHERE is_deadline_unknown IS TRUE
          AND application_end_at IS NULL
          AND opportunity_status IN ('open', 'expiring_soon')
          AND deadline_review_status IN ('pending_review', 'confirmed_ongoing')
          AND COALESCE(
              next_deadline_review_at,
              COALESCE(published_at, created_at) + make_interval(days => GREATEST(1, COALESCE(p_unknown_review_days, 14)))
          ) <= NOW()
        RETURNING id
    )
    SELECT count(*)::integer INTO v_flagged FROM stale_unknown_rows;

    RETURN QUERY SELECT v_expired, v_expiring, v_flagged;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_live_opportunity_lifecycles(INTERVAL, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sync_live_opportunity_lifecycles(INTERVAL, INTEGER) TO authenticated, service_role;

-- Moderates a submission to under_review, needs_correction, or rejected.
CREATE OR REPLACE FUNCTION public.review_opportunity_submission(
    p_submission_id UUID,
    p_new_status TEXT,
    p_verification_status TEXT DEFAULT NULL,
    p_review_notes TEXT DEFAULT NULL,
    p_rejection_reason TEXT DEFAULT NULL
)
RETURNS public.opportunity_submissions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_sub public.opportunity_submissions;
    v_actor UUID := (SELECT auth.uid());
BEGIN
    PERFORM private.assert_live_opportunity_operator();

    IF p_new_status NOT IN ('under_review', 'rejected', 'needs_correction') THEN
        RAISE EXCEPTION 'Use approve_and_publish_submission() for approvals; review status "%" is invalid here.', p_new_status
            USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_sub
    FROM public.opportunity_submissions
    WHERE id = p_submission_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Submission % not found.', p_submission_id
            USING ERRCODE = 'P0002';
    END IF;

    IF v_sub.submission_status = 'approved' THEN
        RAISE EXCEPTION 'Approved submission % cannot be reverted via review_opportunity_submission().', p_submission_id
            USING ERRCODE = '22023';
    END IF;

    UPDATE public.opportunity_submissions
    SET
        submission_status = p_new_status,
        verification_status = COALESCE(p_verification_status, verification_status),
        reviewed_by = COALESCE(v_actor, reviewed_by),
        reviewed_at = NOW(),
        review_notes = COALESCE(p_review_notes, review_notes),
        rejection_reason = CASE
            WHEN p_new_status = 'rejected' THEN COALESCE(p_rejection_reason, rejection_reason)
            ELSE rejection_reason
        END
    WHERE id = p_submission_id
    RETURNING * INTO v_sub;

    RETURN v_sub;
END;
$$;

REVOKE ALL ON FUNCTION public.review_opportunity_submission(UUID, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_opportunity_submission(UUID, TEXT, TEXT, TEXT, TEXT) TO authenticated, service_role;

-- Atomically approves a contributor submission and creates its curated live_opportunities record.
-- Verification and publication remain explicit parameters so verified drafts can be staged safely.
CREATE OR REPLACE FUNCTION public.approve_and_publish_submission(
    p_submission_id UUID,
    p_publish BOOLEAN DEFAULT TRUE,
    p_verification_status TEXT DEFAULT 'verified',
    p_company_id TEXT DEFAULT NULL,
    p_approval_notes TEXT DEFAULT NULL,
    p_slug TEXT DEFAULT NULL
)
RETURNS public.live_opportunities
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_sub public.opportunity_submissions;
    v_existing public.live_opportunities;
    v_created public.live_opportunities;
    v_actor UUID := (SELECT auth.uid());
    v_actor_role TEXT;
    v_new_id UUID := gen_random_uuid();
    v_final_slug TEXT;
    v_pub_status TEXT;
    v_opp_status TEXT;
    v_source_url TEXT;
    v_apply_url TEXT;
BEGIN
    PERFORM private.assert_live_opportunity_operator();

    IF p_verification_status NOT IN ('verified', 'needs_review', 'unverified') THEN
        RAISE EXCEPTION 'Invalid verification_status "%".', p_verification_status
            USING ERRCODE = '22023';
    END IF;

    IF p_publish IS TRUE AND p_verification_status <> 'verified' THEN
        RAISE EXCEPTION 'Cannot publish immediately unless verification_status = verified.'
            USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_sub
    FROM public.opportunity_submissions
    WHERE id = p_submission_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Submission % not found.', p_submission_id
            USING ERRCODE = 'P0002';
    END IF;

    SELECT * INTO v_existing
    FROM public.live_opportunities
    WHERE submission_id = p_submission_id;

    IF FOUND THEN
        RAISE EXCEPTION 'Submission % is already linked to live_opportunity %.', p_submission_id, v_existing.id
            USING ERRCODE = '23505';
    END IF;

    IF v_sub.submission_status = 'rejected' THEN
        RAISE EXCEPTION 'Rejected submission % cannot be approved directly.', p_submission_id
            USING ERRCODE = '22023';
    END IF;

    v_actor_role := CASE
        WHEN NULLIF(current_setting('role', TRUE), 'none') = 'service_role' THEN 'service_role'
        WHEN private.is_live_opportunity_admin() THEN 'admin'
        ELSE 'postgres'
    END;

    v_apply_url := COALESCE(v_sub.official_application_url, v_sub.original_source_url);
    v_source_url := COALESCE(v_sub.original_source_url, v_sub.official_application_url);

    v_opp_status := public.check_opportunity_deadline_status(
        v_sub.application_end_at,
        v_sub.is_deadline_unknown,
        INTERVAL '72 hours'
    );
    v_pub_status := CASE WHEN p_publish IS TRUE THEN 'published' ELSE 'draft' END;
    v_final_slug := COALESCE(
        NULLIF(lower(btrim(p_slug)), ''),
        private.slugify_live_opportunity(v_sub.company_name, v_sub.title, v_new_id)
    );

    UPDATE public.opportunity_submissions
    SET
        submission_status = 'approved',
        verification_status = p_verification_status,
        company_id = COALESCE(p_company_id, company_id),
        reviewed_by = COALESCE(v_actor, reviewed_by),
        reviewed_at = NOW(),
        approved_at = NOW(),
        review_notes = COALESCE(p_approval_notes, review_notes)
    WHERE id = p_submission_id;

    INSERT INTO public.live_opportunities (
        id,
        submission_id,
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
        next_deadline_review_at,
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
        approved_by,
        approved_by_role,
        approved_at,
        approval_notes,
        published_by,
        published_at,
        last_verified_at
    )
    VALUES (
        v_new_id,
        v_sub.id,
        COALESCE(p_company_id, v_sub.company_id),
        v_sub.company_name,
        v_sub.company_website,
        v_sub.title,
        v_final_slug,
        v_sub.description,
        v_sub.opportunity_type,
        v_sub.location,
        v_sub.country,
        v_sub.state,
        v_sub.city,
        v_sub.work_mode,
        v_sub.eligibility,
        v_sub.employment_type,
        v_sub.application_start_at,
        CASE WHEN v_sub.is_deadline_unknown THEN NULL ELSE v_sub.application_end_at END,
        v_sub.is_deadline_unknown,
        v_sub.deadline_timezone,
        CASE WHEN v_sub.is_deadline_unknown THEN 'pending_review' ELSE 'not_required' END,
        CASE WHEN v_sub.is_deadline_unknown THEN NOW() + INTERVAL '14 days' ELSE NULL END,
        v_sub.interview_date,
        v_sub.reporting_time,
        v_sub.walk_in_venue,
        v_source_url,
        v_apply_url,
        v_sub.contributor_name,
        v_sub.contributor_social_url,
        p_verification_status,
        v_pub_status,
        v_opp_status,
        v_actor,
        v_actor_role,
        NOW(),
        p_approval_notes,
        CASE WHEN p_publish IS TRUE THEN v_actor ELSE NULL END,
        CASE WHEN p_publish IS TRUE THEN NOW() ELSE NULL END,
        CASE WHEN p_verification_status = 'verified' THEN NOW() ELSE NULL END
    )
    RETURNING * INTO v_created;

    RETURN v_created;
END;
$$;

REVOKE ALL ON FUNCTION public.approve_and_publish_submission(UUID, BOOLEAN, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_and_publish_submission(UUID, BOOLEAN, TEXT, TEXT, TEXT, TEXT) TO authenticated, service_role;

-- Transitions lifecycle, verification, publication, or unknown-deadline review confirmation cleanly.
CREATE OR REPLACE FUNCTION public.transition_live_opportunity_status(
    p_opportunity_id UUID,
    p_opportunity_status TEXT DEFAULT NULL,
    p_publication_status TEXT DEFAULT NULL,
    p_verification_status TEXT DEFAULT NULL,
    p_confirm_unknown_deadline BOOLEAN DEFAULT FALSE,
    p_reason TEXT DEFAULT NULL
)
RETURNS public.live_opportunities
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_row public.live_opportunities;
BEGIN
    PERFORM private.assert_live_opportunity_operator();

    SELECT * INTO v_row
    FROM public.live_opportunities
    WHERE id = p_opportunity_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Live opportunity % not found.', p_opportunity_id
            USING ERRCODE = 'P0002';
    END IF;

    UPDATE public.live_opportunities
    SET
        opportunity_status = COALESCE(p_opportunity_status, opportunity_status),
        publication_status = COALESCE(p_publication_status, publication_status),
        verification_status = COALESCE(p_verification_status, verification_status),
        deadline_review_status = CASE
            WHEN p_confirm_unknown_deadline IS TRUE AND is_deadline_unknown IS TRUE THEN 'confirmed_ongoing'
            ELSE deadline_review_status
        END,
        next_deadline_review_at = CASE
            WHEN p_confirm_unknown_deadline IS TRUE AND is_deadline_unknown IS TRUE THEN NOW() + INTERVAL '14 days'
            ELSE next_deadline_review_at
        END,
        last_verified_at = CASE
            WHEN COALESCE(p_verification_status, verification_status) = 'verified'
                 OR p_confirm_unknown_deadline IS TRUE
            THEN NOW()
            ELSE last_verified_at
        END,
        approval_notes = COALESCE(p_reason, approval_notes)
    WHERE id = p_opportunity_id
    RETURNING * INTO v_row;

    RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.transition_live_opportunity_status(UUID, TEXT, TEXT, TEXT, BOOLEAN, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.transition_live_opportunity_status(UUID, TEXT, TEXT, TEXT, BOOLEAN, TEXT) TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 7. ROW LEVEL SECURITY & PRINCIPLE-OF-LEAST-PRIVILEGE GRANTS
-- ------------------------------------------------------------------------------

-- A. opportunity_submissions
REVOKE ALL ON TABLE public.opportunity_submissions FROM PUBLIC, anon, authenticated;
GRANT INSERT ON TABLE public.opportunity_submissions TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.opportunity_submissions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.opportunity_submissions TO service_role;

ALTER TABLE public.opportunity_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public contributors can submit pending opportunities" ON public.opportunity_submissions;
CREATE POLICY "Public contributors can submit pending opportunities"
    ON public.opportunity_submissions
    FOR INSERT
    TO anon
    WITH CHECK (
        submitted_by_user_id IS NULL
        AND submission_status = 'pending'
        AND verification_status = 'unverified'
        AND reviewed_by IS NULL
        AND reviewed_at IS NULL
        AND review_notes IS NULL
        AND rejection_reason IS NULL
        AND approved_at IS NULL
    );

DROP POLICY IF EXISTS "Authenticated users can submit pending opportunities" ON public.opportunity_submissions;
CREATE POLICY "Authenticated users can submit pending opportunities"
    ON public.opportunity_submissions
    FOR INSERT
    TO authenticated
    WITH CHECK (
        (
            (SELECT private.is_live_opportunity_admin())
        )
        OR (
            (submitted_by_user_id IS NULL OR submitted_by_user_id = (SELECT auth.uid()))
            AND submission_status = 'pending'
            AND verification_status = 'unverified'
            AND reviewed_by IS NULL
            AND reviewed_at IS NULL
            AND review_notes IS NULL
            AND rejection_reason IS NULL
            AND approved_at IS NULL
        )
    );

DROP POLICY IF EXISTS "Admins read all submissions and contributors read own" ON public.opportunity_submissions;
CREATE POLICY "Admins read all submissions and contributors read own"
    ON public.opportunity_submissions
    FOR SELECT
    TO authenticated
    USING (
        (SELECT private.is_live_opportunity_admin())
        OR submitted_by_user_id = (SELECT auth.uid())
    );

DROP POLICY IF EXISTS "Only admins can update opportunity submissions" ON public.opportunity_submissions;
CREATE POLICY "Only admins can update opportunity submissions"
    ON public.opportunity_submissions
    FOR UPDATE
    TO authenticated
    USING ((SELECT private.is_live_opportunity_admin()))
    WITH CHECK ((SELECT private.is_live_opportunity_admin()));

DROP POLICY IF EXISTS "Only admins can delete opportunity submissions" ON public.opportunity_submissions;
CREATE POLICY "Only admins can delete opportunity submissions"
    ON public.opportunity_submissions
    FOR DELETE
    TO authenticated
    USING ((SELECT private.is_live_opportunity_admin()));

-- B. live_opportunities
REVOKE ALL ON TABLE public.live_opportunities FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.live_opportunities TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.live_opportunities TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.live_opportunities TO service_role;

ALTER TABLE public.live_opportunities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public users read active verified published opportunities" ON public.live_opportunities;
DROP POLICY IF EXISTS "Anon users read active verified published opportunities" ON public.live_opportunities;
CREATE POLICY "Anon users read active verified published opportunities"
    ON public.live_opportunities
    FOR SELECT
    TO anon
    USING (
        publication_status = 'published'
        AND verification_status = 'verified'
        AND opportunity_status IN ('open', 'expiring_soon')
        AND (application_end_at IS NULL OR application_end_at > NOW())
    );

DROP POLICY IF EXISTS "Admins read all live opportunities" ON public.live_opportunities;
DROP POLICY IF EXISTS "Authenticated users read active public or admin opportunities" ON public.live_opportunities;
CREATE POLICY "Authenticated users read active public or admin opportunities"
    ON public.live_opportunities
    FOR SELECT
    TO authenticated
    USING (
        (
            publication_status = 'published'
            AND verification_status = 'verified'
            AND opportunity_status IN ('open', 'expiring_soon')
            AND (application_end_at IS NULL OR application_end_at > NOW())
        )
        OR (SELECT private.is_live_opportunity_admin())
    );

DROP POLICY IF EXISTS "Only admins insert live opportunities" ON public.live_opportunities;
CREATE POLICY "Only admins insert live opportunities"
    ON public.live_opportunities
    FOR INSERT
    TO authenticated
    WITH CHECK ((SELECT private.is_live_opportunity_admin()));

DROP POLICY IF EXISTS "Only admins update live opportunities" ON public.live_opportunities;
CREATE POLICY "Only admins update live opportunities"
    ON public.live_opportunities
    FOR UPDATE
    TO authenticated
    USING ((SELECT private.is_live_opportunity_admin()))
    WITH CHECK ((SELECT private.is_live_opportunity_admin()));

DROP POLICY IF EXISTS "Only admins delete live opportunities" ON public.live_opportunities;
CREATE POLICY "Only admins delete live opportunities"
    ON public.live_opportunities
    FOR DELETE
    TO authenticated
    USING ((SELECT private.is_live_opportunity_admin()));

-- C. opportunity_status_history
REVOKE ALL ON TABLE public.opportunity_status_history FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.opportunity_status_history TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.opportunity_status_history TO service_role;

ALTER TABLE public.opportunity_status_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Only admins read opportunity status history" ON public.opportunity_status_history;
CREATE POLICY "Only admins read opportunity status history"
    ON public.opportunity_status_history
    FOR SELECT
    TO authenticated
    USING ((SELECT private.is_live_opportunity_admin()));

DROP POLICY IF EXISTS "Only admins insert opportunity status history" ON public.opportunity_status_history;
CREATE POLICY "Only admins insert opportunity status history"
    ON public.opportunity_status_history
    FOR INSERT
    TO authenticated
    WITH CHECK ((SELECT private.is_live_opportunity_admin()));

-- D. Safe security_invoker view for public consumers (obeys caller's RLS strictly)
CREATE OR REPLACE VIEW public.active_live_opportunities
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
    updated_at
FROM public.live_opportunities
WHERE publication_status = 'published'
  AND verification_status = 'verified'
  AND opportunity_status IN ('open', 'expiring_soon')
  AND (application_end_at IS NULL OR application_end_at > NOW());

REVOKE ALL ON public.active_live_opportunities FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.active_live_opportunities TO anon, authenticated, service_role;
