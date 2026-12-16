-- ==============================================================================
-- Migration 003: Explicit service_role DML grants for CareerGuard tables
-- Ensures Edge Functions using service_role / secret keys have SELECT, INSERT,
-- UPDATE, DELETE while anon & authenticated remain completely blocked.
-- ==============================================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON
    public.career_guard_assessments,
    public.career_guard_scan_results,
    public.career_guard_reports,
    public.career_guard_rate_limits
TO service_role;
