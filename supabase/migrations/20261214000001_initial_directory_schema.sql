-- ==============================================================================
-- Migration 001: Initial Directory & Submissions Schema
-- Opportunity Finder (companies, jobs, submissions)
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. COMPANIES TABLE
CREATE TABLE IF NOT EXISTS public.companies (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    logo_url TEXT,
    description TEXT NOT NULL DEFAULT '',
    famous_for TEXT,
    industry TEXT NOT NULL DEFAULT 'Global Technology',
    categories TEXT[] NOT NULL DEFAULT '{}',
    careers_url TEXT NOT NULL,
    locations TEXT[] NOT NULL DEFAULT '{}',
    work_modes TEXT[] NOT NULL DEFAULT '{"Hybrid"}',
    is_hiring_checked BOOLEAN NOT NULL DEFAULT TRUE,
    featured BOOLEAN NOT NULL DEFAULT FALSE,
    is_sample BOOLEAN NOT NULL DEFAULT FALSE,
    last_verified_at DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_companies_slug ON public.companies(slug);
CREATE INDEX IF NOT EXISTS idx_companies_industry ON public.companies(industry);
CREATE INDEX IF NOT EXISTS idx_companies_featured ON public.companies(featured);
CREATE INDEX IF NOT EXISTS idx_companies_last_verified ON public.companies(last_verified_at DESC);
CREATE INDEX IF NOT EXISTS idx_companies_categories ON public.companies USING GIN(categories);

-- 2. JOBS TABLE
CREATE TABLE IF NOT EXISTS public.jobs (
    id TEXT PRIMARY KEY,
    company_id TEXT REFERENCES public.companies(id) ON DELETE SET NULL,
    company_name TEXT NOT NULL,
    company_logo TEXT,
    role TEXT NOT NULL,
    category TEXT NOT NULL,
    job_type TEXT NOT NULL DEFAULT 'Full-time' CHECK (job_type IN ('Internship', 'Full-time', 'Part-time', 'Contract')),
    experience TEXT NOT NULL DEFAULT 'Fresher',
    location TEXT NOT NULL,
    work_mode TEXT NOT NULL DEFAULT 'Hybrid' CHECK (work_mode IN ('Remote', 'Hybrid', 'On-site')),
    eligibility TEXT NOT NULL DEFAULT '',
    skills TEXT[] NOT NULL DEFAULT '{}',
    description TEXT NOT NULL DEFAULT '',
    responsibilities TEXT[] NOT NULL DEFAULT '{}',
    requirements TEXT[] NOT NULL DEFAULT '{}',
    application_url TEXT NOT NULL,
    source_url TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'unverified')),
    is_sample BOOLEAN NOT NULL DEFAULT FALSE,
    posted_date DATE NOT NULL DEFAULT CURRENT_DATE,
    application_deadline DATE,
    last_verified_at DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_jobs_company_id ON public.jobs(company_id);
CREATE INDEX IF NOT EXISTS idx_jobs_category ON public.jobs(category);
CREATE INDEX IF NOT EXISTS idx_jobs_status ON public.jobs(status);
CREATE INDEX IF NOT EXISTS idx_jobs_job_type ON public.jobs(job_type);
CREATE INDEX IF NOT EXISTS idx_jobs_experience ON public.jobs(experience);
CREATE INDEX IF NOT EXISTS idx_jobs_posted_date ON public.jobs(posted_date DESC);
CREATE INDEX IF NOT EXISTS idx_jobs_skills ON public.jobs USING GIN(skills);

-- 3. SUBMISSIONS TABLE
CREATE TABLE IF NOT EXISTS public.submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    submission_id TEXT,
    submission_type TEXT NOT NULL CHECK (submission_type IN ('submit', 'report', 'feedback')),
    full_name TEXT,
    email TEXT NOT NULL CHECK (char_length(email) > 3 AND char_length(email) <= 320),
    company_name TEXT NOT NULL CHECK (char_length(company_name) > 0 AND char_length(company_name) <= 200),
    official_url TEXT,
    message TEXT NOT NULL CHECK (char_length(message) > 0 AND char_length(message) <= 3000),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'approved', 'rejected')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_submissions_status ON public.submissions(status);
CREATE INDEX IF NOT EXISTS idx_submissions_created_at ON public.submissions(created_at DESC);

-- 4. UPDATED_AT TRIGGER FUNCTION (Explicit search_path for security)
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_companies_updated_at ON public.companies;
CREATE TRIGGER set_companies_updated_at
    BEFORE UPDATE ON public.companies
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_jobs_updated_at ON public.jobs;
CREATE TRIGGER set_jobs_updated_at
    BEFORE UPDATE ON public.jobs
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_submissions_updated_at ON public.submissions;
CREATE TRIGGER set_submissions_updated_at
    BEFORE UPDATE ON public.submissions
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- 5. GRANTS & ROW LEVEL SECURITY
GRANT SELECT ON public.companies, public.jobs TO anon, authenticated;
GRANT INSERT ON public.submissions TO anon, authenticated;

ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public users can view all companies" ON public.companies;
CREATE POLICY "Public users can view all companies"
    ON public.companies
    FOR SELECT
    TO anon, authenticated
    USING (true);

DROP POLICY IF EXISTS "Public users can view active jobs" ON public.jobs;
CREATE POLICY "Public users can view active jobs"
    ON public.jobs
    FOR SELECT
    TO anon, authenticated
    USING (status = 'active' OR is_sample = false);

DROP POLICY IF EXISTS "Public users can insert validated submissions" ON public.submissions;
CREATE POLICY "Public users can insert validated submissions"
    ON public.submissions
    FOR INSERT
    TO anon, authenticated
    WITH CHECK (
        char_length(email) > 3
        AND char_length(company_name) > 0
        AND char_length(message) > 0
    );
