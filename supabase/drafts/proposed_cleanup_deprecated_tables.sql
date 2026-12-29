-- ==============================================================================
-- PROPOSED (DO NOT AUTO-APPLY WITHOUT EXPLICIT APPROVAL)
-- Safe Cleanup & Deprecation Migration for Opportunity Finder
-- Project: hzhnkhvtamcgqglgojsg
--
-- Pre-requisites verified BEFORE executing any statements below:
-- 1. Full JSON backup of all 108 existing rows exported to scratch:
--    deprecated_tables_backup_20261229.json
-- 2. Edge Functions (`career-guard-verify`, `ai-opportunity-search`,
--    `ai-hybrid-search`) updated so zero runtime writes target these tables.
-- 3. `public.career_guard_reports` has 0 rows referencing `career_guard_assessments`.
-- 4. Legacy `src/services/jobsService.ts` only queried if `PUBLIC_JOBS_PAGE` or
--    direct legacy unit test runs (falls back safely to static `ALL_JOBS`).
-- ==============================================================================

BEGIN;

-- ------------------------------------------------------------------------------
-- PHASE 1 (RECOMMENDED SAFE SOFT-RETIREMENT / REVERSIBLE STAGE)
-- Option A: Move deprecated tables out of exposed `public` schema into a private
-- `archive` schema for 14-30 days before permanent DROP. Zero data loss, instant
-- rollback via `ALTER TABLE archive.<name> SET SCHEMA public;`.
-- ------------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS archive;
REVOKE ALL ON SCHEMA archive FROM PUBLIC, anon, authenticated;

-- Update cleanup function first so it does not fail when `career_guard_assessments` moves/drops
CREATE OR REPLACE FUNCTION public.cleanup_expired_career_guard_data()
RETURNS void
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
    DELETE FROM public.career_guard_reports WHERE expires_at < NOW();
    DELETE FROM public.career_guard_rate_limits WHERE window_started_at < (NOW() - INTERVAL '1 hour');
    DELETE FROM public.career_guard_domain_cache WHERE expires_at < NOW();
    DELETE FROM public.career_guard_threat_feeds WHERE expires_at < NOW();
END;
$$;

-- Break external FK from active `career_guard_reports` before archiving/retiring `career_guard_assessments`
ALTER TABLE public.career_guard_reports
    DROP CONSTRAINT IF EXISTS career_guard_reports_assessment_id_fkey;

-- Relocate deprecated tables cleanly out of `public` API exposure into `archive`
ALTER TABLE IF EXISTS public.jobs SET SCHEMA archive;
ALTER TABLE IF EXISTS public.search_queries SET SCHEMA archive;
ALTER TABLE IF EXISTS public.ai_search_logs SET SCHEMA archive;
ALTER TABLE IF EXISTS public.career_guard_scan_results SET SCHEMA archive;
ALTER TABLE IF EXISTS public.career_guard_assessments SET SCHEMA archive;

-- Explicitly revoke anon/authenticated grants on archived tables
REVOKE ALL ON ALL TABLES IN SCHEMA archive FROM anon, authenticated;

-- ------------------------------------------------------------------------------
-- PHASE 2 (PERMANENT DROP — RUN ONLY AFTER CONFIRMING ARCHIVE WINDOW)
-- Reclaiming ~592 kB of tables + indexes cleanly after verification.
-- ------------------------------------------------------------------------------
-- DROP TRIGGER IF EXISTS set_jobs_updated_at ON archive.jobs;
-- DROP TRIGGER IF EXISTS set_cg_assessments_updated_at ON archive.career_guard_assessments;
-- DROP TABLE IF EXISTS archive.career_guard_scan_results;
-- DROP TABLE IF EXISTS archive.career_guard_assessments;
-- DROP TABLE IF EXISTS archive.search_queries;
-- DROP TABLE IF EXISTS archive.ai_search_logs;
-- DROP TABLE IF EXISTS archive.jobs;

COMMIT;
