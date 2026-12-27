-- ==============================================================================
-- Migration: Live Opportunities RLS & Security Hardening (Phase 1)
-- Fixes Supabase Security Advisor findings:
--   1. Switches the 4 exposed moderation/lifecycle RPCs in `public` from
--      SECURITY DEFINER to SECURITY INVOKER so they strictly obey caller grants + RLS
--      in addition to explicit `private.assert_live_opportunity_operator()`.
--   2. Grants `authenticated` EXECUTE on immutable `private.slugify_live_opportunity`
--      for authorized admin invocations via SECURITY INVOKER RPCs.
--   3. Adds explicit `service_role` policy to `private.admin_users`.
-- ==============================================================================

-- 1. Explicit service_role policy on private.admin_users
DROP POLICY IF EXISTS "Service role manages private admin users" ON private.admin_users;
CREATE POLICY "Service role manages private admin users"
    ON private.admin_users
    FOR ALL
    TO service_role
    USING (TRUE)
    WITH CHECK (TRUE);

-- 2. Allow authenticated callers (gated by SECURITY INVOKER admin RPCs) to run immutable slug helper
REVOKE ALL ON FUNCTION private.slugify_live_opportunity(TEXT, TEXT, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.slugify_live_opportunity(TEXT, TEXT, UUID) TO authenticated, service_role;

-- 3. Tighten lifecycle actor role detection in trigger logger
CREATE OR REPLACE FUNCTION private.log_live_opportunity_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_actor_id UUID := (SELECT auth.uid());
    v_guc_role TEXT := NULLIF(current_setting('role', TRUE), 'none');
    v_is_operator BOOLEAN;
    v_actor_role TEXT;
BEGIN
    v_is_operator := (
        v_guc_role = 'service_role'
        OR (v_actor_id IS NOT NULL AND private.is_live_opportunity_admin())
        OR ((v_guc_role IS NULL OR v_guc_role IN ('postgres', 'supabase_admin')) AND session_user IN ('postgres', 'supabase_admin'))
    );

    v_actor_role := CASE
        WHEN v_is_operator AND current_setting('app.lifecycle_actor_role', TRUE) = 'system' THEN 'system'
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

-- 4. Switch the 4 exposed RPC functions to SECURITY INVOKER (obey RLS + operator check)
ALTER FUNCTION public.sync_live_opportunity_lifecycles(INTERVAL, INTEGER) SECURITY INVOKER;
ALTER FUNCTION public.review_opportunity_submission(UUID, TEXT, TEXT, TEXT, TEXT) SECURITY INVOKER;
ALTER FUNCTION public.approve_and_publish_submission(UUID, BOOLEAN, TEXT, TEXT, TEXT, TEXT) SECURITY INVOKER;
ALTER FUNCTION public.transition_live_opportunity_status(UUID, TEXT, TEXT, TEXT, BOOLEAN, TEXT) SECURITY INVOKER;
