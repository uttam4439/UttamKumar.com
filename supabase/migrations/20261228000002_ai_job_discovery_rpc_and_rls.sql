-- ==============================================================================
-- Migration Part 2: Discovery Triggers, Search RPC & RLS
-- ==============================================================================

-- 9. Trigger to compute normalized_title, search_document, weighted fts & updated_at
CREATE OR REPLACE FUNCTION public.build_opportunity_search_document(
  p_title TEXT,
  p_company_name TEXT,
  p_domain TEXT,
  p_category TEXT,
  p_specialization TEXT,
  p_required_skills TEXT[],
  p_preferred_skills TEXT[],
  p_experience_level TEXT,
  p_opportunity_type TEXT,
  p_country TEXT,
  p_city TEXT,
  p_work_mode TEXT,
  p_description TEXT
)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = public, extensions
AS $$
  SELECT trim(
    concat_ws(
      E'\n',
      'Role: ' || COALESCE(NULLIF(trim(p_title), ''), ''),
      'Company: ' || COALESCE(NULLIF(trim(p_company_name), ''), ''),
      CASE WHEN NULLIF(trim(COALESCE(p_domain, '')), '') IS NOT NULL
        THEN 'Domain: ' || trim(p_domain) ELSE NULL END,
      CASE WHEN NULLIF(trim(COALESCE(p_category, '')), '') IS NOT NULL
        THEN 'Category: ' || trim(p_category) ELSE NULL END,
      CASE WHEN NULLIF(trim(COALESCE(p_specialization, '')), '') IS NOT NULL
        THEN 'Specialization: ' || trim(p_specialization) ELSE NULL END,
      CASE WHEN cardinality(COALESCE(p_required_skills, '{}')) > 0
        THEN 'Required Skills: ' || array_to_string(p_required_skills, ', ') ELSE NULL END,
      CASE WHEN cardinality(COALESCE(p_preferred_skills, '{}')) > 0
        THEN 'Preferred Skills: ' || array_to_string(p_preferred_skills, ', ') ELSE NULL END,
      CASE WHEN NULLIF(trim(COALESCE(p_experience_level, '')), '') IS NOT NULL
        THEN 'Experience: ' || trim(p_experience_level) ELSE NULL END,
      CASE WHEN NULLIF(trim(COALESCE(p_opportunity_type, '')), '') IS NOT NULL
        THEN 'Type: ' || trim(p_opportunity_type) ELSE NULL END,
      CASE WHEN NULLIF(trim(COALESCE(p_city, '')), '') IS NOT NULL OR NULLIF(trim(COALESCE(p_country, '')), '') IS NOT NULL
        THEN 'Location: ' || concat_ws(', ', NULLIF(trim(p_city), ''), NULLIF(trim(p_country), '')) ELSE NULL END,
      CASE WHEN NULLIF(trim(COALESCE(p_work_mode, '')), '') IS NOT NULL
        THEN 'Work Mode: ' || trim(p_work_mode) ELSE NULL END,
      CASE WHEN NULLIF(trim(COALESCE(p_description, '')), '') IS NOT NULL
        THEN 'Summary: ' || left(regexp_replace(trim(p_description), '\s+', ' ', 'g'), 1400) ELSE NULL END
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.opportunities_prepare_search_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, extensions
AS $$
DECLARE
  v_old_doc TEXT;
  v_new_doc TEXT;
BEGIN
  NEW.updated_at := NOW();
  NEW.normalized_title := lower(regexp_replace(trim(COALESCE(NEW.title, '')), '[^a-zA-Z0-9]+', ' ', 'g'));
  NEW.normalized_title := trim(regexp_replace(NEW.normalized_title, '\s+', ' ', 'g'));

  IF NEW.verification_status = 'CLOSED' THEN
    NEW.is_active := false;
  END IF;

  v_new_doc := public.build_opportunity_search_document(
    NEW.title,
    NEW.company_name,
    NEW.domain,
    NEW.job_category,
    NEW.specialization,
    NEW.required_skills,
    NEW.preferred_skills,
    NEW.experience_level,
    NEW.opportunity_type,
    NEW.country,
    NEW.city,
    NEW.work_mode,
    NEW.description
  );

  NEW.search_document := v_new_doc;

  NEW.fts :=
    setweight(to_tsvector('english', COALESCE(NEW.title, '')), 'A') ||
    setweight(
      to_tsvector(
        'english',
        concat_ws(
          ' ',
          COALESCE(NEW.company_name, ''),
          COALESCE(NEW.domain, ''),
          COALESCE(NEW.job_category, ''),
          COALESCE(NEW.specialization, ''),
          array_to_string(COALESCE(NEW.required_skills, '{}'), ' '),
          array_to_string(COALESCE(NEW.preferred_skills, '{}'), ' ')
        )
      ),
      'B'
    ) ||
    setweight(
      to_tsvector(
        'english',
        concat_ws(
          ' ',
          COALESCE(NEW.opportunity_type, ''),
          COALESCE(NEW.experience_level, ''),
          COALESCE(NEW.country, ''),
          COALESCE(NEW.state, ''),
          COALESCE(NEW.city, ''),
          COALESCE(NEW.work_mode, ''),
          left(COALESCE(NEW.description, ''), 2000)
        )
      ),
      'C'
    );

  IF TG_OP = 'INSERT' THEN
    IF NEW.embedding IS NULL THEN
      NEW.embedding_status := 'pending';
    ELSE
      NEW.embedding_status := 'completed';
      NEW.embedded_at := COALESCE(NEW.embedded_at, NOW());
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    v_old_doc := COALESCE(OLD.search_document, '');
    IF NEW.embedding IS NOT DISTINCT FROM OLD.embedding AND v_new_doc IS DISTINCT FROM v_old_doc THEN
      NEW.embedding_status := 'pending';
    ELSIF NEW.embedding IS DISTINCT FROM OLD.embedding AND NEW.embedding IS NOT NULL THEN
      NEW.embedding_status := 'completed';
      NEW.embedded_at := NOW();
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_opportunities_prepare_search ON public.opportunities;
CREATE TRIGGER trg_opportunities_prepare_search
  BEFORE INSERT OR UPDATE ON public.opportunities
  FOR EACH ROW
  EXECUTE FUNCTION public.opportunities_prepare_search_fields();

-- 10. Lifecycle helper to close expired discovered opportunities cleanly
CREATE OR REPLACE FUNCTION public.expire_stale_discovered_opportunities()
RETURNS INTEGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_closed_count INTEGER := 0;
BEGIN
  WITH expired_rows AS (
    UPDATE public.opportunities o
    SET verification_status = 'CLOSED',
        is_active = false,
        verification_summary = COALESCE(o.verification_summary || ' | ', '') || 'Closed automatically: application deadline passed.'
    WHERE o.application_deadline IS NOT NULL
      AND o.application_deadline <= NOW()
      AND (o.verification_status <> 'CLOSED' OR o.is_active = true)
    RETURNING o.id, o.verification_status
  ),
  logged AS (
    INSERT INTO public.opportunity_change_history (
      opportunity_id,
      change_type,
      changed_fields,
      previous_status,
      new_status
    )
    SELECT
      id,
      'expired',
      jsonb_build_object('reason', 'application_deadline_passed', 'expired_at', NOW()),
      verification_status,
      'CLOSED'
    FROM expired_rows
  )
  SELECT COUNT(*) INTO v_closed_count FROM expired_rows;

  RETURN v_closed_count;
END;
$$;

-- 11. Hybrid Search RPC for Verified Active Opportunities
--     Combines verified scraper opportunities + published/verified live_opportunities
CREATE OR REPLACE FUNCTION public.search_verified_opportunities(
  query_text TEXT DEFAULT '',
  query_embedding extensions.vector(384) DEFAULT NULL,
  filter_country TEXT DEFAULT NULL,
  filter_city TEXT DEFAULT NULL,
  filter_work_mode TEXT DEFAULT NULL,
  filter_opportunity_type TEXT DEFAULT NULL,
  filter_experience_level TEXT DEFAULT NULL,
  filter_domain TEXT DEFAULT NULL,
  filter_skills TEXT[] DEFAULT NULL,
  stipend_required BOOLEAN DEFAULT FALSE,
  match_count INT DEFAULT 40
)
RETURNS TABLE (
  id UUID,
  company_id TEXT,
  company_name TEXT,
  company_slug TEXT,
  company_logo_url TEXT,
  company_industry TEXT,
  company_careers_url TEXT,
  career_source_id UUID,
  ats_job_id TEXT,
  title TEXT,
  description TEXT,
  job_category TEXT,
  domain TEXT,
  specialization TEXT,
  required_skills TEXT[],
  preferred_skills TEXT[],
  experience_level TEXT,
  min_experience_years NUMERIC,
  max_experience_years NUMERIC,
  experience_raw TEXT,
  opportunity_type TEXT,
  employment_type TEXT,
  location_raw TEXT,
  country TEXT,
  state TEXT,
  city TEXT,
  work_mode TEXT,
  salary_min NUMERIC,
  salary_max NUMERIC,
  stipend_amount NUMERIC,
  currency TEXT,
  compensation_raw TEXT,
  application_deadline TIMESTAMPTZ,
  posting_date TIMESTAMPTZ,
  original_source_url TEXT,
  official_application_url TEXT,
  source_type TEXT,
  source_origin TEXT,
  verification_status TEXT,
  last_discovered_at TIMESTAMPTZ,
  last_verified_at TIMESTAMPTZ,
  fts_rank DOUBLE PRECISION,
  semantic_similarity DOUBLE PRECISION,
  trigram_similarity DOUBLE PRECISION
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
  WITH params AS (
    SELECT
      NULLIF(trim(COALESCE(query_text, '')), '') AS q,
      GREATEST(1, LEAST(COALESCE(match_count, 40), 100)) AS lim
  ),
  tsq AS (
    SELECT
      CASE
        WHEN p.q IS NULL THEN NULL::tsquery
        ELSE COALESCE(
          NULLIF(websearch_to_tsquery('english', p.q), ''::tsquery),
          NULLIF(plainto_tsquery('english', p.q), ''::tsquery)
        )
      END AS query
    FROM params p
  ),
  unified AS (
    SELECT
      o.id,
      o.company_id,
      o.company_name,
      c.slug AS company_slug,
      c.logo_url AS company_logo_url,
      c.industry AS company_industry,
      c.careers_url AS company_careers_url,
      o.career_source_id,
      o.ats_job_id,
      o.title,
      o.description,
      o.job_category,
      o.domain,
      o.specialization,
      o.required_skills,
      o.preferred_skills,
      o.experience_level,
      o.min_experience_years,
      o.max_experience_years,
      o.experience_raw,
      o.opportunity_type,
      o.employment_type,
      o.location_raw,
      o.country,
      o.state,
      o.city,
      o.work_mode,
      o.salary_min,
      o.salary_max,
      o.stipend_amount,
      o.currency,
      o.compensation_raw,
      o.application_deadline,
      o.posting_date,
      o.original_source_url,
      o.official_application_url,
      o.source_type,
      'official_scraper'::TEXT AS source_origin,
      o.verification_status,
      o.last_discovered_at,
      o.last_verified_at,
      o.fts,
      o.embedding
    FROM public.opportunities o
    LEFT JOIN public.companies c ON c.id = o.company_id
    WHERE o.verification_status = 'VERIFIED'
      AND o.is_active = true
      AND (o.application_deadline IS NULL OR o.application_deadline > NOW())

    UNION ALL

    SELECT
      lo.id,
      lo.company_id,
      lo.company_name,
      c.slug AS company_slug,
      c.logo_url AS company_logo_url,
      c.industry AS company_industry,
      COALESCE(c.careers_url, lo.company_website) AS company_careers_url,
      NULL::UUID AS career_source_id,
      lo.slug AS ats_job_id,
      lo.title,
      lo.description,
      NULL::TEXT AS job_category,
      c.industry AS domain,
      NULL::TEXT AS specialization,
      '{}'::TEXT[] AS required_skills,
      '{}'::TEXT[] AS preferred_skills,
      lo.eligibility AS experience_level,
      NULL::NUMERIC AS min_experience_years,
      NULL::NUMERIC AS max_experience_years,
      lo.eligibility AS experience_raw,
      initcap(replace(lo.opportunity_type, '_', ' ')) AS opportunity_type,
      lo.employment_type,
      lo.location AS location_raw,
      lo.country,
      lo.state,
      lo.city,
      CASE
        WHEN lower(COALESCE(lo.work_mode, '')) = 'remote' THEN 'Remote'
        WHEN lower(COALESCE(lo.work_mode, '')) = 'hybrid' THEN 'Hybrid'
        WHEN lower(COALESCE(lo.work_mode, '')) IN ('onsite', 'on-site', 'in-office') THEN 'Onsite'
        ELSE NULL
      END AS work_mode,
      NULL::NUMERIC AS salary_min,
      NULL::NUMERIC AS salary_max,
      NULL::NUMERIC AS stipend_amount,
      NULL::TEXT AS currency,
      NULL::TEXT AS compensation_raw,
      lo.application_end_at AS application_deadline,
      lo.published_at AS posting_date,
      lo.original_source_url,
      lo.official_application_url,
      'official_career_page'::TEXT AS source_type,
      'community_curated_live'::TEXT AS source_origin,
      'VERIFIED'::TEXT AS verification_status,
      COALESCE(lo.published_at, lo.created_at) AS last_discovered_at,
      lo.last_verified_at,
      to_tsvector(
        'english',
        concat_ws(' ', lo.title, lo.company_name, lo.description, lo.opportunity_type, lo.country, lo.city, lo.location, lo.eligibility)
      ) AS fts,
      NULL::extensions.vector(384) AS embedding
    FROM public.live_opportunities lo
    LEFT JOIN public.companies c ON c.id = lo.company_id
    WHERE lo.publication_status = 'published'
      AND lo.verification_status = 'verified'
      AND lo.opportunity_status IN ('open', 'expiring_soon')
      AND (lo.application_end_at IS NULL OR lo.application_end_at > NOW())
  ),
  filtered AS (
    SELECT u.*
    FROM unified u
    WHERE
      (NULLIF(trim(COALESCE(filter_country, '')), '') IS NULL
        OR lower(COALESCE(u.country, '')) = lower(trim(filter_country))
        OR lower(COALESCE(u.location_raw, '')) LIKE '%' || lower(trim(filter_country)) || '%')
      AND (NULLIF(trim(COALESCE(filter_city, '')), '') IS NULL
        OR lower(COALESCE(u.city, '')) LIKE '%' || lower(trim(filter_city)) || '%'
        OR lower(COALESCE(u.location_raw, '')) LIKE '%' || lower(trim(filter_city)) || '%')
      AND (NULLIF(trim(COALESCE(filter_work_mode, '')), '') IS NULL
        OR lower(COALESCE(u.work_mode, '')) = lower(trim(filter_work_mode)))
      AND (NULLIF(trim(COALESCE(filter_opportunity_type, '')), '') IS NULL
        OR lower(COALESCE(u.opportunity_type, '')) LIKE '%' || lower(trim(filter_opportunity_type)) || '%')
      AND (NULLIF(trim(COALESCE(filter_experience_level, '')), '') IS NULL
        OR lower(COALESCE(u.experience_level, '')) LIKE '%' || lower(trim(filter_experience_level)) || '%')
      AND (NULLIF(trim(COALESCE(filter_domain, '')), '') IS NULL
        OR lower(COALESCE(u.domain, '')) LIKE '%' || lower(trim(filter_domain)) || '%'
        OR lower(COALESCE(u.job_category, '')) LIKE '%' || lower(trim(filter_domain)) || '%'
        OR lower(COALESCE(u.title, '')) LIKE '%' || lower(trim(filter_domain)) || '%')
      AND (NOT COALESCE(stipend_required, FALSE)
        OR COALESCE(u.stipend_amount, 0) > 0
        OR COALESCE(u.salary_min, 0) > 0)
      AND (filter_skills IS NULL OR cardinality(filter_skills) = 0
        OR EXISTS (
          SELECT 1
          FROM unnest(u.required_skills || u.preferred_skills) sk
          WHERE lower(sk) = ANY (SELECT lower(x) FROM unnest(filter_skills) x)
        )
        OR EXISTS (
          SELECT 1
          FROM unnest(filter_skills) x
          WHERE lower(COALESCE(u.title, '') || ' ' || COALESCE(u.description, '')) LIKE '%' || lower(x) || '%'
        ))
  ),
  scored AS (
    SELECT
      f.*,
      COALESCE(ts_rank_cd(f.fts, t.query), 0.0)::DOUBLE PRECISION AS fts_rank,
      CASE
        WHEN query_embedding IS NOT NULL AND f.embedding IS NOT NULL THEN
          (-(f.embedding <#> query_embedding))::DOUBLE PRECISION
        ELSE 0.0::DOUBLE PRECISION
      END AS semantic_similarity,
      CASE
        WHEN p.q IS NOT NULL THEN
          GREATEST(
            extensions.similarity(lower(f.title), lower(p.q)),
            extensions.similarity(lower(f.company_name), lower(p.q))
          )::DOUBLE PRECISION
        ELSE 0.0::DOUBLE PRECISION
      END AS trigram_similarity
    FROM filtered f
    CROSS JOIN params p
    CROSS JOIN tsq t
  )
  SELECT
    s.id,
    s.company_id,
    s.company_name,
    s.company_slug,
    s.company_logo_url,
    s.company_industry,
    s.company_careers_url,
    s.career_source_id,
    s.ats_job_id,
    s.title,
    s.description,
    s.job_category,
    s.domain,
    s.specialization,
    s.required_skills,
    s.preferred_skills,
    s.experience_level,
    s.min_experience_years,
    s.max_experience_years,
    s.experience_raw,
    s.opportunity_type,
    s.employment_type,
    s.location_raw,
    s.country,
    s.state,
    s.city,
    s.work_mode,
    s.salary_min,
    s.salary_max,
    s.stipend_amount,
    s.currency,
    s.compensation_raw,
    s.application_deadline,
    s.posting_date,
    s.original_source_url,
    s.official_application_url,
    s.source_type,
    s.source_origin,
    s.verification_status,
    s.last_discovered_at,
    s.last_verified_at,
    s.fts_rank,
    s.semantic_similarity,
    s.trigram_similarity
  FROM scored s
  ORDER BY
    (s.fts_rank * 2.0 + s.semantic_similarity * 1.5 + s.trigram_similarity * 1.2) DESC,
    s.last_verified_at DESC NULLS LAST,
    s.posting_date DESC NULLS LAST
  LIMIT (SELECT lim FROM params);
$$;

-- 12. Row Level Security (Least Privilege)
ALTER TABLE public.career_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opportunity_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opportunity_change_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scraper_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.search_queries ENABLE ROW LEVEL SECURITY;

-- Grants for API exposure on public read tables only
REVOKE ALL ON public.career_sources FROM anon, authenticated;
GRANT SELECT ON public.career_sources TO anon, authenticated;
GRANT ALL ON public.career_sources TO service_role;

REVOKE ALL ON public.opportunities FROM anon, authenticated;
GRANT SELECT ON public.opportunities TO anon, authenticated;
GRANT ALL ON public.opportunities TO service_role;

REVOKE ALL ON public.opportunity_skills FROM anon, authenticated;
GRANT SELECT ON public.opportunity_skills TO anon, authenticated;
GRANT ALL ON public.opportunity_skills TO service_role;

-- Internal audit, telemetry, and run history tables: service_role only
REVOKE ALL ON public.opportunity_change_history FROM anon, authenticated;
GRANT ALL ON public.opportunity_change_history TO service_role;

REVOKE ALL ON public.scraper_runs FROM anon, authenticated;
GRANT ALL ON public.scraper_runs TO service_role;

REVOKE ALL ON public.verification_logs FROM anon, authenticated;
GRANT ALL ON public.verification_logs TO service_role;

REVOKE ALL ON public.search_queries FROM anon, authenticated;
GRANT ALL ON public.search_queries TO service_role;

-- Policies: public can read active career_sources and strictly VERIFIED active opportunities
CREATE POLICY "Public reads active career sources"
  ON public.career_sources
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

CREATE POLICY "Service role manages career sources"
  ON public.career_sources
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Public reads verified active opportunities"
  ON public.opportunities
  FOR SELECT
  TO anon, authenticated
  USING (
    verification_status = 'VERIFIED'
    AND is_active = true
    AND (application_deadline IS NULL OR application_deadline > NOW())
  );

CREATE POLICY "Service role manages opportunities"
  ON public.opportunities
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Public reads verified opportunity skills"
  ON public.opportunity_skills
  FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.opportunities o
      WHERE o.id = opportunity_id
        AND o.verification_status = 'VERIFIED'
        AND o.is_active = true
        AND (o.application_deadline IS NULL OR o.application_deadline > NOW())
    )
  );

CREATE POLICY "Service role manages opportunity skills"
  ON public.opportunity_skills
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Service role manages opportunity change history"
  ON public.opportunity_change_history
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Service role manages scraper runs"
  ON public.scraper_runs
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Service role manages verification logs"
  ON public.verification_logs
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Service role manages search queries"
  ON public.search_queries
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Function execution permissions
REVOKE ALL ON FUNCTION public.build_opportunity_search_document FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.build_opportunity_search_document TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.expire_stale_discovered_opportunities FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.expire_stale_discovered_opportunities TO service_role;

REVOKE ALL ON FUNCTION public.search_verified_opportunities FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_verified_opportunities TO anon, authenticated, service_role;
