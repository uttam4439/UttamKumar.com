import { ALL_COMPANIES } from '../data/companiesRepository';
import { ALL_VERIFIED_OPPORTUNITIES } from '../data/verifiedOpportunitiesRepository';
import type {
  CheckStageStatus,
  CompensationPeriod,
  CompensationType,
  DbOpportunityLifecycleStatus,
  LiveOpportunity,
} from '../types/liveOpportunity';
import { getCompanySlug } from '../utils/companySlug';
import { isValidHttpUrl } from '../utils/jobValidation';
import type { VerifiedOpportunityEntry } from '../utils/jobPostingSeo';
import {
  computeDynamicOpportunityStatus,
  normalizeOpportunityType,
  normalizeSourcePlatform,
  normalizeWorkMode,
} from '../utils/liveOpportunityEngine';
import { postgrestFetch } from './supabaseClient';

export interface FetchLiveOpportunitiesResult {
  opportunities: LiveOpportunity[];
  source: 'supabase' | 'fallback';
  liveTableCount: number;
  error: string | null;
}

const COMPANY_BY_ID = new Map(ALL_COMPANIES.map((c) => [c.id, c]));
const COMPANY_BY_NAME = new Map(ALL_COMPANIES.map((c) => [c.name.toLowerCase(), c]));

function findMatchingCompany(companyId?: string | null, companyName?: string | null) {
  if (companyId && COMPANY_BY_ID.has(companyId)) {
    return COMPANY_BY_ID.get(companyId);
  }
  if (companyName) {
    return COMPANY_BY_NAME.get(companyName.trim().toLowerCase());
  }
  return undefined;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item ?? '').trim()).filter(Boolean);
}

function asNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function formatCleanLocation(
  city?: string | null,
  state?: string | null,
  country?: string | null,
  rawLocation?: string | null,
): string {
  const parts = [city, state, country]
    .map((p) => (p || '').trim())
    .filter(Boolean)
    .filter((val, idx, arr) => arr.findIndex((x) => x.toLowerCase() === val.toLowerCase()) === idx);
  if (parts.length > 0) return parts.join(', ');
  if (rawLocation?.trim()) return rawLocation.trim();
  return 'Location not disclosed';
}

function mapStageStatus(raw: unknown, fallback: CheckStageStatus): CheckStageStatus {
  const clean = String(raw || '').trim().toLowerCase();
  if (
    clean === 'verified' ||
    clean === 'checked' ||
    clean === 'pending' ||
    clean === 'flagged' ||
    clean === 'unverified'
  ) {
    return clean;
  }
  return fallback;
}

function mapCompType(raw: unknown): CompensationType {
  const clean = String(raw || '').trim().toLowerCase();
  if (
    clean === 'confirmed_in_hand' ||
    clean === 'estimated_in_hand' ||
    clean === 'stipend_confirmed' ||
    clean === 'stipend_estimated' ||
    clean === 'unpaid'
  ) {
    return clean;
  }
  return 'unknown';
}

function mapCompPeriod(raw: unknown): CompensationPeriod | null {
  const clean = String(raw || '').trim().toLowerCase();
  if (
    clean === 'monthly' ||
    clean === 'yearly' ||
    clean === 'hourly' ||
    clean === 'one_time' ||
    clean === 'unknown'
  ) {
    return clean;
  }
  return null;
}

function mapLiveOpportunityDbRow(row: Record<string, unknown>, now: Date = new Date()): LiveOpportunity | null {
  const id = String(row.id || '').trim();
  const companyName = String(row.company_name || '').trim();
  const title = String(row.title || '').trim();
  const slug = String(row.slug || '').trim();
  const originalSourceUrl = String(row.original_source_url || '').trim();
  const applicationUrl = String(row.official_application_url || '').trim();

  if (!id || !companyName || !title || !slug) return null;
  if (!isValidHttpUrl(originalSourceUrl) || !isValidHttpUrl(applicationUrl)) return null;

  const companyId = typeof row.company_id === 'string' ? row.company_id : null;
  const matchedCompany = findMatchingCompany(companyId, companyName);

  const dbStatus = String(row.opportunity_status || 'open').toLowerCase() as DbOpportunityLifecycleStatus;
  const isDeadlineUnknown = row.is_deadline_unknown === true;
  const applicationStartDate =
    typeof row.application_start_at === 'string' ? row.application_start_at : null;
  const applicationEndDate =
    typeof row.application_end_at === 'string' ? row.application_end_at : null;

  const sourceVerificationStatus = mapStageStatus(
    row.source_verification_status,
    row.verification_status === 'verified' ? 'checked' : 'unverified',
  );
  const companyVerificationStatus = mapStageStatus(
    row.company_verification_status,
    matchedCompany ? 'checked' : 'unverified',
  );
  const destinationVerificationStatus = mapStageStatus(
    row.destination_verification_status,
    row.verification_status === 'verified' ? 'checked' : 'unverified',
  );

  const deadlineReviewStatus =
    typeof row.deadline_review_status === 'string' ? row.deadline_review_status : undefined;

  const opportunityStatus = computeDynamicOpportunityStatus(
    {
      applicationStartDate,
      applicationEndDate,
      isDeadlineUnknown,
      deadlineReviewStatus,
      dbOpportunityStatus: dbStatus,
      sourceVerificationStatus,
    },
    now,
  );

  const city = typeof row.city === 'string' ? row.city : null;
  const state = typeof row.state === 'string' ? row.state : null;
  const country = typeof row.country === 'string' ? row.country : null;

  const rawCompMin = asNullableNumber(row.compensation_min);
  const rawCompMax = asNullableNumber(row.compensation_max);
  const compCurrency = typeof row.compensation_currency === 'string' ? row.compensation_currency : null;
  const compPeriod = mapCompPeriod(row.compensation_period);
  const compType = mapCompType(row.compensation_type);

  const eligibilityText = typeof row.eligibility === 'string' ? row.eligibility.trim() : '';

  return {
    opportunityId: id,
    slug,
    companyId: companyId || matchedCompany?.id || null,
    companySlug: matchedCompany ? getCompanySlug(matchedCompany) : undefined,
    companyName,
    companyLogo: matchedCompany?.logoUrl,
    opportunityTitle: title,
    opportunityType: normalizeOpportunityType(
      typeof row.opportunity_type === 'string' ? row.opportunity_type : null,
      typeof row.employment_type === 'string' ? row.employment_type : null,
      title,
    ),
    applicationStartDate,
    applicationEndDate,
    isDeadlineUnknown,
    deadlineTimezone: typeof row.deadline_timezone === 'string' ? row.deadline_timezone : 'Asia/Kolkata',
    deadlineReviewStatus,
    location: formatCleanLocation(
      city,
      state,
      country,
      typeof row.location === 'string' ? row.location : null,
    ),
    city,
    state,
    country,
    workMode: normalizeWorkMode(typeof row.work_mode === 'string' ? row.work_mode : null),
    compensationMin: rawCompMin,
    compensationMax: rawCompMax,
    compensationCurrency: compCurrency,
    compensationPeriod: compPeriod,
    compensationType: compType,
    originalSourcePlatform: normalizeSourcePlatform(
      typeof row.original_source_platform === 'string' ? row.original_source_platform : null,
    ),
    originalSourceUrl,
    officialCompanyUrl:
      (typeof row.company_website === 'string' && isValidHttpUrl(row.company_website)
        ? row.company_website
        : matchedCompany?.careersUrl) || null,
    applicationUrl,
    sourceVerificationStatus,
    companyVerificationStatus,
    destinationVerificationStatus,
    verificationSummary: typeof row.approval_notes === 'string' ? row.approval_notes : null,
    lastVerifiedAt: typeof row.last_verified_at === 'string' ? row.last_verified_at : null,
    description: typeof row.description === 'string' ? row.description : '',
    eligibility: eligibilityText,
    eligibleDegrees: asStringArray(row.eligible_degrees),
    graduationBatches: asStringArray(row.graduation_batches),
    experienceRequirements:
      typeof row.experience_requirements === 'string'
        ? row.experience_requirements
        : eligibilityText || null,
    requiredSkills: asStringArray(row.required_skills),
    requiredDocuments: asStringArray(row.required_documents),
    ageRequirements: typeof row.age_requirements === 'string' ? row.age_requirements : null,
    internshipDuration: typeof row.internship_duration === 'string' ? row.internship_duration : null,
    responsibilities: asStringArray(row.responsibilities),
    requirements: asStringArray(row.requirements),
    interviewDate: typeof row.interview_date === 'string' ? row.interview_date : null,
    reportingTime: typeof row.reporting_time === 'string' ? row.reporting_time : null,
    walkInVenue: typeof row.walk_in_venue === 'string' ? row.walk_in_venue : null,
    discoveryDate:
      typeof row.discovery_date === 'string'
        ? row.discovery_date
        : typeof row.published_at === 'string'
          ? row.published_at
          : null,
    dbOpportunityStatus: dbStatus,
    opportunityStatus,
    originTable: 'live_opportunities',
    detailsLoaded:
      'description' in row || 'responsibilities' in row || 'requirements' in row,
  };
}

export function mapVerifiedOpportunityEntryToLive(
  entry: VerifiedOpportunityEntry | Record<string, unknown>,
  now: Date = new Date(),
): LiveOpportunity | null {
  const isRawDb = 'company_name' in entry || 'official_application_url' in entry;
  const raw = entry as Record<string, unknown>;
  const typed = entry as VerifiedOpportunityEntry;

  const id = String(isRawDb ? raw.id || '' : typed.id || '').trim();
  const companyId = isRawDb ? (typeof raw.company_id === 'string' ? raw.company_id : null) : typed.companyId;
  const companyName = String(isRawDb ? raw.company_name || '' : typed.companyName || '').trim();
  const title = String(isRawDb ? raw.title || '' : typed.title || '').trim();
  const originalSourceUrl = String(
    isRawDb ? raw.original_source_url || raw.official_application_url || '' : typed.originalSourceUrl || '',
  ).trim();
  const applicationUrl = String(
    isRawDb ? raw.official_application_url || '' : typed.officialApplicationUrl || '',
  ).trim();

  if (!id || !companyName || !title) return null;
  if (!isValidHttpUrl(originalSourceUrl) || !isValidHttpUrl(applicationUrl)) return null;

  const matchedCompany = findMatchingCompany(companyId, companyName);
  const slug =
    (!isRawDb && typed.slug) ||
    `${(matchedCompany ? getCompanySlug(matchedCompany) : companyName.toLowerCase().replace(/[^a-z0-9]+/g, '-')).slice(0, 24)}-${title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48)}-${id.replace(/[^a-z0-9]/gi, '').slice(0, 8)}`;

  const city = isRawDb ? (typeof raw.city === 'string' ? raw.city : null) : typed.city ?? null;
  const state = isRawDb ? (typeof raw.state === 'string' ? raw.state : null) : typed.state ?? null;
  const country = isRawDb ? (typeof raw.country === 'string' ? raw.country : null) : typed.country ?? null;
  const locRaw = isRawDb ? (typeof raw.location_raw === 'string' ? raw.location_raw : null) : typed.locationRaw ?? null;

  const postingDate = isRawDb
    ? typeof raw.posting_date === 'string'
      ? raw.posting_date
      : null
    : typed.postingDate ?? null;
  const appDeadline = isRawDb
    ? typeof raw.application_deadline === 'string'
      ? raw.application_deadline
      : null
    : typed.applicationDeadline ?? null;
  const lastVerifiedAt = isRawDb
    ? typeof raw.last_verified_at === 'string'
      ? raw.last_verified_at
      : null
    : typed.lastVerifiedAt ?? null;
  const lastDiscoveredAt = isRawDb
    ? typeof raw.last_discovered_at === 'string'
      ? raw.last_discovered_at
      : null
    : typed.lastDiscoveredAt ?? null;

  const evidence = (
    isRawDb ? raw.verification_evidence : typed.verificationEvidence
  ) as Record<string, unknown> | null | undefined;
  const isVerifiedDb =
    String(isRawDb ? raw.verification_status : typed.verificationStatus).toUpperCase() === 'VERIFIED' &&
    (isRawDb ? raw.is_active !== false : typed.isActive !== false);

  const sourceVerificationStatus: CheckStageStatus =
    isVerifiedDb && typeof evidence?.http_status === 'number' && evidence.http_status >= 200 && evidence.http_status < 400
      ? 'verified'
      : isVerifiedDb
        ? 'checked'
        : 'unverified';
  const companyVerificationStatus: CheckStageStatus =
    isVerifiedDb && matchedCompany ? 'verified' : isVerifiedDb ? 'checked' : 'unverified';
  const destinationVerificationStatus: CheckStageStatus =
    isVerifiedDb && evidence?.has_apply_signal === true
      ? 'verified'
      : isVerifiedDb
        ? 'checked'
        : 'unverified';

  const salaryMin = asNullableNumber(isRawDb ? raw.salary_min : typed.salaryMin);
  const salaryMax = asNullableNumber(isRawDb ? raw.salary_max : typed.salaryMax);
  const stipend = asNullableNumber(isRawDb ? raw.stipend_amount : typed.stipendAmount);
  const currency = isRawDb
    ? typeof raw.currency === 'string'
      ? raw.currency
      : null
    : typed.currency ?? null;

  const hasStipend = stipend !== null;
  const compMin = hasStipend ? stipend : salaryMin;
  const compMax = hasStipend ? stipend : salaryMax;
  const compPeriod: CompensationPeriod | null = hasStipend
    ? 'monthly'
    : salaryMin !== null || salaryMax !== null
      ? 'yearly'
      : null;

  const dbOpportunityStatus: DbOpportunityLifecycleStatus = isVerifiedDb ? 'open' : 'closed';
  const opportunityStatus = computeDynamicOpportunityStatus(
    {
      applicationStartDate: postingDate,
      applicationEndDate: appDeadline,
      isDeadlineUnknown: !appDeadline,
      deadlineReviewStatus: 'not_required',
      dbOpportunityStatus,
      sourceVerificationStatus,
    },
    now,
  );

  const experienceText = isRawDb
    ? typeof raw.experience_raw === 'string'
      ? raw.experience_raw
      : typeof raw.experience_level === 'string'
        ? raw.experience_level
        : null
    : typed.experienceRaw ?? typed.experienceLevel ?? null;

  const requiredSkills = isRawDb ? asStringArray(raw.required_skills) : typed.requiredSkills || [];
  const preferredSkills = isRawDb ? asStringArray(raw.preferred_skills) : typed.preferredSkills || [];

  const sourceType = String(isRawDb ? raw.source_type : typed.sourceType || '').toLowerCase();
  const sourceLabel =
    sourceType === 'greenhouse_api'
      ? 'Official Greenhouse ATS'
      : sourceType === 'ashby_api'
        ? 'Official Ashby ATS'
        : sourceType === 'lever_api'
          ? 'Official Lever ATS'
          : 'Official Company Career Page';

  return {
    opportunityId: id,
    slug,
    companyId: companyId || matchedCompany?.id || null,
    companySlug: matchedCompany ? getCompanySlug(matchedCompany) : undefined,
    companyName,
    companyLogo: matchedCompany?.logoUrl,
    opportunityTitle: title,
    opportunityType: normalizeOpportunityType(
      isRawDb ? (typeof raw.opportunity_type === 'string' ? raw.opportunity_type : null) : typed.opportunityType,
      isRawDb ? (typeof raw.employment_type === 'string' ? raw.employment_type : null) : typed.employmentType,
      title,
    ),
    applicationStartDate: postingDate,
    applicationEndDate: appDeadline,
    isDeadlineUnknown: !appDeadline,
    deadlineTimezone: 'UTC',
    location: formatCleanLocation(city, state, country, locRaw),
    city,
    state,
    country,
    workMode: normalizeWorkMode(
      isRawDb ? (typeof raw.work_mode === 'string' ? raw.work_mode : null) : typed.workMode,
    ),
    compensationMin: compMin,
    compensationMax: compMax,
    compensationCurrency: currency,
    compensationPeriod: compPeriod,
    compensationType: compMin !== null || compMax !== null ? 'estimated_in_hand' : 'unknown',
    originalSourcePlatform: 'Company Website',
    originalSourceLabel: sourceLabel,
    originalSourceUrl,
    officialCompanyUrl: matchedCompany?.careersUrl || null,
    applicationUrl,
    sourceVerificationStatus,
    companyVerificationStatus,
    destinationVerificationStatus,
    verificationSummary: isRawDb
      ? typeof raw.verification_summary === 'string'
        ? raw.verification_summary
        : null
      : typed.verificationSummary ?? null,
    lastVerifiedAt,
    description: String(isRawDb ? raw.description || '' : typed.description || ''),
    eligibility: experienceText || '',
    eligibleDegrees: [],
    graduationBatches: [],
    experienceRequirements: experienceText,
    requiredSkills: Array.from(new Set([...requiredSkills, ...preferredSkills])),
    requiredDocuments: [],
    ageRequirements: null,
    internshipDuration: null,
    responsibilities: [],
    requirements: [],
    discoveryDate: lastDiscoveredAt || postingDate,
    dbOpportunityStatus,
    opportunityStatus,
    originTable: 'opportunities',
    detailsLoaded: !isRawDb || 'description' in raw,
  };
}

const SELECT_LIVE_SUMMARY_COLS =
  'id,company_id,company_name,company_website,title,slug,opportunity_type,location,country,state,city,work_mode,eligibility,employment_type,application_start_at,application_end_at,is_deadline_unknown,deadline_timezone,deadline_review_status,interview_date,reporting_time,walk_in_venue,original_source_url,official_application_url,verification_status,publication_status,opportunity_status,published_at,last_verified_at,created_at,compensation_min,compensation_max,compensation_currency,compensation_period,compensation_type,original_source_platform,source_verification_status,company_verification_status,destination_verification_status,discovery_date,required_skills,experience_requirements';

const SELECT_ATS_SUMMARY_COLS =
  'id,company_id,company_name,title,required_skills,preferred_skills,experience_level,experience_raw,opportunity_type,employment_type,location_raw,country,state,city,work_mode,salary_min,salary_max,stipend_amount,currency,application_deadline,posting_date,original_source_url,official_application_url,source_type,verification_status,verification_evidence,is_active,last_discovered_at,last_verified_at';

/**
 * Fetches lightweight summary cards for curated `live_opportunities` and verified active
 * ATS `opportunities` from Supabase PostgREST, deferring heavy descriptions & bullet arrays
 * until a user opens the detail drawer or dedicated detail page.
 */
export async function fetchLiveOpportunities(
  now: Date = new Date(),
): Promise<FetchLiveOpportunitiesResult> {
  const [liveRes, atsRes] = await Promise.all([
    postgrestFetch<Record<string, unknown>[]>(
      `/live_opportunities?select=${SELECT_LIVE_SUMMARY_COLS}&publication_status=eq.published&verification_status=eq.verified&order=published_at.desc.nullslast,created_at.desc&limit=100`,
    ),
    postgrestFetch<Record<string, unknown>[]>(
      `/opportunities?select=${SELECT_ATS_SUMMARY_COLS}&verification_status=eq.VERIFIED&is_active=eq.true&order=last_verified_at.desc&limit=250`,
    ),
  ]);

  const liveMapped = (Array.isArray(liveRes.data) ? liveRes.data : [])
    .map((row) => mapLiveOpportunityDbRow(row, now))
    .filter((item): item is LiveOpportunity => Boolean(item));

  if ((liveRes.error && atsRes.error) || (atsRes.error && liveMapped.length === 0)) {
    const snapshot = ALL_VERIFIED_OPPORTUNITIES.map((item) =>
      mapVerifiedOpportunityEntryToLive(item, now),
    ).filter((item): item is LiveOpportunity => Boolean(item));
    return {
      opportunities: snapshot,
      source: 'fallback',
      liveTableCount: 0,
      error: atsRes.error?.message || liveRes.error?.message || 'Database query failed',
    };
  }

  const atsMapped = (Array.isArray(atsRes.data) ? atsRes.data : [])
    .map((row) => mapVerifiedOpportunityEntryToLive(row, now))
    .filter((item): item is LiveOpportunity => Boolean(item));

  // Deduplicate by (companyName + opportunityTitle) giving precedence to curated live_opportunities rows
  const seenKeys = new Set<string>();
  const combined: LiveOpportunity[] = [];
  for (const item of [...liveMapped, ...atsMapped]) {
    const key = `${item.companyName.toLowerCase()}|${item.opportunityTitle.toLowerCase()}|${item.applicationUrl.toLowerCase()}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    combined.push(item);
  }

  return {
    opportunities: combined,
    source: 'supabase',
    liveTableCount: liveMapped.length,
    error: null,
  };
}

/**
 * Lazily hydrates full narrative fields (description, responsibilities, requirements,
 * eligibility docs) only when a user opens an opportunity drawer or detail route.
 */
export async function hydrateLiveOpportunityDetails(
  opportunity: LiveOpportunity,
): Promise<LiveOpportunity> {
  if (opportunity.detailsLoaded) {
    return opportunity;
  }

  if (opportunity.originTable === 'live_opportunities') {
    const { data, error } = await postgrestFetch<Record<string, unknown>[]>(
      `/live_opportunities?select=id,description,approval_notes,eligible_degrees,graduation_batches,required_documents,age_requirements,internship_duration,responsibilities,requirements&id=eq.${encodeURIComponent(opportunity.opportunityId)}&limit=1`,
    );
    const row = !error && Array.isArray(data) && data.length > 0 ? data[0] : null;
    if (!row) {
      return { ...opportunity, detailsLoaded: true };
    }
    return {
      ...opportunity,
      description: typeof row.description === 'string' ? row.description : opportunity.description,
      verificationSummary:
        typeof row.approval_notes === 'string'
          ? row.approval_notes
          : opportunity.verificationSummary,
      eligibleDegrees: asStringArray(row.eligible_degrees),
      graduationBatches: asStringArray(row.graduation_batches),
      requiredDocuments: asStringArray(row.required_documents),
      ageRequirements:
        typeof row.age_requirements === 'string'
          ? row.age_requirements
          : opportunity.ageRequirements,
      internshipDuration:
        typeof row.internship_duration === 'string'
          ? row.internship_duration
          : opportunity.internshipDuration,
      responsibilities: asStringArray(row.responsibilities),
      requirements: asStringArray(row.requirements),
      detailsLoaded: true,
    };
  }

  const { data, error } = await postgrestFetch<Record<string, unknown>[]>(
    `/opportunities?select=id,description,verification_summary&id=eq.${encodeURIComponent(opportunity.opportunityId)}&limit=1`,
  );
  const row = !error && Array.isArray(data) && data.length > 0 ? data[0] : null;
  if (!row) {
    const snapshot = ALL_VERIFIED_OPPORTUNITIES.find(
      (item) => item.id.toLowerCase() === opportunity.opportunityId.toLowerCase(),
    );
    return {
      ...opportunity,
      description: snapshot?.description || opportunity.description,
      verificationSummary: snapshot?.verificationSummary ?? opportunity.verificationSummary,
      detailsLoaded: true,
    };
  }

  return {
    ...opportunity,
    description: typeof row.description === 'string' ? row.description : opportunity.description,
    verificationSummary:
      typeof row.verification_summary === 'string'
        ? row.verification_summary
        : opportunity.verificationSummary,
    detailsLoaded: true,
  };
}

/**
 * Resolves a single live opportunity by slug or UUID and lazily hydrates full details.
 */
export async function fetchLiveOpportunityBySlugOrId(
  slugOrId: string,
  now: Date = new Date(),
): Promise<{ opportunity: LiveOpportunity | null; error: string | null }> {
  const clean = (slugOrId || '').trim();
  if (!clean) {
    return { opportunity: null, error: 'Missing opportunity identifier.' };
  }

  const { opportunities, error } = await fetchLiveOpportunities(now);
  const found =
    opportunities.find((o) => o.slug.toLowerCase() === clean.toLowerCase()) ||
    opportunities.find((o) => o.opportunityId.toLowerCase() === clean.toLowerCase()) ||
    null;

  if (!found) {
    return { opportunity: null, error };
  }

  const hydrated = await hydrateLiveOpportunityDetails(found);
  return { opportunity: hydrated, error };
}
