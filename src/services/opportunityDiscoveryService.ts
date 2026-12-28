import { ALL_COMPANIES } from '../data/companiesRepository';
import {
  buildUnifiedCompanySearchResults,
  NO_VERIFIED_OPENING_LABEL,
  type MatchingWeights,
  type UnifiedCompanyDiscoveryItem,
  type UnifiedCompanySearchResult,
  type VerifiedOpportunityRecord,
} from '../utils/jobMatchingEngine';

type ScoredOpportunityMatch = UnifiedCompanyDiscoveryItem['matchingOpportunities'][number];
import { isValidHttpUrl } from '../utils/jobValidation';
import { interpretQueryWithPluggableAi } from '../utils/searchIntentParser';
import {
  getCachedQuery,
  getSupabaseStatus,
  invokeEdgeFunction,
  postgrestFetch,
  setCachedQuery,
} from './supabaseClient';

export type { UnifiedCompanyDiscoveryItem, UnifiedCompanySearchResult, VerifiedOpportunityRecord };

export interface UnifiedSearchParams {
  query: string;
  filters?: {
    country?: string;
    state?: string;
    city?: string;
    industry?: string;
    category?: string;
    workMode?: string;
    opportunityType?: string;
    experienceLevel?: string;
    stipendRequired?: boolean;
  };
  weights?: Partial<MatchingWeights>;
  limit?: number;
}

export const UNIFIED_SEARCH_SUGGESTIONS: ReadonlyArray<{ label: string; query: string }> = [
  { label: 'iOS internships (India)', query: 'iOS internships for freshers in India' },
  { label: 'Remote Java developer jobs', query: 'Remote Java developer jobs' },
  { label: 'React companies in India', query: 'React companies hiring in India' },
  { label: 'AI/ML companies in India', query: 'AI/ML companies in India' },
  { label: 'UI/UX internships (Bangalore)', query: 'UI/UX internships in Bangalore' },
  { label: 'Data analyst for graduates', query: 'Data analyst jobs for graduates' },
];

const DISCOVERY_HISTORY_KEY = 'of_discovery_search_history_v1';
const CANONICAL_COMPANY_BY_ID = new Map(ALL_COMPANIES.map((c) => [c.id, c]));
const inFlightUnifiedRequests = new Map<
  string,
  Promise<{ data: UnifiedCompanySearchResult | null; error: string | null; statusCode: number }>
>();

function sanitizeFilters(filters: UnifiedSearchParams['filters']): Record<string, string | boolean> {
  if (!filters) return {};
  const clean: Record<string, string | boolean> = {};
  for (const [k, v] of Object.entries(filters)) {
    if (typeof v === 'boolean' && v) {
      clean[k] = true;
    } else if (typeof v === 'string' && v.trim() && v.trim() !== 'All') {
      clean[k] = v.trim();
    }
  }
  return clean;
}

function isOpportunityActiveAndVerified(opp: VerifiedOpportunityRecord): boolean {
  if (opp.verificationStatus !== 'VERIFIED') return false;
  if (opp.isActive === false) return false;
  if (!isValidHttpUrl(opp.officialApplicationUrl)) return false;
  if (opp.applicationDeadline) {
    const deadlineMs = Date.parse(opp.applicationDeadline);
    if (Number.isFinite(deadlineMs) && deadlineMs <= Date.now()) {
      return false;
    }
  }
  return true;
}

function mapDbRowToVerifiedOpportunity(row: Record<string, unknown>): VerifiedOpportunityRecord | null {
  const officialUrl = String(row.official_application_url || row.officialApplicationUrl || '').trim();
  const verificationStatus = String(
    row.verification_status || row.verificationStatus || '',
  ) as VerifiedOpportunityRecord['verificationStatus'];
  const rawOrigin = row.source_origin ?? row.sourceOrigin;
  const sourceOrigin: VerifiedOpportunityRecord['sourceOrigin'] =
    rawOrigin === 'official_scraper' || rawOrigin === 'community_curated_live'
      ? rawOrigin
      : undefined;

  const mapped: VerifiedOpportunityRecord = {
    id: String(row.id ?? ''),
    companyId: String(row.company_id ?? row.companyId ?? ''),
    companyName: String(row.company_name ?? row.companyName ?? ''),
    companySlug: row.company_slug ? String(row.company_slug) : row.companySlug ? String(row.companySlug) : undefined,
    companyLogoUrl: row.company_logo_url ? String(row.company_logo_url) : row.companyLogoUrl ? String(row.companyLogoUrl) : undefined,
    companyIndustry: row.company_industry ? String(row.company_industry) : row.companyIndustry ? String(row.companyIndustry) : undefined,
    companyCareersUrl: row.company_careers_url ? String(row.company_careers_url) : row.companyCareersUrl ? String(row.companyCareersUrl) : undefined,
    careerSourceId: row.career_source_id ? String(row.career_source_id) : row.careerSourceId ? String(row.careerSourceId) : null,
    atsJobId: row.ats_job_id ? String(row.ats_job_id) : row.atsJobId ? String(row.atsJobId) : null,
    title: String(row.title ?? ''),
    description: row.description ? String(row.description) : undefined,
    jobCategory: (row.job_category ?? row.jobCategory ?? null) as string | null,
    domain: (row.domain ?? null) as string | null,
    specialization: (row.specialization ?? null) as string | null,
    requiredSkills: Array.isArray(row.required_skills)
      ? (row.required_skills as string[])
      : Array.isArray(row.requiredSkills)
        ? (row.requiredSkills as string[])
        : [],
    preferredSkills: Array.isArray(row.preferred_skills)
      ? (row.preferred_skills as string[])
      : Array.isArray(row.preferredSkills)
        ? (row.preferredSkills as string[])
        : [],
    experienceLevel: (row.experience_level ?? row.experienceLevel ?? null) as string | null,
    minExperienceYears:
      row.min_experience_years != null
        ? Number(row.min_experience_years)
        : row.minExperienceYears != null
          ? Number(row.minExperienceYears)
          : null,
    maxExperienceYears:
      row.max_experience_years != null
        ? Number(row.max_experience_years)
        : row.maxExperienceYears != null
          ? Number(row.maxExperienceYears)
          : null,
    experienceRaw: (row.experience_raw ?? row.experienceRaw ?? null) as string | null,
    opportunityType: (row.opportunity_type ?? row.opportunityType ?? null) as string | null,
    employmentType: (row.employment_type ?? row.employmentType ?? null) as string | null,
    locationRaw: (row.location_raw ?? row.locationRaw ?? null) as string | null,
    country: (row.country ?? null) as string | null,
    state: (row.state ?? null) as string | null,
    city: (row.city ?? null) as string | null,
    workMode: (row.work_mode ?? row.workMode ?? null) as string | null,
    salaryMin: row.salary_min != null ? Number(row.salary_min) : row.salaryMin != null ? Number(row.salaryMin) : null,
    salaryMax: row.salary_max != null ? Number(row.salary_max) : row.salaryMax != null ? Number(row.salaryMax) : null,
    stipendAmount:
      row.stipend_amount != null
        ? Number(row.stipend_amount)
        : row.stipendAmount != null
          ? Number(row.stipendAmount)
          : null,
    currency: (row.currency ?? null) as string | null,
    compensationRaw: (row.compensation_raw ?? row.compensationRaw ?? null) as string | null,
    applicationDeadline: (row.application_deadline ?? row.applicationDeadline ?? null) as string | null,
    postingDate: (row.posting_date ?? row.postingDate ?? null) as string | null,
    originalSourceUrl: String(row.original_source_url ?? row.originalSourceUrl ?? officialUrl),
    officialApplicationUrl: officialUrl,
    sourceType: String(row.source_type ?? row.sourceType ?? 'official_career_page'),
    sourceOrigin,
    verificationStatus,
    isActive: row.is_active !== false && row.isActive !== false,
    lastDiscoveredAt: (row.last_discovered_at ?? row.lastDiscoveredAt ?? null) as string | null,
    lastVerifiedAt: (row.last_verified_at ?? row.lastVerifiedAt ?? null) as string | null,
  };

  if (!mapped.id || !mapped.companyId || !mapped.title || !isOpportunityActiveAndVerified(mapped)) {
    return null;
  }
  return mapped;
}

function sanitizeEdgeUnifiedResponse(payload: UnifiedCompanySearchResult): UnifiedCompanySearchResult {
  const seenCompanyIds = new Set<string>();
  const cleanResults: UnifiedCompanyDiscoveryItem[] = [];

  for (const item of payload.results ?? []) {
    if (!item?.company?.id || seenCompanyIds.has(item.company.id)) {
      continue;
    }
    seenCompanyIds.add(item.company.id);

    const seenOppKeys = new Set<string>();
    const validOpps: ScoredOpportunityMatch[] = [];
    for (const scored of item.matchingOpportunities ?? []) {
      if (!scored?.opportunity || !isOpportunityActiveAndVerified(scored.opportunity)) {
        continue;
      }
      const dedupKey = `${scored.opportunity.officialApplicationUrl}::${scored.opportunity.title.trim().toLowerCase()}`;
      if (seenOppKeys.has(dedupKey)) continue;
      seenOppKeys.add(dedupKey);
      validOpps.push(scored);
    }

    const canonical = CANONICAL_COMPANY_BY_ID.get(item.company.id);
    const mergedCompany = canonical
      ? {
          ...item.company,
          slug: canonical.slug,
          logoUrl: canonical.logoUrl || item.company.logoUrl,
          famousFor: item.company.famousFor || canonical.famousFor,
          careersUrl: canonical.careersUrl || item.company.careersUrl,
        }
      : {
          ...item.company,
          slug: item.company.slug
            ? item.company.slug.replace(/-(comp-\d+)$/i, '')
            : undefined,
        };

    cleanResults.push({
      ...item,
      company: mergedCompany,
      matchingOpportunities: validOpps,
      hasMatchingOpportunities: validOpps.length > 0,
      vacancyStatusLabel:
        validOpps.length > 0
          ? `${validOpps.length} verified active ${validOpps.length === 1 ? 'opening' : 'openings'}`
          : NO_VERIFIED_OPENING_LABEL,
    });
  }

  const totalMatchingOpportunities = cleanResults.reduce(
    (sum, item) => sum + item.matchingOpportunities.length,
    0,
  );

  return {
    ...payload,
    results: cleanResults,
    totalCompanies: cleanResults.length,
    totalMatchingOpportunities,
    hasZeroResults: cleanResults.length === 0,
  };
}

export function loadDiscoveryHistory(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(DISCOVERY_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 6)
      : [];
  } catch {
    return [];
  }
}

export function saveDiscoveryHistory(query: string): string[] {
  const clean = query.trim();
  if (!clean || typeof window === 'undefined') return loadDiscoveryHistory();
  const next = [clean, ...loadDiscoveryHistory().filter((q) => q.toLowerCase() !== clean.toLowerCase())].slice(0, 6);
  try {
    window.localStorage.setItem(DISCOVERY_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function clearDiscoveryHistory(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    window.localStorage.removeItem(DISCOVERY_HISTORY_KEY);
  } catch {
    // ignore storage errors
  }
  return [];
}

function toUnifiedSearchResult(
  base: Omit<UnifiedCompanySearchResult, 'query' | 'meta'>,
  query: string,
  searchMode: UnifiedCompanySearchResult['meta']['searchMode'],
  startedAt: number,
): UnifiedCompanySearchResult {
  return {
    ...base,
    query,
    meta: {
      searchMode,
      embeddingGenerated: false,
      totalLatencyMs: Math.round(performance.now() - startedAt),
    },
  };
}

/**
 * Executes ONE unified search across both verified companies and active verified opportunities.
 * Always returns unique company groups (no duplicate companies) with nested matching openings
 * or honest official career page availability status.
 */
export async function executeUnifiedDirectorySearch(
  params: UnifiedSearchParams,
): Promise<{ data: UnifiedCompanySearchResult | null; error: string | null; statusCode: number }> {
  const startedAt = performance.now();
  const cleanQuery = (params.query ?? '').trim();
  const cleanFilters = sanitizeFilters(params.filters);
  const limit = Math.max(1, Math.min(params.limit ?? 24, 48));

  if (!cleanQuery && Object.keys(cleanFilters).length === 0) {
    return {
      data: null,
      error: 'Please enter a role, skill, company, or location to search.',
      statusCode: 400,
    };
  }
  if (cleanQuery.length > 300) {
    return {
      data: null,
      error: 'Search query must be 300 characters or fewer.',
      statusCode: 400,
    };
  }

  const intent = await interpretQueryWithPluggableAi(cleanQuery, {
    country: cleanFilters.country as string | undefined,
    state: cleanFilters.state as string | undefined,
    city: cleanFilters.city as string | undefined,
    industry: cleanFilters.industry as string | undefined,
    category: cleanFilters.category as string | undefined,
    workMode: cleanFilters.workMode as string | undefined,
    opportunityType: cleanFilters.opportunityType as string | undefined,
    experienceLevel: cleanFilters.experienceLevel as string | undefined,
    stipendRequired: Boolean(cleanFilters.stipendRequired),
  });

  if (intent.conflicts.length > 0) {
    const conflictResult = toUnifiedSearchResult(
      buildUnifiedCompanySearchResults(ALL_COMPANIES, [], intent, params.weights, limit),
      cleanQuery,
      'unified_hybrid',
      startedAt,
    );
    return { data: conflictResult, error: null, statusCode: 200 };
  }

  const cacheKey = `unified-dir-v3:${cleanQuery.toLowerCase()}:${JSON.stringify(cleanFilters)}:${limit}`;
  const cached = getCachedQuery<UnifiedCompanySearchResult>(cacheKey);
  if (cached) {
    return { data: { ...cached, fromCache: true }, error: null, statusCode: 200 };
  }

  const existingFlight = inFlightUnifiedRequests.get(cacheKey);
  if (existingFlight) {
    return existingFlight;
  }

  const runner = (async (): Promise<{
    data: UnifiedCompanySearchResult | null;
    error: string | null;
    statusCode: number;
  }> => {
    const supabaseStatus = getSupabaseStatus();
    if (!supabaseStatus.isConfigured) {
      const offline = toUnifiedSearchResult(
        buildUnifiedCompanySearchResults(ALL_COMPANIES, [], intent, params.weights, limit),
        cleanQuery,
        'offline_directory',
        startedAt,
      );
      setCachedQuery(cacheKey, offline);
      return { data: offline, error: null, statusCode: 200 };
    }

    const { data, statusCode, error } = await invokeEdgeFunction<
      UnifiedCompanySearchResult & { error?: string }
    >('ai-opportunity-search', {
      query: cleanQuery,
      filters: cleanFilters,
      weights: params.weights,
      limit,
    });

    if (!error && data && Array.isArray(data.results)) {
      const sanitized = sanitizeEdgeUnifiedResponse(data);
      setCachedQuery(cacheKey, sanitized);
      return { data: sanitized, error: null, statusCode };
    }

    // Fallback 1: PostgREST verified active opportunities grouped through the shared matching engine
    try {
      const selectCols =
        'id,company_id,company_name,career_source_id,ats_job_id,title,description,job_category,domain,specialization,required_skills,preferred_skills,experience_level,min_experience_years,max_experience_years,experience_raw,opportunity_type,employment_type,location_raw,country,state,city,work_mode,salary_min,salary_max,stipend_amount,currency,compensation_raw,application_deadline,posting_date,original_source_url,official_application_url,source_type,verification_status,is_active,last_discovered_at,last_verified_at';
      const { data: rows, error: pgError } = await postgrestFetch<Record<string, unknown>[]>(
        `/opportunities?select=${selectCols}&verification_status=eq.VERIFIED&is_active=eq.true&order=last_verified_at.desc&limit=150`,
      );

      if (!pgError && Array.isArray(rows)) {
        const verifiedOpps = rows
          .map(mapDbRowToVerifiedOpportunity)
          .filter((item): item is VerifiedOpportunityRecord => Boolean(item));
        const fallbackUnified = toUnifiedSearchResult(
          buildUnifiedCompanySearchResults(
            ALL_COMPANIES,
            verifiedOpps,
            intent,
            params.weights,
            limit,
          ),
          cleanQuery,
          'unified_fts',
          startedAt,
        );
        setCachedQuery(cacheKey, fallbackUnified);
        return { data: fallbackUnified, error: null, statusCode: 200 };
      }
    } catch {
      // Fall through safely to local directory matching (0 fabricated vacancies)
    }

    const offline = toUnifiedSearchResult(
      buildUnifiedCompanySearchResults(ALL_COMPANIES, [], intent, params.weights, limit),
      cleanQuery,
      'offline_directory',
      startedAt,
    );
    setCachedQuery(cacheKey, offline);
    return {
      data: offline,
      error: null,
      statusCode: 200,
    };
  })();

  inFlightUnifiedRequests.set(cacheKey, runner);
  try {
    return await runner;
  } finally {
    inFlightUnifiedRequests.delete(cacheKey);
  }
}

/**
 * Loads active, verified job openings for a specific company profile page (`/companies/:slug`).
 */
export async function fetchCompanyVerifiedOpportunities(companyId: string): Promise<{
  opportunities: VerifiedOpportunityRecord[];
  error: string | null;
}> {
  const cleanId = (companyId || '').trim();
  if (!cleanId) {
    return { opportunities: [], error: null };
  }

  const cacheKey = `company-opps-v1:${cleanId}`;
  const cached = getCachedQuery<VerifiedOpportunityRecord[]>(cacheKey);
  if (cached) {
    return { opportunities: cached, error: null };
  }

  const status = getSupabaseStatus();
  if (!status.isConfigured) {
    return { opportunities: [], error: null };
  }

  const { data, error } = await invokeEdgeFunction<{
    opportunities?: Array<Record<string, unknown>>;
    error?: string;
  }>('ai-opportunity-search', {
    action: 'company_opportunities',
    companyId: cleanId,
  });

  if (!error && data && Array.isArray(data.opportunities)) {
    const valid = data.opportunities
      .map(mapDbRowToVerifiedOpportunity)
      .filter((item): item is VerifiedOpportunityRecord => Boolean(item));
    setCachedQuery(cacheKey, valid);
    return { opportunities: valid, error: null };
  }

  const selectCols =
    'id,company_id,company_name,career_source_id,ats_job_id,title,description,job_category,domain,specialization,required_skills,preferred_skills,experience_level,min_experience_years,max_experience_years,experience_raw,opportunity_type,employment_type,location_raw,country,state,city,work_mode,salary_min,salary_max,stipend_amount,currency,compensation_raw,application_deadline,posting_date,original_source_url,official_application_url,source_type,verification_status,is_active,last_discovered_at,last_verified_at';
  const { data: pgRows, error: pgError } = await postgrestFetch<Record<string, unknown>[]>(
    `/opportunities?select=${selectCols}&company_id=eq.${encodeURIComponent(cleanId)}&verification_status=eq.VERIFIED&is_active=eq.true&order=last_verified_at.desc&limit=30`,
  );

  if (pgError || !Array.isArray(pgRows)) {
    return { opportunities: [], error: pgError?.message || 'Unable to load verified openings right now.' };
  }

  const valid = pgRows
    .map(mapDbRowToVerifiedOpportunity)
    .filter((item): item is VerifiedOpportunityRecord => Boolean(item));
  setCachedQuery(cacheKey, valid);
  return { opportunities: valid, error: null };
}

export interface VerifiedOpportunityLiveStatus {
  found: boolean;
  isActive: boolean;
  verificationStatus: 'VERIFIED' | 'NEEDS_RECHECK' | 'UNVERIFIED' | null;
  applicationDeadline: string | null;
  lastVerifiedAt: string | null;
  error: string | null;
}

/**
 * Checks real-time active & verification status for an individual opportunity from Supabase
 * so expired or closed listings drop JobPosting structured data immediately.
 */
export async function fetchVerifiedOpportunityLiveStatus(
  opportunityId: string,
): Promise<VerifiedOpportunityLiveStatus> {
  const cleanId = String(opportunityId || '').trim();
  if (!cleanId) {
    return {
      found: false,
      isActive: false,
      verificationStatus: null,
      applicationDeadline: null,
      lastVerifiedAt: null,
      error: 'Missing opportunity ID.',
    };
  }

  const { data, error } = await postgrestFetch<Array<Record<string, unknown>>>(
    `/opportunities?select=id,verification_status,is_active,application_deadline,last_verified_at&id=eq.${encodeURIComponent(cleanId)}&limit=1`,
  );

  if (error) {
    return {
      found: false,
      isActive: true,
      verificationStatus: null,
      applicationDeadline: null,
      lastVerifiedAt: null,
      error: error.message,
    };
  }

  const row = Array.isArray(data) && data.length > 0 ? data[0] : null;
  if (!row) {
    return {
      found: false,
      isActive: false,
      verificationStatus: 'NEEDS_RECHECK',
      applicationDeadline: null,
      lastVerifiedAt: null,
      error: null,
    };
  }

  const rawStatus = String(row.verification_status || '').toUpperCase();
  const verificationStatus: 'VERIFIED' | 'NEEDS_RECHECK' | 'UNVERIFIED' =
    rawStatus === 'VERIFIED'
      ? 'VERIFIED'
      : rawStatus === 'NEEDS_RECHECK'
        ? 'NEEDS_RECHECK'
        : 'UNVERIFIED';

  return {
    found: true,
    isActive: row.is_active === true,
    verificationStatus,
    applicationDeadline: typeof row.application_deadline === 'string' ? row.application_deadline : null,
    lastVerifiedAt: typeof row.last_verified_at === 'string' ? row.last_verified_at : null,
    error: null,
  };
}
