-- ==============================================================================
-- Migration: AI-Powered Intelligent Company & Job Discovery Search Engine
-- Project: Opportunity Finder (opportunityfinder.tech)
-- Safety: Reuses public.companies(id) & Phase 1 live_opportunities; no duplicate DBs.
-- ==============================================================================

-- 1. Ensure vector & text search extensions exist in extensions schema
CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA extensions;

-- 2. Official Career Sources Registry (linked to public.companies)
CREATE TABLE IF NOT EXISTS public.career_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id TEXT NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  source_url TEXT NOT NULL UNIQUE CHECK (source_url ~* '^https?://'),
  canonical_domain TEXT NOT NULL,
  source_type TEXT NOT NULL CHECK (
    source_type IN (
      'official_career_page',
      'greenhouse_api',
      'lever_api',
      'ashby_api',
      'smartrecruiters_api',
      'workable_api',
      'jsonld_career_page',
      'public_job_feed',
      'other_official_link'
    )
  ),
  ats_provider TEXT,
  ats_board_slug TEXT,
  robots_allowed BOOLEAN,
  robots_checked_at TIMESTAMPTZ,
  support_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    support_status IN ('pending', 'supported', 'restricted', 'unsupported', 'needs_review')
  ),
  http_status INTEGER,
  failure_reason TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  priority_score INTEGER NOT NULL DEFAULT 50 CHECK (priority_score BETWEEN 0 AND 100),
  discovered_from_url TEXT,
  last_discovered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_scraped_at TIMESTAMPTZ,
  last_verified_at TIMESTAMPTZ,
  next_recheck_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_career_sources_company_id
  ON public.career_sources (company_id);

CREATE INDEX IF NOT EXISTS idx_career_sources_recheck_queue
  ON public.career_sources (support_status, priority_score DESC, next_recheck_at ASC)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_career_sources_domain
  ON public.career_sources (canonical_domain);

DROP TRIGGER IF EXISTS trg_career_sources_updated_at ON public.career_sources;
CREATE TRIGGER trg_career_sources_updated_at
  BEFORE UPDATE ON public.career_sources
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 3. Discovered & Independently Verified Official Job Opportunities
CREATE TABLE IF NOT EXISTS public.opportunities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id TEXT NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  career_source_id UUID REFERENCES public.career_sources(id) ON DELETE SET NULL,
  company_name TEXT NOT NULL,
  ats_job_id TEXT,
  external_requisition_id TEXT,
  dedup_fingerprint TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
  normalized_title TEXT NOT NULL DEFAULT '',
  description TEXT,
  job_category TEXT,
  domain TEXT,
  specialization TEXT,
  required_skills TEXT[] NOT NULL DEFAULT '{}',
  preferred_skills TEXT[] NOT NULL DEFAULT '{}',
  experience_level TEXT,
  min_experience_years NUMERIC(4,1),
  max_experience_years NUMERIC(4,1),
  experience_raw TEXT,
  opportunity_type TEXT,
  employment_type TEXT,
  location_raw TEXT,
  country TEXT,
  state TEXT,
  city TEXT,
  work_mode TEXT CHECK (work_mode IS NULL OR work_mode IN ('Remote', 'Hybrid', 'Onsite')),
  salary_min NUMERIC(12,2),
  salary_max NUMERIC(12,2),
  stipend_amount NUMERIC(12,2),
  currency TEXT,
  compensation_raw TEXT,
  application_deadline TIMESTAMPTZ,
  posting_date TIMESTAMPTZ,
  original_source_url TEXT NOT NULL CHECK (original_source_url ~* '^https?://'),
  official_application_url TEXT NOT NULL CHECK (official_application_url ~* '^https?://'),
  source_type TEXT NOT NULL CHECK (
    source_type IN (
      'official_career_page',
      'greenhouse_api',
      'lever_api',
      'ashby_api',
      'smartrecruiters_api',
      'workable_api',
      'jsonld_career_page',
      'public_job_feed',
      'other_official_link'
    )
  ),
  verification_status TEXT NOT NULL DEFAULT 'UNVERIFIED' CHECK (
    verification_status IN ('VERIFIED', 'NEEDS_RECHECK', 'CLOSED', 'UNVERIFIED')
  ),
  verification_summary TEXT,
  verification_evidence JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_discovered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_verified_at TIMESTAMPTZ,
  next_recheck_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '24 hours'),
  search_document TEXT NOT NULL DEFAULT '',
  fts TSVECTOR,
  embedding extensions.vector(384),
  embedding_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    embedding_status IN ('pending', 'processing', 'completed', 'failed')
  ),
  embedding_model TEXT NOT NULL DEFAULT 'Supabase/gte-small',
  embedded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_opportunities_company_ats_id
  ON public.opportunities (company_id, source_type, ats_job_id)
  WHERE ats_job_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_opportunities_career_source_id
  ON public.opportunities (career_source_id);

CREATE INDEX IF NOT EXISTS idx_opportunities_verified_active
  ON public.opportunities (company_id, country, work_mode, opportunity_type, last_verified_at DESC)
  WHERE verification_status = 'VERIFIED' AND is_active = true;

CREATE INDEX IF NOT EXISTS idx_opportunities_recheck_due
  ON public.opportunities (next_recheck_at ASC)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_opportunities_fts
  ON public.opportunities USING GIN (fts);

CREATE INDEX IF NOT EXISTS idx_opportunities_title_trgm
  ON public.opportunities USING GIN (title extensions.gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_opportunities_req_skills
  ON public.opportunities USING GIN (required_skills);

CREATE INDEX IF NOT EXISTS idx_opportunities_pref_skills
  ON public.opportunities USING GIN (preferred_skills);

CREATE INDEX IF NOT EXISTS idx_opportunities_embedding_hnsw
  ON public.opportunities USING hnsw (embedding extensions.vector_ip_ops);

CREATE INDEX IF NOT EXISTS idx_opportunities_embedding_pending
  ON public.opportunities (embedding_status)
  WHERE embedding_status <> 'completed';

-- 4. Normalized Opportunity Skills Table (OpportunitySkills)
CREATE TABLE IF NOT EXISTS public.opportunity_skills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  opportunity_id UUID NOT NULL REFERENCES public.opportunities(id) ON DELETE CASCADE,
  skill_name TEXT NOT NULL,
  normalized_skill TEXT NOT NULL,
  requirement_type TEXT NOT NULL DEFAULT 'required' CHECK (
    requirement_type IN ('required', 'preferred', 'inferred')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (opportunity_id, normalized_skill)
);

CREATE INDEX IF NOT EXISTS idx_opportunity_skills_skill
  ON public.opportunity_skills (normalized_skill, requirement_type);

CREATE INDEX IF NOT EXISTS idx_opportunity_skills_opp_id
  ON public.opportunity_skills (opportunity_id);

-- 5. Scraper Execution Runs Telemetry (ScraperRuns)
CREATE TABLE IF NOT EXISTS public.scraper_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_mode TEXT NOT NULL CHECK (run_mode IN ('discover', 'scrape', 'verify', 'full')),
  trigger_source TEXT NOT NULL DEFAULT 'manual',
  status TEXT NOT NULL DEFAULT 'running' CHECK (
    status IN ('running', 'completed', 'partial', 'failed')
  ),
  sources_checked INTEGER NOT NULL DEFAULT 0,
  sources_supported INTEGER NOT NULL DEFAULT 0,
  sources_restricted INTEGER NOT NULL DEFAULT 0,
  sources_failed INTEGER NOT NULL DEFAULT 0,
  opportunities_discovered INTEGER NOT NULL DEFAULT 0,
  opportunities_inserted INTEGER NOT NULL DEFAULT 0,
  opportunities_updated INTEGER NOT NULL DEFAULT 0,
  opportunities_closed INTEGER NOT NULL DEFAULT 0,
  verification_checks_run INTEGER NOT NULL DEFAULT 0,
  error_summary JSONB NOT NULL DEFAULT '[]'::jsonb,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_scraper_runs_started_at
  ON public.scraper_runs (started_at DESC);

-- 6. Opportunity Change History (Duplicate / Diff Tracking)
CREATE TABLE IF NOT EXISTS public.opportunity_change_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  opportunity_id UUID NOT NULL REFERENCES public.opportunities(id) ON DELETE CASCADE,
  scraper_run_id UUID REFERENCES public.scraper_runs(id) ON DELETE SET NULL,
  change_type TEXT NOT NULL CHECK (
    change_type IN ('created', 'updated', 'verified', 'closed', 'reopened', 'needs_recheck', 'expired')
  ),
  changed_fields JSONB NOT NULL DEFAULT '{}'::jsonb,
  previous_status TEXT,
  new_status TEXT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_opp_change_history_opp_id
  ON public.opportunity_change_history (opportunity_id, recorded_at DESC);

CREATE INDEX IF NOT EXISTS idx_opp_change_history_run_id
  ON public.opportunity_change_history (scraper_run_id);

-- 7. Independent Verification Audit Logs (VerificationLogs)
CREATE TABLE IF NOT EXISTS public.verification_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  opportunity_id UUID REFERENCES public.opportunities(id) ON DELETE CASCADE,
  career_source_id UUID REFERENCES public.career_sources(id) ON DELETE CASCADE,
  scraper_run_id UUID REFERENCES public.scraper_runs(id) ON DELETE SET NULL,
  check_type TEXT NOT NULL CHECK (
    check_type IN (
      'source_ownership',
      'robots_policy',
      'listing_presence',
      'apply_destination',
      'deadline_expiry',
      'full_recheck'
    )
  ),
  checked_url TEXT NOT NULL,
  final_url TEXT,
  http_status INTEGER,
  redirect_chain JSONB NOT NULL DEFAULT '[]'::jsonb,
  ownership_verified BOOLEAN NOT NULL DEFAULT false,
  listing_present BOOLEAN,
  expired BOOLEAN NOT NULL DEFAULT false,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  reason TEXT,
  evidence JSONB NOT NULL DEFAULT '{}'::jsonb,
  checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_verification_logs_opp_id
  ON public.verification_logs (opportunity_id, checked_at DESC);

CREATE INDEX IF NOT EXISTS idx_verification_logs_source_id
  ON public.verification_logs (career_source_id, checked_at DESC);

CREATE INDEX IF NOT EXISTS idx_verification_logs_run_id
  ON public.verification_logs (scraper_run_id);

-- 8. Discovery Search Queries Telemetry (SearchQueries - No PII)
CREATE TABLE IF NOT EXISTS public.search_queries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  query_hash TEXT NOT NULL,
  normalized_query TEXT,
  parsed_intent JSONB NOT NULL DEFAULT '{}'::jsonb,
  mandatory_constraints JSONB NOT NULL DEFAULT '{}'::jsonb,
  preferred_constraints JSONB NOT NULL DEFAULT '{}'::jsonb,
  matched_opportunities_count INTEGER NOT NULL DEFAULT 0,
  matched_companies_count INTEGER NOT NULL DEFAULT 0,
  search_mode TEXT NOT NULL DEFAULT 'hybrid_opportunities' CHECK (
    search_mode IN ('hybrid_opportunities', 'fts_opportunities', 'offline_fallback', 'company_discovery')
  ),
  latency_ms INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_search_queries_created_at
  ON public.search_queries (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_search_queries_hash
  ON public.search_queries (query_hash);
