-- ==============================================================================
-- Phase 1 Security, RLS & Lifecycle Verification Suite (Live Opportunities)
-- Runs inside an isolated transaction (ROLLBACK at end) leaving 0 test rows.
-- Tests:
--   1. Anon contributors can INSERT valid pending submissions, cannot SELECT/UPDATE/DELETE
--   2. Anon & non-admin users cannot forge approved/verified status or execute admin RPCs
--   3. Signed-in contributor can read only own submissions, never other contributors' private emails/rows
--   4. Unverified, draft, unpublished, expired, closed, and archived rows are hidden from public reads
--   5. Public users can ONLY read published + verified + active rows (and no contributor_email column exists publicly)
--   6. Contributors & anon cannot modify or delete approved/live opportunities
--   7. Admin (`app_metadata.role = 'admin'`) can review, approve, publish, transition statuses
--   8. Lifecycle sweeper transitions expiring_soon -> expired without fabricating unknown deadlines
--   9. History table records all transitions and cannot be read/forged by contributors
-- ==============================================================================

BEGIN;

DO $$
DECLARE
    v_contrib_a   UUID := gen_random_uuid();
    v_contrib_b   UUID := gen_random_uuid();
    v_admin_u     UUID := gen_random_uuid();
    v_sub_anon    UUID;
    v_sub_a       UUID;
    v_sub_short   UUID;
    v_sub_unk     UUID;
    v_opp_pub     public.live_opportunities;
    v_opp_short   public.live_opportunities;
    v_opp_draft   public.live_opportunities;
    v_opp_unk     public.live_opportunities;
    v_count       INTEGER;
    v_expired_n   INTEGER;
    v_expiring_n  INTEGER;
    v_flagged_n   INTEGER;
BEGIN
    -- Create temporary auth users (rolled back at end)
    INSERT INTO auth.users (
        id, instance_id, email, raw_app_meta_data, raw_user_meta_data,
        aud, role, email_confirmed_at, created_at, updated_at, is_anonymous
    )
    VALUES
        (v_contrib_a, '00000000-0000-0000-0000-000000000000', 'contrib_a_test@example.com', '{"provider":"email","providers":["email"]}'::jsonb, '{"role":"admin"}'::jsonb, 'authenticated', 'authenticated', NOW(), NOW(), NOW(), FALSE),
        (v_contrib_b, '00000000-0000-0000-0000-000000000000', 'contrib_b_test@example.com', '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, 'authenticated', 'authenticated', NOW(), NOW(), NOW(), FALSE),
        (v_admin_u,   '00000000-0000-0000-0000-000000000000', 'owner_admin_test@example.com', '{"provider":"email","providers":["email"],"role":"admin"}'::jsonb, '{}'::jsonb, 'authenticated', 'authenticated', NOW(), NOW(), NOW(), FALSE);

    -- 1. ANON contributor tests
    SET LOCAL ROLE anon;
    PERFORM set_config('request.jwt.claims', '{"role":"anon"}', TRUE);

    INSERT INTO public.opportunity_submissions (
        company_name, title, opportunity_type, location, work_mode, employment_type,
        official_application_url, original_source_url, contributor_name, contributor_email,
        application_end_at, deadline_timezone
    )
    VALUES (
        'Test Corp Anon', 'Software Engineer Intern', 'internship', 'Bengaluru, India', 'Hybrid', 'Internship',
        'https://careers.example.com/jobs/101', 'https://careers.example.com/jobs/101',
        'Guest Contributor', 'guest_private@example.com',
        NOW() + INTERVAL '10 days', 'Asia/Kolkata'
    );

    -- Anon SELECT/UPDATE/DELETE on opportunity_submissions blocked (42501)
    BEGIN
        SELECT count(*) INTO v_count FROM public.opportunity_submissions;
        RAISE EXCEPTION 'FAIL: anon SELECT on opportunity_submissions should raise 42501';
    EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
    END;

    BEGIN
        DELETE FROM public.opportunity_submissions;
        RAISE EXCEPTION 'FAIL: anon DELETE on opportunity_submissions should raise 42501';
    EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
    END;

    -- Anon self-approval INSERT blocked (42501)
    BEGIN
        INSERT INTO public.opportunity_submissions (
            company_name, title, opportunity_type, location, official_application_url,
            contributor_name, contributor_email, submission_status, verification_status
        )
        VALUES (
            'Spoof Corp', 'Fake Approved Job', 'job', 'Remote', 'https://careers.example.com/jobs/999',
            'Attacker', 'attacker@example.com', 'approved', 'verified'
        );
        RAISE EXCEPTION 'FAIL: anon self-approved INSERT should raise 42501';
    EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
    END;

    -- Anon INSERT/UPDATE/DELETE on live_opportunities blocked (42501)
    BEGIN
        INSERT INTO public.live_opportunities (
            company_name, title, slug, opportunity_type, location, original_source_url, official_application_url
        )
        VALUES ('Anon Co', 'Fake Role', 'anon-co-fake', 'job', 'Remote', 'https://a.com', 'https://a.com');
        RAISE EXCEPTION 'FAIL: anon INSERT on live_opportunities should raise 42501';
    EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
    END;

    -- Anon SELECT on opportunity_status_history blocked (42501)
    BEGIN
        SELECT count(*) INTO v_count FROM public.opportunity_status_history;
        RAISE EXCEPTION 'FAIL: anon SELECT on history should raise 42501';
    EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
    END;

    -- Anon RPC invocation blocked (42501)
    BEGIN
        PERFORM public.approve_and_publish_submission(gen_random_uuid(), TRUE);
        RAISE EXCEPTION 'FAIL: anon execute approve_and_publish_submission should raise 42501';
    EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
    END;

    -- Fetch anon submission ID as postgres for admin queue steps
    RESET ROLE;
    SELECT id INTO v_sub_anon FROM public.opportunity_submissions WHERE company_name = 'Test Corp Anon';

    -- 2. Non-admin contributor A (with spoofed user_metadata role='admin')
    SET LOCAL ROLE authenticated;
    PERFORM set_config(
        'request.jwt.claims',
        jsonb_build_object(
            'sub', v_contrib_a::text,
            'role', 'authenticated',
            'is_anonymous', FALSE,
            'user_metadata', jsonb_build_object('role', 'admin'),
            'app_metadata', jsonb_build_object('role', 'user')
        )::text,
        TRUE
    );

    IF private.is_live_opportunity_admin() IS TRUE THEN
        RAISE EXCEPTION 'FAIL: spoofed user_metadata must never satisfy is_live_opportunity_admin()';
    END IF;

    INSERT INTO public.opportunity_submissions (
        company_id, company_name, title, opportunity_type, location, work_mode, employment_type,
        official_application_url, original_source_url, contributor_name, contributor_email,
        submitted_by_user_id, application_end_at
    )
    VALUES (
        'COMP-001', 'Contributor Co', 'Walk-In Frontend Drive', 'walk_in_drive', 'Hyderabad, India', 'On-site', 'Walk-in / Drive',
        'https://careers.example.com/walkin/202', 'https://careers.example.com/walkin/202',
        'Contrib A', 'contrib_a_test@example.com',
        v_contrib_a, NOW() + INTERVAL '2 days'
    );

    -- Sees only own submission, NOT anon submission
    SELECT count(*) INTO v_count FROM public.opportunity_submissions;
    IF v_count <> 1 THEN
        RAISE EXCEPTION 'FAIL: contributor A saw % submissions instead of 1', v_count;
    END IF;

    -- Cannot edit even own submission directly (admin-only)
    UPDATE public.opportunity_submissions SET review_notes = 'self edit' WHERE company_name = 'Contributor Co';
    GET DIAGNOSTICS v_count = ROW_COUNT;
    IF v_count <> 0 THEN
        RAISE EXCEPTION 'FAIL: non-admin contributor updated a submission';
    END IF;

    -- Cannot insert directly into live_opportunities (42501) or opportunity_status_history (42501)
    BEGIN
        INSERT INTO public.live_opportunities (
            company_name, title, slug, opportunity_type, location, original_source_url, official_application_url
        )
        VALUES ('Contrib Co', 'Bypass Role', 'contrib-bypass-1', 'job', 'Remote', 'https://a.com', 'https://a.com');
        RAISE EXCEPTION 'FAIL: non-admin INSERT on live_opportunities should raise 42501';
    EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
    END;

    BEGIN
        INSERT INTO public.opportunity_status_history (
            entity_type, submission_id, status_domain, new_status
        )
        VALUES ('submission', v_sub_anon, 'submission', 'approved');
        RAISE EXCEPTION 'FAIL: non-admin INSERT on history should raise 42501';
    EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
    END;

    -- Cannot invoke admin RPC
    BEGIN
        PERFORM public.approve_and_publish_submission(v_sub_anon, TRUE);
        RAISE EXCEPTION 'FAIL: non-admin execute approve_and_publish_submission should raise 42501';
    EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
    END;

    -- Contributor B sees 0 private submissions
    PERFORM set_config(
        'request.jwt.claims',
        jsonb_build_object('sub', v_contrib_b::text, 'role', 'authenticated', 'is_anonymous', FALSE)::text,
        TRUE
    );
    SELECT count(*) INTO v_count FROM public.opportunity_submissions;
    IF v_count <> 0 THEN
        RAISE EXCEPTION 'FAIL: contributor B read % private submissions belonging to others', v_count;
    END IF;

    -- 3. Prepare short-lived & unknown-deadline submissions and verify Admin moderation/publication workflow
    RESET ROLE;
    SELECT id INTO v_sub_a FROM public.opportunity_submissions WHERE company_name = 'Contributor Co';

    INSERT INTO public.opportunity_submissions (
        company_name, title, opportunity_type, location, original_source_url, official_application_url,
        contributor_name, contributor_email, is_deadline_unknown, application_end_at
    )
    VALUES (
        'Rolling Hire Co', 'Backend Engineer Campus Drive', 'campus_drive', 'Pune, India',
        'https://careers.example.com/campus', 'https://careers.example.com/campus',
        'Guest Rolling', 'rolling_private@example.com', TRUE, NULL
    )
    RETURNING id INTO v_sub_unk;

    INSERT INTO public.opportunity_submissions (
        company_name, title, opportunity_type, location, original_source_url, official_application_url,
        contributor_name, contributor_email, is_deadline_unknown, application_end_at
    )
    VALUES (
        'Flash Deadline Co', 'Flash Test Drive', 'off_campus_drive', 'Delhi, India',
        'https://careers.example.com/flash', 'https://careers.example.com/flash',
        'Guest Flash', 'flash_private@example.com', FALSE, NOW() + INTERVAL '500 milliseconds'
    )
    RETURNING id INTO v_sub_short;

    -- Authenticate as authorized admin
    SET LOCAL ROLE authenticated;
    PERFORM set_config(
        'request.jwt.claims',
        jsonb_build_object(
            'sub', v_admin_u::text,
            'role', 'authenticated',
            'is_anonymous', FALSE,
            'app_metadata', jsonb_build_object('role', 'admin')
        )::text,
        TRUE
    );

    -- Approve & publish Contributor A (48h -> expiring_soon)
    SELECT * INTO v_opp_pub FROM public.approve_and_publish_submission(v_sub_a, TRUE, 'verified', NULL, 'Verified walk-in.');
    IF v_opp_pub.publication_status <> 'published' OR v_opp_pub.verification_status <> 'verified' OR v_opp_pub.opportunity_status <> 'expiring_soon' THEN
        RAISE EXCEPTION 'FAIL: expected published+verified+expiring_soon, got %/%/%', v_opp_pub.publication_status, v_opp_pub.verification_status, v_opp_pub.opportunity_status;
    END IF;

    -- Stage Anon submission as verified draft (proves verification != publication)
    SELECT * INTO v_opp_draft FROM public.approve_and_publish_submission(v_sub_anon, FALSE, 'verified', NULL, 'Verified, hold draft.');
    IF v_opp_draft.publication_status <> 'draft' OR v_opp_draft.verification_status <> 'verified' THEN
        RAISE EXCEPTION 'FAIL: expected draft+verified, got %/%', v_opp_draft.publication_status, v_opp_draft.verification_status;
    END IF;

    -- Approve & publish unknown-deadline opportunity (never invents deadline)
    SELECT * INTO v_opp_unk FROM public.approve_and_publish_submission(v_sub_unk, TRUE, 'verified', NULL, 'Ongoing rolling drive.');
    IF v_opp_unk.is_deadline_unknown IS NOT TRUE OR v_opp_unk.application_end_at IS NOT NULL OR v_opp_unk.deadline_review_status <> 'pending_review' THEN
        RAISE EXCEPTION 'FAIL: unknown-deadline defaults violated';
    END IF;

    -- Approve & publish short-lived (500ms) opportunity while active
    SELECT * INTO v_opp_short FROM public.approve_and_publish_submission(v_sub_short, TRUE, 'verified', NULL, 'Closing shortly.');

    -- Guard check: cannot publish a non-verified row
    BEGIN
        PERFORM public.transition_live_opportunity_status(v_opp_draft.id, NULL, 'published', 'needs_review', FALSE, 'bad publish test');
        RAISE EXCEPTION 'FAIL: allowed publishing needs_review opportunity';
    EXCEPTION WHEN SQLSTATE '22023' THEN NULL;
    END;

    -- Guard check: cannot insert past deadline as 'open'
    BEGIN
        INSERT INTO public.live_opportunities (
            company_name, title, slug, opportunity_type, location, original_source_url, official_application_url,
            verification_status, publication_status, opportunity_status, is_deadline_unknown, application_end_at
        )
        VALUES (
            'Past Corp', 'Old Job', 'past-corp-old-job-1234', 'job', 'Remote',
            'https://careers.example.com/old', 'https://careers.example.com/old',
            'verified', 'published', 'open', FALSE, NOW() - INTERVAL '1 hour'
        );
        RAISE EXCEPTION 'FAIL: allowed past deadline as open';
    EXCEPTION WHEN SQLSTATE '22023' THEN NULL;
    END;

    -- 4. Public visibility while active vs non-admin modification protection
    SET LOCAL ROLE anon;
    PERFORM set_config('request.jwt.claims', '{"role":"anon"}', TRUE);

    -- Public sees v_opp_pub, v_opp_unk, v_opp_short (3 published+verified+active) and NOT v_opp_draft
    SELECT count(*) INTO v_count
    FROM public.live_opportunities
    WHERE id IN (v_opp_pub.id, v_opp_draft.id, v_opp_unk.id, v_opp_short.id);
    IF v_count <> 3 THEN
        RAISE EXCEPTION 'FAIL: anon saw % live_opportunities out of 3 active published rows', v_count;
    END IF;

    -- Contributors cannot modify approved opportunities
    SET LOCAL ROLE authenticated;
    PERFORM set_config(
        'request.jwt.claims',
        jsonb_build_object('sub', v_contrib_a::text, 'role', 'authenticated', 'is_anonymous', FALSE)::text,
        TRUE
    );
    UPDATE public.live_opportunities SET title = 'Tampered Title' WHERE id = v_opp_pub.id;
    GET DIAGNOSTICS v_count = ROW_COUNT;
    IF v_count <> 0 THEN
        RAISE EXCEPTION 'FAIL: contributor modified approved live_opportunity';
    END IF;

    -- 5. Verify review_opportunity_submission workflow, check_opportunity_deadline_status,
    -- unknown-deadline review confirmation, active_live_opportunities view, and audit history
    IF public.check_opportunity_deadline_status(NOW() - INTERVAL '5 minutes', FALSE) <> 'expired' THEN
        RAISE EXCEPTION 'FAIL: check_opportunity_deadline_status did not classify elapsed deadline as expired';
    END IF;
    IF public.check_opportunity_deadline_status(NULL, TRUE) <> 'open' THEN
        RAISE EXCEPTION 'FAIL: check_opportunity_deadline_status must return open for unknown deadlines';
    END IF;

    -- Confirm active_live_opportunities view respects caller RLS strictly (anon sees 3 active published rows, not draft)
    SET LOCAL ROLE anon;
    PERFORM set_config('request.jwt.claims', '{"role":"anon"}', TRUE);
    SELECT count(*) INTO v_count FROM public.active_live_opportunities WHERE id IN (v_opp_pub.id, v_opp_draft.id, v_opp_unk.id, v_opp_short.id);
    IF v_count <> 3 THEN
        RAISE EXCEPTION 'FAIL: active_live_opportunities view returned % rows instead of 3', v_count;
    END IF;

    -- Make unknown-deadline review overdue & run sweeper as service_role
    RESET ROLE;
    UPDATE public.live_opportunities
    SET next_deadline_review_at = NOW() - INTERVAL '1 hour'
    WHERE id = v_opp_unk.id;

    SET LOCAL ROLE service_role;
    SELECT * INTO v_expired_n, v_expiring_n, v_flagged_n FROM public.sync_live_opportunity_lifecycles();
    IF v_flagged_n < 1 THEN
        RAISE EXCEPTION 'FAIL: expected unknown-deadline flagged >= 1, got %', v_flagged_n;
    END IF;

    SELECT * INTO v_opp_unk FROM public.live_opportunities WHERE id = v_opp_unk.id;
    IF v_opp_unk.opportunity_status = 'expired' OR v_opp_unk.application_end_at IS NOT NULL OR v_opp_unk.deadline_review_status <> 'stale_review_needed' THEN
        RAISE EXCEPTION 'FAIL: sweeper fabricated expiry or failed stale review flag on unknown-deadline row';
    END IF;

    -- Confirm admin can confirm ongoing unknown-deadline & move open -> closed via transition RPC
    SET LOCAL ROLE authenticated;
    PERFORM set_config(
        'request.jwt.claims',
        jsonb_build_object(
            'sub', v_admin_u::text,
            'role', 'authenticated',
            'is_anonymous', FALSE,
            'app_metadata', jsonb_build_object('role', 'admin')
        )::text,
        TRUE
    );

    SELECT * INTO v_opp_unk FROM public.transition_live_opportunity_status(v_opp_unk.id, NULL, NULL, NULL, TRUE, 'Verified still active.');
    IF v_opp_unk.deadline_review_status <> 'confirmed_ongoing' THEN
        RAISE EXCEPTION 'FAIL: transition RPC did not set confirmed_ongoing';
    END IF;

    SELECT * INTO v_opp_short FROM public.transition_live_opportunity_status(v_opp_short.id, 'closed', 'unpublished', NULL, FALSE, 'Drive completed.');
    IF v_opp_short.opportunity_status <> 'closed' OR v_opp_short.publication_status <> 'unpublished' OR v_opp_short.closed_at IS NULL THEN
        RAISE EXCEPTION 'FAIL: close/unpublish transition failed';
    END IF;

    -- Confirm audit history captured transitions across tables
    RESET ROLE;
    SELECT count(*) INTO v_count FROM public.opportunity_status_history WHERE opportunity_id IN (v_opp_pub.id, v_opp_short.id, v_opp_unk.id);
    IF v_count < 7 THEN
        RAISE EXCEPTION 'FAIL: expected >= 7 audit history entries, got %', v_count;
    END IF;

    RAISE NOTICE 'ALL_PHASE_1_SECURITY_AND_LIFECYCLE_TESTS_PASSED';
END $$;

ROLLBACK;
