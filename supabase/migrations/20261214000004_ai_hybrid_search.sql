-- ==============================================================================
-- Migration 004: AI-Powered Hybrid Search (pgvector + FTS + Trigram + RRF)
-- Opportunity Finder
-- ==============================================================================

-- 1. Enable required extensions in the extensions schema (Supabase best practice)
CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA extensions;

-- 2. Extend public.companies with optional structured metadata & embedding tracking
--    All new metadata columns remain optional/nullable or empty-array defaulted so
--    missing metadata is never fabricated.
ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS technologies TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS job_roles TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS countries TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS opportunity_types TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS experience_levels TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS work_arrangements TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS company_type TEXT,
  ADD COLUMN IF NOT EXISTS search_document TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS fts TSVECTOR,
  ADD COLUMN IF NOT EXISTS embedding extensions.vector(384),
  ADD COLUMN IF NOT EXISTS embedding_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (embedding_status IN ('pending', 'processing', 'completed', 'failed')),
  ADD COLUMN IF NOT EXISTS embedding_model TEXT NOT NULL DEFAULT 'Supabase/gte-small',
  ADD COLUMN IF NOT EXISTS embedding_version TEXT NOT NULL DEFAULT 'gte-small-384-v1',
  ADD COLUMN IF NOT EXISTS embedding_content_hash TEXT,
  ADD COLUMN IF NOT EXISTS embedding_error TEXT,
  ADD COLUMN IF NOT EXISTS embedded_at TIMESTAMPTZ;

-- 3. Deterministic search document & weighted FTS builder (SECURITY INVOKER, explicit search_path)
CREATE OR REPLACE FUNCTION public.build_company_search_document(
  p_name TEXT,
  p_industry TEXT,
  p_company_type TEXT,
  p_categories TEXT[],
  p_famous_for TEXT,
  p_description TEXT,
  p_locations TEXT[],
  p_countries TEXT[],
  p_work_modes TEXT[],
  p_technologies TEXT[],
  p_job_roles TEXT[],
  p_opportunity_types TEXT[],
  p_experience_levels TEXT[]
)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = public, extensions
AS $$
  SELECT trim(
    concat_ws(
      E'\n',
      'Company: ' || COALESCE(NULLIF(trim(p_name), ''), ''),
      'Industry: ' || COALESCE(NULLIF(trim(p_industry), ''), ''),
      CASE WHEN NULLIF(trim(COALESCE(p_company_type, '')), '') IS NOT NULL
        THEN 'Company Type: ' || trim(p_company_type) ELSE NULL END,
      CASE WHEN cardinality(COALESCE(p_categories, '{}')) > 0
        THEN 'Categories: ' || array_to_string(p_categories, ', ') ELSE NULL END,
      CASE WHEN cardinality(COALESCE(p_job_roles, '{}')) > 0
        THEN 'Roles: ' || array_to_string(p_job_roles, ', ') ELSE NULL END,
      CASE WHEN cardinality(COALESCE(p_technologies, '{}')) > 0
        THEN 'Technologies: ' || array_to_string(p_technologies, ', ') ELSE NULL END,
      CASE WHEN cardinality(COALESCE(p_opportunity_types, '{}')) > 0
        THEN 'Opportunity Types: ' || array_to_string(p_opportunity_types, ', ') ELSE NULL END,
      CASE WHEN cardinality(COALESCE(p_experience_levels, '{}')) > 0
        THEN 'Experience Levels: ' || array_to_string(p_experience_levels, ', ') ELSE NULL END,
      CASE WHEN NULLIF(trim(COALESCE(p_famous_for, '')), '') IS NOT NULL
        THEN 'Focus: ' || trim(p_famous_for) ELSE NULL END,
      CASE WHEN NULLIF(trim(COALESCE(p_description, '')), '') IS NOT NULL
           AND trim(COALESCE(p_description, '')) <> trim(COALESCE(p_famous_for, ''))
        THEN 'Overview: ' || trim(p_description) ELSE NULL END,
      CASE WHEN cardinality(COALESCE(p_countries, '{}')) > 0
        THEN 'Countries: ' || array_to_string(p_countries, ', ') ELSE NULL END,
      CASE WHEN cardinality(COALESCE(p_locations, '{}')) > 0
        THEN 'Locations: ' || array_to_string(p_locations, ', ') ELSE NULL END,
      CASE WHEN cardinality(COALESCE(p_work_modes, '{}')) > 0
        THEN 'Work Modes: ' || array_to_string(p_work_modes, ', ') ELSE NULL END
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.companies_prepare_search_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, extensions
AS $$
DECLARE
  v_old_doc TEXT;
  v_new_doc TEXT;
BEGIN
  IF cardinality(COALESCE(NEW.work_arrangements, '{}')) = 0 AND cardinality(COALESCE(NEW.work_modes, '{}')) > 0 THEN
    NEW.work_arrangements := NEW.work_modes;
  END IF;

  IF NULLIF(trim(COALESCE(NEW.company_type, '')), '') IS NULL THEN
    NEW.company_type := NEW.industry;
  END IF;

  v_new_doc := public.build_company_search_document(
    NEW.name,
    NEW.industry,
    NEW.company_type,
    NEW.categories,
    NEW.famous_for,
    NEW.description,
    NEW.locations,
    NEW.countries,
    NEW.work_modes,
    NEW.technologies,
    NEW.job_roles,
    NEW.opportunity_types,
    NEW.experience_levels
  );

  NEW.search_document := v_new_doc;

  NEW.fts :=
    setweight(to_tsvector('english', COALESCE(NEW.name, '')), 'A') ||
    setweight(to_tsvector('english', concat_ws(' ', COALESCE(NEW.industry, ''), COALESCE(NEW.company_type, ''), array_to_string(COALESCE(NEW.categories, '{}'), ' '), array_to_string(COALESCE(NEW.job_roles, '{}'), ' '), array_to_string(COALESCE(NEW.countries, '{}'), ' '), array_to_string(COALESCE(NEW.opportunity_types, '{}'), ' '), array_to_string(COALESCE(NEW.experience_levels, '{}'), ' '))), 'B') ||
    setweight(to_tsvector('english', concat_ws(' ', COALESCE(NEW.famous_for, ''), COALESCE(NEW.description, ''), array_to_string(COALESCE(NEW.technologies, '{}'), ' '), array_to_string(COALESCE(NEW.locations, '{}'), ' '), array_to_string(COALESCE(NEW.work_modes, '{}'), ' '))), 'C');

  IF TG_OP = 'INSERT' THEN
    IF NEW.embedding IS NULL THEN
      NEW.embedding_status := 'pending';
      NEW.embedding_error := NULL;
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    v_old_doc := COALESCE(OLD.search_document, '');
    -- Only mark embedding stale when descriptive metadata changed without supplying a fresh vector
    IF v_new_doc IS DISTINCT FROM v_old_doc AND NEW.embedding IS NOT DISTINCT FROM OLD.embedding THEN
      NEW.embedding_status := 'pending';
      NEW.embedding_error := NULL;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_companies_prepare_search ON public.companies;
CREATE TRIGGER trg_companies_prepare_search
  BEFORE INSERT OR UPDATE ON public.companies
  FOR EACH ROW
  EXECUTE FUNCTION public.companies_prepare_search_fields();

-- Backfill trigger calculation for any existing rows
UPDATE public.companies SET updated_at = updated_at;

-- 4. Indexes for Hybrid Search (HNSW pgvector, FTS GIN, Trigram, Structured Filters)
CREATE INDEX IF NOT EXISTS idx_companies_fts ON public.companies USING GIN (fts);
CREATE INDEX IF NOT EXISTS idx_companies_name_trgm ON public.companies USING GIN (name extensions.gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_companies_countries ON public.companies USING GIN (countries);
CREATE INDEX IF NOT EXISTS idx_companies_work_modes ON public.companies USING GIN (work_modes);
CREATE INDEX IF NOT EXISTS idx_companies_technologies ON public.companies USING GIN (technologies);
CREATE INDEX IF NOT EXISTS idx_companies_job_roles ON public.companies USING GIN (job_roles);
CREATE INDEX IF NOT EXISTS idx_companies_opportunity_types ON public.companies USING GIN (opportunity_types);
CREATE INDEX IF NOT EXISTS idx_companies_experience_levels ON public.companies USING GIN (experience_levels);
CREATE INDEX IF NOT EXISTS idx_companies_company_type ON public.companies (company_type);
CREATE INDEX IF NOT EXISTS idx_companies_embedding_hnsw
  ON public.companies USING hnsw (embedding extensions.vector_ip_ops);
CREATE INDEX IF NOT EXISTS idx_companies_embedding_pending
  ON public.companies (embedding_status)
  WHERE embedding_status <> 'completed';

-- 5. Usage & Latency Monitoring Table (no PII, service_role write/read only)
CREATE TABLE IF NOT EXISTS public.ai_search_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  query_hash TEXT NOT NULL,
  query_length INT NOT NULL DEFAULT 0,
  parsed_intent JSONB NOT NULL DEFAULT '{}'::jsonb,
  unverified_requests TEXT[] NOT NULL DEFAULT '{}',
  result_count INT NOT NULL DEFAULT 0,
  embedding_generated BOOLEAN NOT NULL DEFAULT FALSE,
  embedding_latency_ms INT,
  rpc_latency_ms INT,
  total_latency_ms INT,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'failed', 'rate_limited')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_search_logs_created_at ON public.ai_search_logs (created_at DESC);

ALTER TABLE public.ai_search_logs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'ai_search_logs' AND policyname = 'Service role manages ai_search_logs'
  ) THEN
    CREATE POLICY "Service role manages ai_search_logs"
      ON public.ai_search_logs
      FOR ALL
      TO service_role
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;

REVOKE ALL ON public.ai_search_logs FROM anon, authenticated;
GRANT ALL ON public.ai_search_logs TO service_role;

-- 6. Hybrid Search RPC using Reciprocal Rank Fusion (RRF)
--    Explicit filters are applied BEFORE ranking so semantic similarity never
--    overrides explicit verified constraints.
CREATE OR REPLACE FUNCTION public.hybrid_search_companies(
  query_text TEXT DEFAULT '',
  query_embedding extensions.vector(384) DEFAULT NULL,
  filter_country TEXT DEFAULT NULL,
  filter_industry TEXT DEFAULT NULL,
  filter_category TEXT DEFAULT NULL,
  filter_work_mode TEXT DEFAULT NULL,
  filter_opportunity_type TEXT DEFAULT NULL,
  filter_experience_level TEXT DEFAULT NULL,
  filter_technologies TEXT[] DEFAULT NULL,
  filter_company_type TEXT DEFAULT NULL,
  match_count INT DEFAULT 25,
  full_text_weight DOUBLE PRECISION DEFAULT 1.0,
  semantic_weight DOUBLE PRECISION DEFAULT 1.0,
  exact_weight DOUBLE PRECISION DEFAULT 1.6,
  rrf_k INT DEFAULT 50
)
RETURNS TABLE (
  id TEXT,
  name TEXT,
  slug TEXT,
  logo_url TEXT,
  description TEXT,
  famous_for TEXT,
  industry TEXT,
  company_type TEXT,
  categories TEXT[],
  technologies TEXT[],
  job_roles TEXT[],
  careers_url TEXT,
  locations TEXT[],
  countries TEXT[],
  work_modes TEXT[],
  opportunity_types TEXT[],
  experience_levels TEXT[],
  featured BOOLEAN,
  last_verified_at DATE,
  rrf_score DOUBLE PRECISION,
  fts_rank INT,
  semantic_rank INT,
  exact_rank INT,
  semantic_similarity DOUBLE PRECISION,
  fts_score DOUBLE PRECISION,
  trigram_similarity DOUBLE PRECISION,
  matched_exact BOOLEAN,
  matched_fts BOOLEAN,
  matched_semantic BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
  WITH params AS (
    SELECT
      NULLIF(trim(COALESCE(query_text, '')), '') AS q,
      GREATEST(1, LEAST(COALESCE(match_count, 25), 100)) AS lim,
      GREATEST(1, COALESCE(rrf_k, 50)) AS k
  ),
  filtered AS (
    SELECT c.*
    FROM public.companies c
    WHERE
      (NULLIF(trim(COALESCE(filter_country, '')), '') IS NULL
        OR EXISTS (
          SELECT 1 FROM unnest(c.countries) cn
          WHERE lower(cn) = lower(trim(filter_country))
        )
        OR EXISTS (
          SELECT 1 FROM unnest(c.locations) loc
          WHERE lower(loc) LIKE '%' || lower(trim(filter_country)) || '%'
        ))
      AND (NULLIF(trim(COALESCE(filter_industry, '')), '') IS NULL
        OR lower(c.industry) = lower(trim(filter_industry)))
      AND (NULLIF(trim(COALESCE(filter_company_type, '')), '') IS NULL
        OR (
          CASE
            WHEN lower(trim(filter_company_type)) = 'startup' THEN
              c.industry = 'Indian Product & Startup'
              OR lower(COALESCE(c.company_type, '')) LIKE '%startup%'
              OR lower(COALESCE(c.famous_for, '') || ' ' || COALESCE(c.description, '')) LIKE '%startup%'
            ELSE lower(COALESCE(c.company_type, c.industry)) LIKE '%' || lower(trim(filter_company_type)) || '%'
          END
        ))
      AND (NULLIF(trim(COALESCE(filter_category, '')), '') IS NULL
        OR EXISTS (
          SELECT 1 FROM unnest(c.categories) cat
          WHERE lower(cat) = lower(trim(filter_category))
             OR lower(cat) LIKE '%' || lower(trim(filter_category)) || '%'
        ))
      AND (NULLIF(trim(COALESCE(filter_work_mode, '')), '') IS NULL
        OR EXISTS (
          SELECT 1 FROM unnest(c.work_modes) wm
          WHERE lower(wm) = lower(trim(filter_work_mode))
        ))
      AND (NULLIF(trim(COALESCE(filter_opportunity_type, '')), '') IS NULL
        OR EXISTS (
          SELECT 1 FROM unnest(c.opportunity_types) ot
          WHERE lower(ot) = lower(trim(filter_opportunity_type))
             OR lower(ot) LIKE '%' || lower(trim(filter_opportunity_type)) || '%'
        ))
      AND (NULLIF(trim(COALESCE(filter_experience_level, '')), '') IS NULL
        OR EXISTS (
          SELECT 1 FROM unnest(c.experience_levels) el
          WHERE lower(el) = lower(trim(filter_experience_level))
             OR lower(el) LIKE '%' || lower(trim(filter_experience_level)) || '%'
        ))
      AND (filter_technologies IS NULL OR cardinality(filter_technologies) = 0
        OR EXISTS (
          SELECT 1 FROM unnest(c.technologies) t
          WHERE lower(t) = ANY (SELECT lower(x) FROM unnest(filter_technologies) x)
        ))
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
  exact_candidates AS (
    SELECT
      f.id,
      extensions.similarity(lower(f.name), lower(p.q)) AS trgm_sim,
      ROW_NUMBER() OVER (
        ORDER BY
          CASE
            WHEN lower(f.name) = lower(p.q) THEN 0
            WHEN lower(f.name) LIKE lower(p.q) || '%' THEN 1
            WHEN f.name ILIKE '%' || p.q || '%' THEN 2
            ELSE 3
          END ASC,
          extensions.similarity(lower(f.name), lower(p.q)) DESC,
          f.featured DESC,
          f.name ASC
      )::INT AS rk
    FROM filtered f, params p
    WHERE p.q IS NOT NULL
      AND (
        lower(f.name) = lower(p.q)
        OR lower(f.name) LIKE lower(p.q) || '%'
        OR f.name ILIKE '%' || p.q || '%'
        OR extensions.similarity(lower(f.name), lower(p.q)) >= 0.24
      )
    LIMIT (SELECT LEAST(p.lim * 3, 120) FROM params p)
  ),
  fts_candidates AS (
    SELECT
      f.id,
      ts_rank_cd(f.fts, t.query) AS fts_val,
      ROW_NUMBER() OVER (
        ORDER BY ts_rank_cd(f.fts, t.query) DESC, f.featured DESC, f.name ASC
      )::INT AS rk
    FROM filtered f, tsq t, params p
    WHERE t.query IS NOT NULL
      AND f.fts @@ t.query
    LIMIT (SELECT LEAST(p.lim * 4, 150) FROM params p)
  ),
  semantic_candidates AS (
    SELECT
      f.id,
      -(f.embedding <#> query_embedding)::DOUBLE PRECISION AS sem_sim,
      ROW_NUMBER() OVER (
        ORDER BY f.embedding <#> query_embedding ASC, f.featured DESC, f.name ASC
      )::INT AS rk
    FROM filtered f
    WHERE query_embedding IS NOT NULL
      AND f.embedding IS NOT NULL
      AND -(f.embedding <#> query_embedding) >= 0.62
    LIMIT (SELECT LEAST(p.lim * 4, 150) FROM params p)
  ),
  combined AS (
    SELECT
      f.*,
      ec.rk AS exact_rank,
      fc.rk AS fts_rank,
      sc.rk AS semantic_rank,
      COALESCE(sc.sem_sim, 0.0) AS semantic_similarity,
      COALESCE(fc.fts_val, 0.0) AS fts_score,
      COALESCE(ec.trgm_sim, CASE WHEN p.q IS NOT NULL THEN extensions.similarity(lower(f.name), lower(p.q)) ELSE 0.0 END) AS trigram_similarity,
      (ec.rk IS NOT NULL) AS matched_exact,
      (fc.rk IS NOT NULL) AS matched_fts,
      (sc.rk IS NOT NULL) AS matched_semantic,
      CASE
        WHEN p.q IS NULL AND query_embedding IS NULL THEN
          (CASE WHEN f.featured THEN 1.0 ELSE 0.5 END)
        ELSE
          COALESCE(exact_weight / (p.k + ec.rk), 0.0) +
          COALESCE(full_text_weight / (p.k + fc.rk), 0.0) +
          COALESCE(semantic_weight / (p.k + sc.rk), 0.0)
      END AS score
    FROM filtered f
    CROSS JOIN params p
    LEFT JOIN exact_candidates ec ON ec.id = f.id
    LEFT JOIN fts_candidates fc ON fc.id = f.id
    LEFT JOIN semantic_candidates sc ON sc.id = f.id
    WHERE
      (p.q IS NULL AND query_embedding IS NULL)
      OR ec.rk IS NOT NULL
      OR fc.rk IS NOT NULL
      OR sc.rk IS NOT NULL
  )
  SELECT
    c.id,
    c.name,
    c.slug,
    c.logo_url,
    c.description,
    c.famous_for,
    c.industry,
    c.company_type,
    c.categories,
    c.technologies,
    c.job_roles,
    c.careers_url,
    c.locations,
    c.countries,
    c.work_modes,
    c.opportunity_types,
    c.experience_levels,
    c.featured,
    c.last_verified_at,
    c.score AS rrf_score,
    c.fts_rank,
    c.semantic_rank,
    c.exact_rank,
    c.semantic_similarity,
    c.fts_score,
    c.trigram_similarity,
    c.matched_exact,
    c.matched_fts,
    c.matched_semantic
  FROM combined c
  ORDER BY c.score DESC, c.featured DESC, c.last_verified_at DESC, c.name ASC
  LIMIT (SELECT lim FROM params);
$$;

-- 7. Coverage stats helper RPC
CREATE OR REPLACE FUNCTION public.get_companies_ai_stats()
RETURNS TABLE (
  total_companies BIGINT,
  completed_embeddings BIGINT,
  pending_embeddings BIGINT,
  failed_embeddings BIGINT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    COUNT(*) AS total_companies,
    COUNT(*) FILTER (WHERE embedding_status = 'completed') AS completed_embeddings,
    COUNT(*) FILTER (WHERE embedding_status = 'pending') AS pending_embeddings,
    COUNT(*) FILTER (WHERE embedding_status = 'failed') AS failed_embeddings
  FROM public.companies;
$$;

REVOKE ALL ON FUNCTION public.hybrid_search_companies FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.hybrid_search_companies TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_companies_ai_stats FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_companies_ai_stats TO anon, authenticated, service_role;
