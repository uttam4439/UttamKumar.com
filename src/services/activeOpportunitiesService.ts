import { ALL_COMPANIES } from '../data/companiesRepository';
import type {
  ActiveOpportunity,
  CompensationPeriod,
} from '../types/activeOpportunity';
import {
  getIstDateString,
  isActiveOpportunityLive,
  normalizeCalendarDate,
  normalizeCompensationStatus,
  normalizeOpportunityType,
} from '../utils/activeOpportunityEngine';
import { getCompanySlug } from '../utils/companySlug';
import { isValidHttpUrl } from '../utils/jobValidation';
import { postgrestFetch } from './supabaseClient';

export interface FetchActiveOpportunitiesResult {
  opportunities: ActiveOpportunity[];
  source: 'supabase' | 'error';
  error: string | null;
}

const COMPANY_BY_ID = new Map(ALL_COMPANIES.map((c) => [c.id, c]));
const COMPANY_BY_NAME = new Map(ALL_COMPANIES.map((c) => [c.name.trim().toLowerCase(), c]));

const SELECT_ACTIVE_OPPORTUNITY_COLS =
  'id,slug,company_id,title,company_name,opportunity_type,location,salary_min,salary_max,compensation_currency,compensation_period,compensation_status,application_start,application_end,source_name,source_url,application_url,description,eligibility,status,approved_at,created_at,updated_at';

function findLinkedCompany(companyId?: string | null, companyName?: string | null) {
  if (companyId && COMPANY_BY_ID.has(companyId)) {
    return COMPANY_BY_ID.get(companyId);
  }
  if (companyName) {
    return COMPANY_BY_NAME.get(companyName.trim().toLowerCase());
  }
  return undefined;
}

function asNullableNumber(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const num = Number(raw);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

function normalizePeriod(raw: unknown): CompensationPeriod | null {
  const clean = String(raw || '').trim().toLowerCase();
  if (
    clean === 'monthly' ||
    clean === 'yearly' ||
    clean === 'hourly' ||
    clean === 'one_time'
  ) {
    return clean;
  }
  return null;
}

function normalizeLifecycleStatus(raw: unknown): ActiveOpportunity['status'] {
  const clean = String(raw || '').trim();
  if (clean === 'Pending' || clean === 'Active' || clean === 'Expired' || clean === 'Rejected') {
    return clean;
  }
  return 'Pending';
}

export function mapActiveOpportunityDbRow(
  row: Record<string, unknown>,
  referenceDate: Date = new Date(),
): ActiveOpportunity | null {
  const id = String(row.id || '').trim();
  const slug = String(row.slug || '').trim();
  const title = String(row.title || '').trim();
  const companyName = String(row.company_name || '').trim();
  const location = String(row.location || '').trim();
  const sourceName = String(row.source_name || '').trim();
  const sourceUrl = String(row.source_url || '').trim();
  const applicationUrl = String(row.application_url || '').trim();
  const description = String(row.description || '').trim();
  const eligibility = String(row.eligibility || '').trim();
  const applicationEnd = normalizeCalendarDate(
    typeof row.application_end === 'string' ? row.application_end : null,
  );

  if (
    !id ||
    !slug ||
    !title ||
    !companyName ||
    !location ||
    !sourceName ||
    !applicationEnd ||
    !isValidHttpUrl(sourceUrl) ||
    !isValidHttpUrl(applicationUrl)
  ) {
    return null;
  }

  const companyId = typeof row.company_id === 'string' ? row.company_id.trim() || null : null;
  const linkedCompany = findLinkedCompany(companyId, companyName);

  const compensationStatus = normalizeCompensationStatus(
    typeof row.compensation_status === 'string' ? row.compensation_status : null,
  );
  const salaryMin =
    compensationStatus === 'Disclosed' ? asNullableNumber(row.salary_min) : null;
  const salaryMax =
    compensationStatus === 'Disclosed' ? asNullableNumber(row.salary_max) : null;
  const compensationPeriod =
    compensationStatus === 'Disclosed' ? normalizePeriod(row.compensation_period) : null;

  const candidate: ActiveOpportunity = {
    id,
    slug,
    companyId: companyId || linkedCompany?.id || null,
    companySlug: linkedCompany ? getCompanySlug(linkedCompany) : undefined,
    companyLogo: linkedCompany?.logoUrl,
    title,
    companyName,
    opportunityType: normalizeOpportunityType(
      typeof row.opportunity_type === 'string' ? row.opportunity_type : null,
    ),
    location,
    salaryMin,
    salaryMax,
    compensationCurrency:
      String(row.compensation_currency || 'INR').trim().toUpperCase() || 'INR',
    compensationPeriod,
    compensationStatus:
      compensationStatus === 'Disclosed' && salaryMin === null && salaryMax === null
        ? 'Not disclosed'
        : compensationStatus,
    applicationStart: normalizeCalendarDate(
      typeof row.application_start === 'string' ? row.application_start : null,
    ),
    applicationEnd,
    sourceName,
    sourceUrl,
    applicationUrl,
    detailsUrl:
      typeof row.details_url === 'string' && isValidHttpUrl(row.details_url.trim())
        ? row.details_url.trim()
        : null,
    eligibilityUrl:
      typeof row.eligibility_url === 'string' && isValidHttpUrl(row.eligibility_url.trim())
        ? row.eligibility_url.trim()
        : null,
    organizationUrl:
      typeof row.organization_url === 'string' && isValidHttpUrl(row.organization_url.trim())
        ? row.organization_url.trim()
        : linkedCompany?.careersUrl && isValidHttpUrl(linkedCompany.careersUrl)
          ? linkedCompany.careersUrl
          : null,
    documentUrls: Array.isArray(row.document_urls)
      ? row.document_urls
          .map((item) => String(item || '').trim())
          .filter((item) => isValidHttpUrl(item))
      : null,
    description,
    eligibility,
    status: normalizeLifecycleStatus(row.status),
    approvedAt: typeof row.approved_at === 'string' ? row.approved_at : null,
    createdAt: typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : new Date().toISOString(),
  };

  // Strictly block Pending, Rejected, or past-deadline opportunities in Asia/Kolkata IST
  if (!isActiveOpportunityLive(candidate, referenceDate)) {
    return null;
  }

  return candidate;
}

/**
 * Fetches curated, approved, non-expired Active Opportunities directly from `public.active_opportunities`.
 * Enforces Asia/Kolkata closing date filtering at both Postgres RLS and query parameter level.
 */
export async function fetchActiveOpportunities(
  referenceDate: Date = new Date(),
): Promise<FetchActiveOpportunitiesResult> {
  const todayIst = getIstDateString(referenceDate);
  const { data, error } = await postgrestFetch<Record<string, unknown>[]>(
    `/active_opportunities?select=${SELECT_ACTIVE_OPPORTUNITY_COLS}&status=eq.Active&application_end=gte.${todayIst}&order=application_end.asc,approved_at.desc.nullslast&limit=100`,
  );

  if (error) {
    return {
      opportunities: [],
      source: 'error',
      error: error.message || 'Unable to load active opportunities right now.',
    };
  }

  const mapped = (Array.isArray(data) ? data : [])
    .map((row) => mapActiveOpportunityDbRow(row, referenceDate))
    .filter((item): item is ActiveOpportunity => Boolean(item));

  return {
    opportunities: mapped,
    source: 'supabase',
    error: null,
  };
}

/**
 * Fetches a single currently active (non-expired in Asia/Kolkata) opportunity by slug or UUID.
 */
export async function fetchActiveOpportunityBySlug(
  slugOrId: string,
  referenceDate: Date = new Date(),
): Promise<{ opportunity: ActiveOpportunity | null; error: string | null }> {
  const clean = (slugOrId || '').trim();
  if (!clean) {
    return { opportunity: null, error: 'Missing opportunity identifier.' };
  }

  const todayIst = getIstDateString(referenceDate);
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clean);
  const filterCol = isUuid ? 'id' : 'slug';

  const { data, error } = await postgrestFetch<Record<string, unknown>[]>(
    `/active_opportunities?select=${SELECT_ACTIVE_OPPORTUNITY_COLS}&${filterCol}=eq.${encodeURIComponent(clean)}&status=eq.Active&application_end=gte.${todayIst}&limit=1`,
  );

  if (error) {
    return { opportunity: null, error: error.message };
  }

  const row = Array.isArray(data) && data.length > 0 ? data[0] : null;
  if (!row) {
    return { opportunity: null, error: null };
  }

  return {
    opportunity: mapActiveOpportunityDbRow(row, referenceDate),
    error: null,
  };
}
