-- ==============================================================================
-- Migration 008: CareerGuard v3 Evidence-Based Multi-Layer URL Verification
-- - Adds the 4 standardized verdicts to career_guard_assessments.risk_level CHECK:
--   VERIFIED LEGITIMATE, LIKELY LEGITIMATE, NEEDS MANUAL VERIFICATION,
--   SUSPICIOUS / POTENTIALLY UNSAFE (preserving backward compatibility)
-- - Adds accessibility_status, rdap_info, verification_confidence, and
--   evidence_breakdown columns to career_guard_scan_results
-- ==============================================================================

DO $$
DECLARE
    constraint_name text;
BEGIN
    SELECT c.conname INTO constraint_name
    FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    JOIN pg_namespace n ON t.relnamespace = n.oid
    WHERE n.nspname = 'public'
      AND t.relname = 'career_guard_assessments'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) LIKE '%risk_level%';

    IF constraint_name IS NOT NULL THEN
        EXECUTE format('ALTER TABLE public.career_guard_assessments DROP CONSTRAINT %I', constraint_name);
    END IF;
END $$;

ALTER TABLE public.career_guard_assessments
    ADD CONSTRAINT career_guard_assessments_risk_level_check CHECK (
        risk_level IN (
            'VERIFIED LEGITIMATE',
            'LIKELY LEGITIMATE',
            'NEEDS MANUAL VERIFICATION',
            'SUSPICIOUS / POTENTIALLY UNSAFE',
            'LEGITIMATE OPPORTUNITY',
            'NEEDS CAUTION',
            'HIGH RISK',
            'UNABLE TO VERIFY',
            'Lower Risk – Verified Source',
            'Caution – Needs Verification',
            'High Risk – Suspicious Activity'
        )
    );

ALTER TABLE public.career_guard_scan_results
    ADD COLUMN IF NOT EXISTS accessibility_status TEXT,
    ADD COLUMN IF NOT EXISTS rdap_info JSONB NOT NULL DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS verification_confidence TEXT,
    ADD COLUMN IF NOT EXISTS evidence_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb;
