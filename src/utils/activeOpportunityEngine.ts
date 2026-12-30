import {
  ACTIVE_OPPORTUNITY_TYPES,
  type ActiveOpportunity,
  type ActiveOpportunityFilters,
  type ActiveOpportunitySortOption,
  type ActiveOpportunityStatus,
  type ActiveOpportunitySubmissionInput,
  type ActiveOpportunityType,
  type CompensationPeriod,
  type CompensationStatus,
} from '../types/activeOpportunity';
import { isValidHttpUrl } from './jobValidation';

export const BUSINESS_TIMEZONE = 'Asia/Kolkata';

export const DEFAULT_ACTIVE_FILTERS: ActiveOpportunityFilters = {
  query: '',
  opportunityType: 'All',
  location: 'All',
  compensationStatus: 'All',
  deadline: 'All',
};

/**
 * Returns the canonical YYYY-MM-DD calendar date in Asia/Kolkata IST.
 * Used consistently so active windows close on the first day after `applicationEnd`.
 */
export function getIstDateString(referenceDate: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: BUSINESS_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(referenceDate);
  } catch {
    // Fallback offset (+05:30)
    const istMs = referenceDate.getTime() + 330 * 60 * 1000;
    return new Date(istMs).toISOString().slice(0, 10);
  }
}

/**
 * Normalizes DATE / ISO timestamps strictly to a YYYY-MM-DD calendar string if valid.
 */
export function normalizeCalendarDate(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [y, m, d] = trimmed.split('-').map(Number);
    const probe = new Date(Date.UTC(y, m - 1, d));
    if (
      probe.getUTCFullYear() === y &&
      probe.getUTCMonth() + 1 === m &&
      probe.getUTCDate() === d
    ) {
      return trimmed;
    }
    return null;
  }
  if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) {
    return normalizeCalendarDate(trimmed.slice(0, 10));
  }
  return null;
}

/**
 * Returns the effective lifecycle status in Asia/Kolkata without deleting historical records.
 */
export function getEffectiveOpportunityStatus(
  opp: Pick<ActiveOpportunity, 'status' | 'applicationEnd'>,
  referenceDate: Date = new Date(),
): ActiveOpportunityStatus {
  if (opp.status === 'Pending' || opp.status === 'Rejected' || opp.status === 'Expired') {
    return opp.status;
  }
  const normalizedEnd = normalizeCalendarDate(opp.applicationEnd);
  if (!normalizedEnd) return 'Expired';
  const todayIst = getIstDateString(referenceDate);
  return normalizedEnd < todayIst ? 'Expired' : 'Active';
}

/**
 * True ONLY when the opportunity is approved (`Active`) and its closing date has not passed in IST.
 */
export function isActiveOpportunityLive(
  opp: Pick<ActiveOpportunity, 'status' | 'applicationEnd'>,
  referenceDate: Date = new Date(),
): boolean {
  return getEffectiveOpportunityStatus(opp, referenceDate) === 'Active';
}

/**
 * True when an approved active opportunity closes today or within 3 calendar days (IST).
 */
export function isClosingSoonIst(
  opp: Pick<ActiveOpportunity, 'status' | 'applicationEnd'>,
  referenceDate: Date = new Date(),
): boolean {
  if (!isActiveOpportunityLive(opp, referenceDate)) return false;
  const endDate = normalizeCalendarDate(opp.applicationEnd);
  if (!endDate) return false;
  const todayIst = getIstDateString(referenceDate);
  const diffDays = Math.round(
    (Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${todayIst}T00:00:00Z`)) /
      (24 * 60 * 60 * 1000),
  );
  return diffDays >= 0 && diffDays <= 3;
}

/**
 * Formats a YYYY-MM-DD date into readable day-month-year form (e.g., "4 January 2027").
 */
export function formatCalendarDate(
  raw: string | null | undefined,
  fallback = 'Not specified in announcement',
): string {
  const iso = normalizeCalendarDate(raw);
  if (!iso) return fallback;
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

function getCurrencySymbol(currency?: string | null): string {
  const clean = (currency || 'INR').trim().toUpperCase();
  if (clean === 'INR') return '₹';
  if (clean === 'USD') return '$';
  if (clean === 'EUR') return '€';
  if (clean === 'GBP') return '£';
  return `${clean} `;
}

function formatMoney(amount: number, currency: string): string {
  const locale = currency.toUpperCase() === 'INR' ? 'en-IN' : 'en-US';
  const rounded = Number.isInteger(amount)
    ? amount.toLocaleString(locale)
    : amount.toLocaleString(locale, { maximumFractionDigits: 2 });
  return `${getCurrencySymbol(currency)}${rounded}`;
}

export function formatCompensationPeriodLabel(period: CompensationPeriod | null | undefined): string {
  switch (period) {
    case 'monthly':
      return 'month';
    case 'yearly':
      return 'year';
    case 'hourly':
      return 'hour';
    case 'one_time':
      return 'one-time';
    default:
      return '';
  }
}

/**
 * Formats salary/stipend strictly without inventing undisclosed values.
 */
export function formatActiveCompensation(
  opp: Pick<
    ActiveOpportunity,
    'salaryMin' | 'salaryMax' | 'compensationCurrency' | 'compensationPeriod' | 'compensationStatus'
  >,
): {
  disclosed: boolean;
  summaryText: string;
  rangeText: string;
  periodText: string;
} {
  if (
    opp.compensationStatus !== 'Disclosed' ||
    (opp.salaryMin === null && opp.salaryMax === null)
  ) {
    return {
      disclosed: false,
      summaryText: 'Not disclosed',
      rangeText: 'Not disclosed in announcement',
      periodText: '',
    };
  }

  const currency = (opp.compensationCurrency || 'INR').trim().toUpperCase() || 'INR';
  const periodLabel = formatCompensationPeriodLabel(opp.compensationPeriod);
  const minVal = opp.salaryMin;
  const maxVal = opp.salaryMax;

  let rangeText = 'Not disclosed';
  if (minVal !== null && maxVal !== null) {
    rangeText =
      minVal === maxVal
        ? formatMoney(minVal, currency)
        : `${formatMoney(minVal, currency)} – ${formatMoney(maxVal, currency)}`;
  } else if (minVal !== null) {
    rangeText = `From ${formatMoney(minVal, currency)}`;
  } else if (maxVal !== null) {
    rangeText = `Up to ${formatMoney(maxVal, currency)}`;
  }

  const summaryText = periodLabel ? `${rangeText} / ${periodLabel}` : rangeText;
  return {
    disclosed: true,
    summaryText,
    rangeText,
    periodText: periodLabel ? `per ${periodLabel}` : '',
  };
}

export function computeDuplicateFingerprint(
  companyName: string,
  title: string,
  applicationEnd: string,
): string {
  const norm = (v: string) => v.trim().replace(/\s+/g, ' ').toLowerCase();
  const datePart = normalizeCalendarDate(applicationEnd) || applicationEnd.trim().toLowerCase();
  return `${norm(companyName)}|${norm(title)}|${datePart}`;
}

export function normalizeOpportunityType(raw?: string | null): ActiveOpportunityType {
  const clean = (raw || '').trim();
  const exact = ACTIVE_OPPORTUNITY_TYPES.find((t) => t.toLowerCase() === clean.toLowerCase());
  if (exact) return exact;
  const lower = clean.toLowerCase();
  if (lower.includes('intern')) return 'Internship';
  if (lower.includes('apprentice')) return 'Apprenticeship';
  if (lower.includes('fellow')) return 'Fellowship';
  if (lower.includes('walk-in') || lower.includes('walkin')) return 'Walk-in Drive';
  if (lower.includes('off-campus') || lower.includes('offcampus')) return 'Off-campus Drive';
  if (lower.includes('campus')) return 'Campus Drive';
  if (lower.includes('part-time') || lower.includes('part time')) return 'Part-time';
  if (lower.includes('contract')) return 'Contract';
  return 'Full-time';
}

export function normalizeCompensationStatus(raw?: string | null): CompensationStatus {
  return String(raw || '').trim().toLowerCase() === 'disclosed' ? 'Disclosed' : 'Not disclosed';
}

export function validateActiveOpportunitySubmission(
  input: ActiveOpportunitySubmissionInput,
): { valid: boolean; errors: Partial<Record<keyof ActiveOpportunitySubmissionInput, string>> } {
  const errors: Partial<Record<keyof ActiveOpportunitySubmissionInput, string>> = {};

  if (!input.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    errors.email = 'Please provide a valid contact email address.';
  }
  if (!input.companyName.trim() || input.companyName.trim().length < 2) {
    errors.companyName = 'Company or organization name is required.';
  }
  if (!input.title.trim() || input.title.trim().length < 2) {
    errors.title = 'Full opportunity title is required.';
  }
  if (!ACTIVE_OPPORTUNITY_TYPES.includes(input.opportunityType)) {
    errors.opportunityType = 'Select a valid opportunity type.';
  }
  if (!input.location.trim() || input.location.trim().length < 2) {
    errors.location = 'Location (city, state, or Remote) is required.';
  }

  const start = normalizeCalendarDate(input.applicationStart);
  const end = normalizeCalendarDate(input.applicationEnd);
  if (input.applicationStart && input.applicationStart.trim() && !start) {
    errors.applicationStart = 'Enter a valid opening date (YYYY-MM-DD) or leave blank.';
  }
  if (!end) {
    errors.applicationEnd = 'Application closing date is mandatory.';
  } else if (start && end < start) {
    errors.applicationEnd = 'Closing date cannot be earlier than opening date.';
  }

  if (input.compensationStatus === 'Disclosed') {
    const minValid = input.salaryMin !== null && input.salaryMin !== undefined && Number.isFinite(input.salaryMin) && input.salaryMin >= 0;
    const maxValid = input.salaryMax !== null && input.salaryMax !== undefined && Number.isFinite(input.salaryMax) && input.salaryMax >= 0;
    if (!minValid && !maxValid) {
      errors.salaryMin = 'Provide a minimum or maximum amount when compensation is Disclosed.';
    } else if (minValid && maxValid && (input.salaryMax as number) < (input.salaryMin as number)) {
      errors.salaryMax = 'Maximum amount cannot be less than minimum amount.';
    }
    if (!input.compensationPeriod) {
      errors.compensationPeriod = 'Select a payment period (monthly, yearly, hourly, one-time).';
    }
  }

  if (!input.sourceName.trim() || input.sourceName.trim().length < 2) {
    errors.sourceName = 'Source publisher name is required (e.g., UIDAI LinkedIn Announcement).';
  }
  if (!input.sourceUrl.trim() || !isValidHttpUrl(input.sourceUrl.trim())) {
    errors.sourceUrl = 'A valid http(s) original announcement URL is compulsory.';
  }
  if (!input.applicationUrl.trim() || !isValidHttpUrl(input.applicationUrl.trim())) {
    errors.applicationUrl = 'A valid http(s) official application URL is required.';
  }
  if (!input.eligibility.trim() || input.eligibility.trim().length < 2) {
    errors.eligibility = 'Eligibility criteria is required.';
  }
  if (!input.description.trim() || input.description.trim().length < 10) {
    errors.description = 'Description must be at least 10 characters.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Returns remaining calendar days until closing in Asia/Kolkata IST (0 = closes today).
 */
export function getRemainingIstDays(
  applicationEnd: string,
  referenceDate: Date = new Date(),
): number | null {
  const endDate = normalizeCalendarDate(applicationEnd);
  if (!endDate) return null;
  const todayIst = getIstDateString(referenceDate);
  return Math.round(
    (Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${todayIst}T00:00:00Z`)) /
      (24 * 60 * 60 * 1000),
  );
}

/**
 * Formats a YYYY-MM-DD date with 2-digit day for editorial deadline badges/labels
 * (e.g., "04 Jan 2027" for short cards or "04 January 2027" for full labels).
 */
export function formatEditorialDate(
  raw: string | null | undefined,
  variant: 'short' | 'long' = 'short',
  fallback = 'Not specified in announcement',
): string {
  const iso = normalizeCalendarDate(raw);
  if (!iso) return fallback;
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: variant === 'short' ? 'short' : 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

/**
 * Derives clean human-readable publisher & platform labels from curated source fields
 * without inventing information absent from the record.
 */
export function inferSourcePresentation(
  sourceName: string,
  sourceUrl: string,
  companyName: string,
): {
  publisher: string;
  platform: string;
  compactCardLabel: string;
} {
  const cleanSource = sourceName.trim();
  const lowerSource = cleanSource.toLowerCase();
  let hostname = '';
  try {
    hostname = new URL(sourceUrl).hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    hostname = '';
  }

  let platform = 'Official Website';
  if (lowerSource.includes('linkedin') || hostname.includes('linkedin.com') || hostname === 'lnkd.in') {
    platform = 'LinkedIn';
  } else if (lowerSource.includes('instagram') || hostname.includes('instagram.com')) {
    platform = 'Instagram';
  } else if (lowerSource.includes('telegram') || hostname === 't.me') {
    platform = 'Telegram';
  } else if (lowerSource.includes('government') || lowerSource.includes('gazette') || hostname.endsWith('.gov.in') || hostname.endsWith('.nic.in')) {
    platform = 'Government Portal';
  }

  // Extract concise publisher name (fallback gracefully to organization or sourceName)
  const shortOrg = companyName.trim().split(/\s+/).slice(0, 2).join(' ');
  const stripped = cleanSource
    .replace(/\b(?:linkedin|instagram|telegram)\b/gi, '')
    .replace(/\b(?:announcement|post|notification|portal)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  const publisher = stripped || cleanSource || companyName.trim();
  const compactPublisher = stripped || shortOrg;
  const compactCardLabel =
    platform !== 'Official Website' && compactPublisher
      ? `${compactPublisher} · ${platform}`
      : cleanSource;

  return {
    publisher,
    platform,
    compactCardLabel,
  };
}

/**
 * Splits structured eligibility copy into clean bullet list items for scannability,
 * while preserving URLs intact.
 */
export function parseEligibilityItems(eligibility: string): string[] {
  const clean = eligibility.trim();
  if (!clean) return [];

  const splitByLinesOrBullets = clean
    .split(/\r?\n+|(?:\s*[•▪]\s+)|(?:\s+;\s+)/)
    .map((part) => part.replace(/^[-*]\s+/, '').trim())
    .filter(Boolean);

  return splitByLinesOrBullets.length > 0 ? splitByLinesOrBullets : [clean];
}

export function extractActiveLocations(items: readonly ActiveOpportunity[]): string[] {
  const unique = new Map<string, string>();
  for (const item of items) {
    const clean = item.location.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!unique.has(key)) unique.set(key, clean);
  }
  return Array.from(unique.values()).sort((a, b) => a.localeCompare(b));
}

export function filterActiveOpportunities(
  items: readonly ActiveOpportunity[],
  filters: ActiveOpportunityFilters,
  referenceDate: Date = new Date(),
): ActiveOpportunity[] {
  const q = filters.query.trim().toLowerCase();

  return items.filter((item) => {
    // Only currently Active (non-expired in Asia/Kolkata) opportunities may appear publicly
    if (!isActiveOpportunityLive(item, referenceDate)) {
      return false;
    }

    if (
      filters.opportunityType !== 'All' &&
      item.opportunityType !== filters.opportunityType
    ) {
      return false;
    }

    if (
      filters.compensationStatus !== 'All' &&
      item.compensationStatus !== filters.compensationStatus
    ) {
      return false;
    }

    if (
      filters.location !== 'All' &&
      !item.location.toLowerCase().includes(filters.location.toLowerCase())
    ) {
      return false;
    }

    if (filters.deadline && filters.deadline !== 'All') {
      const daysLeft = getRemainingIstDays(item.applicationEnd, referenceDate);
      if (daysLeft === null || daysLeft < 0) return false;
      if (filters.deadline === 'Within 7 days' && daysLeft > 7) return false;
      if (filters.deadline === 'Within 30 days' && daysLeft > 30) return false;
    }

    if (q) {
      const haystack = [
        item.companyName,
        item.title,
        item.opportunityType,
        item.location,
        item.sourceName,
        item.eligibility,
        item.description,
      ]
        .join(' ')
        .toLowerCase();
      if (!q.split(/\s+/).every((term) => haystack.includes(term))) {
        return false;
      }
    }

    return true;
  });
}

export function sortActiveOpportunities(
  items: readonly ActiveOpportunity[],
  sortBy: ActiveOpportunitySortOption,
): ActiveOpportunity[] {
  const copy = [...items];
  copy.sort((a, b) => {
    if (sortBy === 'organization_az') {
      const cmp = a.companyName.localeCompare(b.companyName);
      return cmp !== 0 ? cmp : a.applicationEnd.localeCompare(b.applicationEnd);
    }
    if (sortBy === 'recently_approved') {
      const aTime = Date.parse(a.approvedAt || a.createdAt || '') || 0;
      const bTime = Date.parse(b.approvedAt || b.createdAt || '') || 0;
      return bTime !== aTime ? bTime - aTime : a.applicationEnd.localeCompare(b.applicationEnd);
    }
    // Default: closing_soonest (ascending closing calendar date)
    const endCmp = a.applicationEnd.localeCompare(b.applicationEnd);
    if (endCmp !== 0) return endCmp;
    const aApp = Date.parse(a.approvedAt || a.createdAt || '') || 0;
    const bApp = Date.parse(b.approvedAt || b.createdAt || '') || 0;
    return bApp - aApp;
  });
  return copy;
}
