-- Migration: Active Opportunities Rebuild (Curated Single-Table Architecture)
-- Replaces legacy live_opportunities / opportunity_submissions / opportunity_status_history
-- with one clean primary table `public.active_opportunities`, Asia/Kolkata date-driven
-- expiration, strict RLS, duplicate prevention, and separation from Company Directory.

-- 1. Primary curated table
CREATE TABLE IF NOT EXISTS public.active_opportunities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  company_id TEXT NULL REFERENCES public.companies(id) ON DELETE SET NULL,
  title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 2 AND 240),
  company_name TEXT NOT NULL CHECK (char_length(btrim(company_name)) BETWEEN 2 AND 180),
  opportunity_type TEXT NOT NULL CHECK (
    opportunity_type IN (
      'Internship',
      'Full-time',
      'Part-time',
      'Contract',
      'Apprenticeship',
      'Fellowship',
      'Walk-in Drive',
      'Campus Drive',
      'Off-campus Drive'
    )
  ),
  location TEXT NOT NULL CHECK (char_length(btrim(location)) >= 2),
  salary_min NUMERIC(12, 2) NULL CHECK (salary_min IS NULL OR salary_min >= 0),
  salary_max NUMERIC(12, 2) NULL CHECK (salary_max IS NULL OR salary_max >= 0),
  compensation_currency TEXT NOT NULL DEFAULT 'INR' CHECK (
    char_length(btrim(compensation_currency)) BETWEEN 1 AND 8
  ),
  compensation_period TEXT NULL CHECK (
    compensation_period IS NULL OR compensation_period IN ('monthly', 'yearly', 'hourly', 'one_time')
  ),
  compensation_status TEXT NOT NULL DEFAULT 'Not disclosed' CHECK (
    compensation_status IN ('Disclosed', 'Not disclosed')
  ),
  application_start DATE NULL,
  application_end DATE NOT NULL,
  source_name TEXT NOT NULL CHECK (char_length(btrim(source_name)) >= 2),
  source_url TEXT NOT NULL CHECK (source_url ~* '^https?://[^[:space:]/$.?#][^[:space:]]*$'),
  application_url TEXT NOT NULL CHECK (application_url ~* '^https?://[^[:space:]/$.?#][^[:space:]]*$'),
  description TEXT NOT NULL CHECK (char_length(btrim(description)) >= 10),
  eligibility TEXT NOT NULL CHECK (char_length(btrim(eligibility)) >= 2),
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (
    status IN ('Pending', 'Active', 'Expired', 'Rejected')
  ),
  submission_id TEXT NULL,
  dedup_fingerprint TEXT NOT NULL UNIQUE,
  approved_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT chk_active_opp_dates CHECK (
    application_start IS NULL OR application_end >= application_start
  ),
  CONSTRAINT chk_active_opp_compensation CHECK (
    (
      compensation_status = 'Not disclosed'
      AND salary_min IS NULL
      AND salary_max IS NULL
      AND compensation_period IS NULL
    )
    OR (
      compensation_status = 'Disclosed'
      AND (salary_min IS NOT NULL OR salary_max IS NOT NULL)
      AND compensation_period IS NOT NULL
      AND (salary_min IS NULL OR salary_max IS NULL OR salary_max >= salary_min)
    )
  )
);

-- 2. Indexes for fast public reads, company linking, and duplicate prevention
CREATE UNIQUE INDEX IF NOT EXISTS idx_active_opportunities_submission_id
  ON public.active_opportunities (submission_id)
  WHERE submission_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_active_opportunities_unique_apply_window
  ON public.active_opportunities (
    lower(btrim(company_name)),
    lower(btrim(regexp_replace(application_url, '/+$', ''))),
    application_end
  );

CREATE INDEX IF NOT EXISTS idx_active_opportunities_public_feed
  ON public.active_opportunities (application_end ASC, approved_at DESC, created_at DESC)
  WHERE status = 'Active';

CREATE INDEX IF NOT EXISTS idx_active_opportunities_company_id
  ON public.active_opportunities (company_id)
  WHERE company_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_active_opportunities_type_active
  ON public.active_opportunities (opportunity_type, application_end ASC)
  WHERE status = 'Active';

-- 3. Slugify & write-normalization helpers in private schema
CREATE OR REPLACE FUNCTION private.slugify_active_opportunity(
  p_company TEXT,
  p_title TEXT,
  p_id UUID
)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $$
  SELECT
    COALESCE(
      NULLIF(
        left(
          regexp_replace(
            regexp_replace(lower(trim(COALESCE(p_company, '') || ' ' || COALESCE(p_title, ''))), '[^a-z0-9]+', '-', 'g'),
            '(^-+|-+$)',
            '',
            'g'
          ),
          72
        ),
        ''
      ),
      'active-opportunity'
    )
    || '-' || left(replace(p_id::text, '-', ''), 8);
$$;

CREATE OR REPLACE FUNCTION private.before_active_opportunity_write()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE
  v_today_ist DATE := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_matched_company_id TEXT;
BEGIN
  IF NEW.id IS NULL THEN
    NEW.id := gen_random_uuid();
  END IF;

  NEW.title := regexp_replace(btrim(NEW.title), '\s+', ' ', 'g');
  NEW.company_name := regexp_replace(btrim(NEW.company_name), '\s+', ' ', 'g');
  NEW.location := regexp_replace(btrim(NEW.location), '\s+', ' ', 'g');
  NEW.source_name := regexp_replace(btrim(NEW.source_name), '\s+', ' ', 'g');
  NEW.source_url := btrim(NEW.source_url);
  NEW.application_url := btrim(NEW.application_url);
  NEW.description := btrim(NEW.description);
  NEW.eligibility := btrim(NEW.eligibility);

  IF NEW.submission_id IS NOT NULL THEN
    NEW.submission_id := NULLIF(btrim(NEW.submission_id), '');
  END IF;

  NEW.compensation_currency := COALESCE(NULLIF(upper(btrim(NEW.compensation_currency)), ''), 'INR');

  -- Never allow fabricated compensation numbers when Marked Not disclosed
  IF NEW.compensation_status = 'Not disclosed' THEN
    NEW.salary_min := NULL;
    NEW.salary_max := NULL;
    NEW.compensation_period := NULL;
  END IF;

  -- Link to an existing company in public.companies when exact name matches
  IF NEW.company_id IS NULL THEN
    SELECT c.id INTO v_matched_company_id
    FROM public.companies c
    WHERE lower(btrim(c.name)) = lower(NEW.company_name)
    LIMIT 1;

    IF v_matched_company_id IS NOT NULL THEN
      NEW.company_id := v_matched_company_id;
    END IF;
  END IF;

  -- Generate deterministic fingerprint and readable unique slug
  NEW.dedup_fingerprint := md5(
    lower(NEW.company_name) || '|' || lower(NEW.title) || '|' || NEW.application_end::text
  );

  IF TG_OP = 'INSERT' OR NULLIF(btrim(COALESCE(NEW.slug, '')), '') IS NULL THEN
    NEW.slug := private.slugify_active_opportunity(NEW.company_name, NEW.title, NEW.id);
  ELSE
    NEW.slug := lower(btrim(NEW.slug));
  END IF;

  -- Date-driven lifecycle enforcement in Asia/Kolkata business timezone
  IF NEW.status = 'Active' THEN
    IF NEW.approved_at IS NULL THEN
      NEW.approved_at := now();
    END IF;
    IF NEW.application_end < v_today_ist THEN
      NEW.status := 'Expired';
    END IF;
  ELSIF NEW.status IN ('Pending', 'Rejected') THEN
    NEW.approved_at := NULL;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.created_at := COALESCE(NEW.created_at, now());
    NEW.updated_at := now();
  ELSE
    NEW.created_at := OLD.created_at;
    NEW.updated_at := now();
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_before_active_opportunity_write ON public.active_opportunities;
CREATE TRIGGER trg_before_active_opportunity_write
  BEFORE INSERT OR UPDATE ON public.active_opportunities
  FOR EACH ROW
  EXECUTE FUNCTION private.before_active_opportunity_write();

-- 4. Optional status-sync maintenance helper (keeps stored status aligned; never deletes rows)
CREATE OR REPLACE FUNCTION public.sync_active_opportunity_expirations(
  p_reference_date DATE DEFAULT (now() AT TIME ZONE 'Asia/Kolkata')::date
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $$
DECLARE
  v_updated_count INTEGER := 0;
BEGIN
  UPDATE public.active_opportunities
  SET status = 'Expired',
      updated_at = now()
  WHERE status = 'Active'
    AND application_end < p_reference_date;

  GET DIAGNOSTICS v_updated_count = ROW_COUNT;
  RETURN v_updated_count;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_active_opportunity_expirations(DATE) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sync_active_opportunity_expirations(DATE) TO service_role;

-- 5. Strict Row-Level Security (public sees ONLY Active rows whose closing date >= today IST)
ALTER TABLE public.active_opportunities ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.active_opportunities FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.active_opportunities TO anon, authenticated;
GRANT ALL ON TABLE public.active_opportunities TO service_role;

DROP POLICY IF EXISTS "Public reads non-expired active opportunities" ON public.active_opportunities;
CREATE POLICY "Public reads non-expired active opportunities"
  ON public.active_opportunities
  FOR SELECT
  TO anon, authenticated
  USING (
    status = 'Active'
    AND application_end >= (now() AT TIME ZONE 'Asia/Kolkata')::date
  );

DROP POLICY IF EXISTS "Service role manages active opportunities" ON public.active_opportunities;
CREATE POLICY "Service role manages active opportunities"
  ON public.active_opportunities
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- 6. Decouple automated ATS Company Directory RPC from legacy live_opportunities table
CREATE OR REPLACE FUNCTION public.search_verified_opportunities(
  query_text text DEFAULT ''::text,
  query_embedding extensions.vector DEFAULT NULL::extensions.vector,
  filter_country text DEFAULT NULL::text,
  filter_city text DEFAULT NULL::text,
  filter_work_mode text DEFAULT NULL::text,
  filter_opportunity_type text DEFAULT NULL::text,
  filter_experience_level text DEFAULT NULL::text,
  filter_domain text DEFAULT NULL::text,
  filter_skills text[] DEFAULT NULL::text[],
  stipend_required boolean DEFAULT false,
  match_count integer DEFAULT 40
)
RETURNS TABLE(
  id uuid,
  company_id text,
  company_name text,
  company_slug text,
  company_logo_url text,
  company_industry text,
  company_careers_url text,
  career_source_id uuid,
  ats_job_id text,
  title text,
  description text,
  job_category text,
  domain text,
  specialization text,
  required_skills text[],
  preferred_skills text[],
  experience_level text,
  min_experience_years numeric,
  max_experience_years numeric,
  experience_raw text,
  opportunity_type text,
  employment_type text,
  location_raw text,
  country text,
  state text,
  city text,
  work_mode text,
  salary_min numeric,
  salary_max numeric,
  stipend_amount numeric,
  currency text,
  compensation_raw text,
  application_deadline timestamp with time zone,
  posting_date timestamp with time zone,
  original_source_url text,
  official_application_url text,
  source_type text,
  source_origin text,
  verification_status text,
  last_discovered_at timestamp with time zone,
  last_verified_at timestamp with time zone,
  fts_rank double precision,
  semantic_similarity double precision,
  trigram_similarity double precision
)
LANGUAGE sql
STABLE
SET search_path TO 'public', 'extensions'
AS $function$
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
$function$;
