-- ==============================================================================
-- Opportunity Finder — Supabase PostgreSQL Schema
-- Philosophy: "I FIND OPPORTUNITIES. YOU JUST APPLY."
-- Author: Senior Full-Stack Architect
-- ==============================================================================

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ------------------------------------------------------------------------------
-- 1. COMPANIES TABLE
-- Stores curated organizations, official careers portal URLs, and specialties.
-- ------------------------------------------------------------------------------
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

-- Indexes for lightning-fast directory querying and filtering
CREATE INDEX IF NOT EXISTS idx_companies_slug ON public.companies(slug);
CREATE INDEX IF NOT EXISTS idx_companies_industry ON public.companies(industry);
CREATE INDEX IF NOT EXISTS idx_companies_featured ON public.companies(featured);
CREATE INDEX IF NOT EXISTS idx_companies_last_verified ON public.companies(last_verified_at DESC);
CREATE INDEX IF NOT EXISTS idx_companies_categories ON public.companies USING GIN(categories);

-- ------------------------------------------------------------------------------
-- 2. JOBS TABLE
-- Stores individual opportunity drops with direct official application URLs.
-- ------------------------------------------------------------------------------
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

-- Indexes for rapid job search and status filtering
CREATE INDEX IF NOT EXISTS idx_jobs_company_id ON public.jobs(company_id);
CREATE INDEX IF NOT EXISTS idx_jobs_category ON public.jobs(category);
CREATE INDEX IF NOT EXISTS idx_jobs_status ON public.jobs(status);
CREATE INDEX IF NOT EXISTS idx_jobs_job_type ON public.jobs(job_type);
CREATE INDEX IF NOT EXISTS idx_jobs_experience ON public.jobs(experience);
CREATE INDEX IF NOT EXISTS idx_jobs_posted_date ON public.jobs(posted_date DESC);
CREATE INDEX IF NOT EXISTS idx_jobs_skills ON public.jobs USING GIN(skills);

-- ------------------------------------------------------------------------------
-- 3. SUBMISSIONS & FEEDBACK TABLE
-- Stores user-submitted opportunities, broken link reports, and suggestions.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.submissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    submission_type TEXT NOT NULL CHECK (submission_type IN ('submit', 'report', 'feedback')),
    full_name TEXT,
    email TEXT NOT NULL,
    company_name TEXT NOT NULL,
    official_url TEXT,
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'approved', 'rejected')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_submissions_status ON public.submissions(status);
CREATE INDEX IF NOT EXISTS idx_submissions_created_at ON public.submissions(created_at DESC);

-- ------------------------------------------------------------------------------
-- 4. AUTOMATIC UPDATED_AT TRIGGER
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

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

-- ------------------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY (RLS) POLICIES
-- Zero anonymous writes. Public reads allowed for directory browsing.
-- ------------------------------------------------------------------------------
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;

-- Companies: Public Read Access
CREATE POLICY "Public users can view all companies"
    ON public.companies
    FOR SELECT
    TO anon, authenticated
    USING (true);

-- Companies: Admin Full Access
CREATE POLICY "Admins have full access to companies"
    ON public.companies
    FOR ALL
    TO authenticated
    USING (auth.jwt() ->> 'role' = 'service_role' OR auth.jwt() ->> 'email' LIKE '%@uttamkumar.com')
    WITH CHECK (auth.jwt() ->> 'role' = 'service_role' OR auth.jwt() ->> 'email' LIKE '%@uttamkumar.com');

-- Jobs: Public Read Access
CREATE POLICY "Public users can view active jobs"
    ON public.jobs
    FOR SELECT
    TO anon, authenticated
    USING (status = 'active' OR is_sample = false);

-- Jobs: Admin Full Access
CREATE POLICY "Admins have full access to jobs"
    ON public.jobs
    FOR ALL
    TO authenticated
    USING (auth.jwt() ->> 'role' = 'service_role' OR auth.jwt() ->> 'email' LIKE '%@uttamkumar.com')
    WITH CHECK (auth.jwt() ->> 'role' = 'service_role' OR auth.jwt() ->> 'email' LIKE '%@uttamkumar.com');

-- Submissions: Public Insert (Anyone can submit an opportunity for verification)
CREATE POLICY "Public users can insert submissions"
    ON public.submissions
    FOR INSERT
    TO anon, authenticated
    WITH CHECK (true);

-- Submissions: Admin Read & Manage
CREATE POLICY "Only admins can view and manage submissions"
    ON public.submissions
    FOR ALL
    TO authenticated
    USING (auth.jwt() ->> 'role' = 'service_role' OR auth.jwt() ->> 'email' LIKE '%@uttamkumar.com')
    WITH CHECK (auth.jwt() ->> 'role' = 'service_role' OR auth.jwt() ->> 'email' LIKE '%@uttamkumar.com');
