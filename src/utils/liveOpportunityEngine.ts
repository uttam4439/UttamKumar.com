import type {
  CheckStageStatus,
  CompensationPeriod,
  DiscoverySourcePlatform,
  DynamicOpportunityStatus,
  LiveOpportunity,
  LiveOpportunityFilters,
  LiveOpportunityType,
  LiveSortOption,
  LiveWorkMode,
} from '../types/liveOpportunity';
import { isValidHttpUrl } from './jobValidation';

export const CLOSING_SOON_WINDOW_MS = 72 * 60 * 60 * 1000;

export const DEFAULT_LIVE_FILTERS: LiveOpportunityFilters = {
  query: '',
  type: 'All',
  location: 'All',
  workMode: 'All',
  compensation: 'All',
  status: 'All',
};

function parseTimestampMs(raw: string | null | undefined, endOfDayIfDateOnly = false): number | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Date-only strings (YYYY-MM-DD) should respect day boundary instead of midnight UTC bias
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const suffix = endOfDayIfDateOnly ? 'T23:59:59.999Z' : 'T00:00:00.000Z';
    const ms = Date.parse(`${trimmed}${suffix}`);
    return Number.isFinite(ms) ? ms : null;
  }

  const ms = Date.parse(trimmed);
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Computes accurate dynamic status strictly from backend lifecycle + application date boundaries.
 * Never classifies future-start windows or expired deadlines as Open.
 */
export function computeDynamicOpportunityStatus(
  opp: Pick<
    LiveOpportunity,
    | 'applicationStartDate'
    | 'applicationEndDate'
    | 'isDeadlineUnknown'
    | 'deadlineReviewStatus'
    | 'dbOpportunityStatus'
    | 'sourceVerificationStatus'
  >,
  referenceDate: Date = new Date(),
): DynamicOpportunityStatus {
  const nowMs = referenceDate.getTime();

  if (
    opp.dbOpportunityStatus === 'closed' ||
    opp.dbOpportunityStatus === 'expired' ||
    opp.dbOpportunityStatus === 'archived'
  ) {
    return 'Closed';
  }

  if (opp.deadlineReviewStatus === 'stale_review_needed' || opp.sourceVerificationStatus === 'flagged') {
    return 'Needs Review';
  }

  const startMs = parseTimestampMs(opp.applicationStartDate, false);
  const endMs = parseTimestampMs(opp.applicationEndDate, true);

  if (opp.applicationStartDate && startMs === null) {
    return 'Needs Review';
  }
  if (opp.applicationEndDate && endMs === null) {
    return 'Needs Review';
  }

  if (startMs !== null && endMs !== null && endMs < startMs) {
    return 'Needs Review';
  }

  if (endMs !== null && endMs <= nowMs) {
    return 'Closed';
  }

  if (startMs !== null && startMs > nowMs) {
    return 'Upcoming';
  }

  if (opp.dbOpportunityStatus === 'upcoming' && startMs === null) {
    return 'Upcoming';
  }

  if (endMs !== null) {
    if (endMs - nowMs <= CLOSING_SOON_WINDOW_MS || opp.dbOpportunityStatus === 'expiring_soon') {
      return 'Closing Soon';
    }
    return 'Open';
  }

  if (opp.isDeadlineUnknown || opp.applicationEndDate === null) {
    if (opp.dbOpportunityStatus === 'expiring_soon') return 'Closing Soon';
    if (opp.dbOpportunityStatus === 'open') return 'Open';
  }

  return 'Needs Review';
}

export function isApplicationAllowed(status: DynamicOpportunityStatus): boolean {
  return status === 'Open' || status === 'Closing Soon';
}

export function formatLiveDate(
  raw: string | null | undefined,
  timezone = 'Asia/Kolkata',
  fallback = 'Not specified',
): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;

  const ms = parseTimestampMs(trimmed, false);
  if (ms === null) return fallback;

  const safeTz = (() => {
    try {
      new Intl.DateTimeFormat('en-IN', { timeZone: timezone });
      return timezone;
    } catch {
      return 'Asia/Kolkata';
    }
  })();

  // Preserve exact calendar day for pure YYYY-MM-DD strings without shifting timezone day
  const formatTz = /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? 'UTC' : safeTz;

  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: formatTz,
  }).format(new Date(ms));
}

export function getDeadlineCountdownNote(
  opp: Pick<LiveOpportunity, 'applicationStartDate' | 'applicationEndDate' | 'isDeadlineUnknown' | 'opportunityStatus'>,
  referenceDate: Date = new Date(),
): string {
  const nowMs = referenceDate.getTime();
  if (opp.opportunityStatus === 'Closed') return 'Applications closed';
  if (opp.opportunityStatus === 'Needs Review') return 'Schedule requires verification';

  if (opp.opportunityStatus === 'Upcoming') {
    const startMs = parseTimestampMs(opp.applicationStartDate, false);
    if (startMs !== null) {
      const days = Math.max(1, Math.ceil((startMs - nowMs) / (24 * 60 * 60 * 1000)));
      return days === 1 ? 'Opens in 1 day' : `Opens in ${days} days`;
    }
    return 'Opening soon';
  }

  if (opp.isDeadlineUnknown || !opp.applicationEndDate) {
    return 'Ongoing (rolling official deadline)';
  }

  const endMs = parseTimestampMs(opp.applicationEndDate, true);
  if (endMs === null) return 'Rolling';
  const hoursLeft = Math.max(1, Math.ceil((endMs - nowMs) / (60 * 60 * 1000)));
  if (hoursLeft <= 24) return `${hoursLeft}h remaining`;
  const daysLeft = Math.ceil(hoursLeft / 24);
  return daysLeft === 1 ? '1 day remaining' : `${daysLeft} days left`;
}

export interface CompensationDisplayInfo {
  hasDisclosedAmount: boolean;
  isConfirmed: boolean;
  primaryText: string;
  qualifierText: string;
}

function formatMoneyAmount(value: number, currency: string): string {
  const upper = currency.toUpperCase();
  const locale = upper === 'INR' ? 'en-IN' : 'en-US';
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: upper,
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return `${upper} ${value.toLocaleString(locale)}`;
  }
}

function formatPeriodSuffix(period: CompensationPeriod | null | undefined): string {
  if (period === 'monthly') return ' / month';
  if (period === 'yearly') return ' / year';
  if (period === 'hourly') return ' / hour';
  if (period === 'one_time') return ' total';
  return '';
}

/**
 * Formats verified compensation accurately, strictly separating Confirmed In-Hand from Estimated In-Hand.
 * Never infers or computes in-hand money from CTC.
 */
export function formatCompensationDisplay(
  opp: Pick<
    LiveOpportunity,
    | 'compensationMin'
    | 'compensationMax'
    | 'compensationCurrency'
    | 'compensationPeriod'
    | 'compensationType'
  >,
): CompensationDisplayInfo {
  if (opp.compensationType === 'unpaid') {
    return {
      hasDisclosedAmount: false,
      isConfirmed: true,
      primaryText: 'Unpaid',
      qualifierText: 'Confirmed unpaid',
    };
  }

  const minVal = typeof opp.compensationMin === 'number' && opp.compensationMin >= 0 ? opp.compensationMin : null;
  const maxVal = typeof opp.compensationMax === 'number' && opp.compensationMax >= 0 ? opp.compensationMax : null;

  if (minVal === null && maxVal === null) {
    return {
      hasDisclosedAmount: false,
      isConfirmed: false,
      primaryText: 'Not disclosed',
      qualifierText: 'Unverified / withheld',
    };
  }

  const currency = (opp.compensationCurrency || 'INR').trim().toUpperCase();
  const suffix = formatPeriodSuffix(opp.compensationPeriod);

  let rangeText = '';
  if (minVal !== null && maxVal !== null && maxVal !== minVal) {
    rangeText = `${formatMoneyAmount(minVal, currency)} – ${formatMoneyAmount(maxVal, currency)}${suffix}`;
  } else {
    const single = minVal ?? maxVal ?? 0;
    rangeText = `${formatMoneyAmount(single, currency)}${suffix}`;
  }

  const isConfirmed =
    opp.compensationType === 'confirmed_in_hand' || opp.compensationType === 'stipend_confirmed';

  const qualifierText =
    opp.compensationType === 'confirmed_in_hand'
      ? 'Confirmed In-Hand'
      : opp.compensationType === 'estimated_in_hand'
        ? 'Estimated In-Hand (Approx.)'
        : opp.compensationType === 'stipend_confirmed'
          ? 'Confirmed Stipend'
          : opp.compensationType === 'stipend_estimated'
            ? 'Estimated Stipend (Approx.)'
            : 'Disclosed (Unconfirmed type)';

  return {
    hasDisclosedAmount: true,
    isConfirmed,
    primaryText: rangeText,
    qualifierText,
  };
}

export function normalizeOpportunityType(
  rawType?: string | null,
  rawEmployment?: string | null,
  title?: string | null,
): LiveOpportunityType {
  const combined = `${rawType || ''} ${rawEmployment || ''} ${title || ''}`.toLowerCase();
  if (combined.includes('walk_in') || combined.includes('walk-in') || combined.includes('walk in')) {
    return 'Walk-in Drive';
  }
  if (combined.includes('off_campus') || combined.includes('off-campus') || combined.includes('off campus')) {
    return 'Off-campus Drive';
  }
  if (combined.includes('campus_drive') || combined.includes('campus drive')) {
    return 'Campus Drive';
  }
  if (combined.includes('apprentice')) {
    return 'Apprenticeship';
  }
  if (/\bintern(?:ship)?\b/.test(combined)) {
    return 'Internship';
  }
  if (/part[- _]?time/.test(combined)) {
    return 'Part-time';
  }
  if (/\b(?:contract|freelance|fixed[- ]term)\b/.test(combined)) {
    return 'Contract';
  }
  return 'Full-time';
}

export function normalizeWorkMode(raw?: string | null): LiveWorkMode {
  const clean = (raw || '').trim().toLowerCase();
  if (!clean) return 'Not specified';
  if (clean.includes('remote')) return 'Remote';
  if (clean.includes('hybrid')) return 'Hybrid';
  if (clean.includes('site') || clean.includes('office')) return 'On-site';
  return 'Not specified';
}

export function normalizeSourcePlatform(raw?: string | null): DiscoverySourcePlatform {
  const clean = (raw || '').trim().toLowerCase();
  if (clean === 'instagram') return 'Instagram';
  if (clean === 'linkedin') return 'LinkedIn';
  if (clean === 'telegram') return 'Telegram';
  if (
    clean === 'company_website' ||
    clean === 'company website' ||
    clean.includes('ats') ||
    clean.includes('career_page') ||
    clean.includes('greenhouse') ||
    clean.includes('ashby') ||
    clean.includes('lever') ||
    clean.includes('smartrecruiters') ||
    clean.includes('workday') ||
    clean.includes('official')
  ) {
    return 'Company Website';
  }
  if (!clean) return 'Other';
  return 'Other';
}

export function getVerificationCheckBadges(opp: LiveOpportunity): Array<{
  key: 'source' | 'company' | 'destination';
  label: string;
  passed: boolean;
  status: CheckStageStatus;
}> {
  return [
    {
      key: 'source',
      label:
        opp.sourceVerificationStatus === 'verified' || opp.sourceVerificationStatus === 'checked'
          ? 'Source identified'
          : 'Source pending',
      passed:
        (opp.sourceVerificationStatus === 'verified' || opp.sourceVerificationStatus === 'checked') &&
        isValidHttpUrl(opp.originalSourceUrl),
      status: opp.sourceVerificationStatus,
    },
    {
      key: 'company',
      label:
        opp.companyVerificationStatus === 'verified' || opp.companyVerificationStatus === 'checked'
          ? 'Company identity checked'
          : 'Company unconfirmed',
      passed:
        opp.companyVerificationStatus === 'verified' || opp.companyVerificationStatus === 'checked',
      status: opp.companyVerificationStatus,
    },
    {
      key: 'destination',
      label:
        opp.destinationVerificationStatus === 'verified' ||
        opp.destinationVerificationStatus === 'checked'
          ? 'Apply destination checked'
          : 'Destination unchecked',
      passed:
        (opp.destinationVerificationStatus === 'verified' ||
          opp.destinationVerificationStatus === 'checked') &&
        isValidHttpUrl(opp.applicationUrl),
      status: opp.destinationVerificationStatus,
    },
  ];
}

export function filterLiveOpportunities(
  items: readonly LiveOpportunity[],
  filters: LiveOpportunityFilters,
): LiveOpportunity[] {
  const q = filters.query.trim().toLowerCase();
  const locFilter = filters.location.trim().toLowerCase();

  return items.filter((item) => {
    if (filters.type !== 'All' && item.opportunityType !== filters.type) {
      return false;
    }

    if (filters.workMode !== 'All' && item.workMode !== filters.workMode) {
      return false;
    }

    if (filters.status !== 'All' && item.opportunityStatus !== filters.status) {
      return false;
    }

    if (filters.compensation === 'Disclosed Only') {
      const comp = formatCompensationDisplay(item);
      if (!comp.hasDisclosedAmount) return false;
    } else if (filters.compensation === 'Confirmed In-Hand') {
      const comp = formatCompensationDisplay(item);
      if (!comp.hasDisclosedAmount || !comp.isConfirmed) return false;
    }

    if (locFilter && locFilter !== 'all') {
      const locHaystack = `${item.location} ${item.city || ''} ${item.state || ''} ${item.country || ''}`.toLowerCase();
      if (!locHaystack.includes(locFilter)) return false;
    }

    if (q) {
      const haystack = `${item.companyName} ${item.opportunityTitle} ${item.opportunityType} ${item.location} ${item.requiredSkills.join(' ')} ${item.eligibility}`.toLowerCase();
      const terms = q.split(/\s+/).filter(Boolean);
      if (!terms.every((t) => haystack.includes(t))) return false;
    }

    return true;
  });
}

const STATUS_PRIORITY: Record<DynamicOpportunityStatus, number> = {
  'Closing Soon': 0,
  Open: 1,
  Upcoming: 2,
  'Needs Review': 3,
  Closed: 4,
};

export function sortLiveOpportunities(
  items: readonly LiveOpportunity[],
  sortBy: LiveSortOption = 'active_priority',
): LiveOpportunity[] {
  const copy = [...items];

  if (sortBy === 'company_az') {
    return copy.sort(
      (a, b) =>
        a.companyName.localeCompare(b.companyName) ||
        a.opportunityTitle.localeCompare(b.opportunityTitle),
    );
  }

  if (sortBy === 'newest_discovered') {
    return copy.sort((a, b) => {
      const bTime = parseTimestampMs(b.discoveryDate || b.applicationStartDate, false) ?? 0;
      const aTime = parseTimestampMs(a.discoveryDate || a.applicationStartDate, false) ?? 0;
      return bTime - aTime;
    });
  }

  if (sortBy === 'closing_soonest') {
    return copy.sort((a, b) => {
      const statusDiff = STATUS_PRIORITY[a.opportunityStatus] - STATUS_PRIORITY[b.opportunityStatus];
      if (statusDiff !== 0) return statusDiff;
      const aEnd = parseTimestampMs(a.applicationEndDate, true) ?? Number.MAX_SAFE_INTEGER;
      const bEnd = parseTimestampMs(b.applicationEndDate, true) ?? Number.MAX_SAFE_INTEGER;
      return aEnd - bEnd;
    });
  }

  // active_priority: live_opportunities prioritized alongside Open/Closing Soon, then newest discovery
  return copy.sort((a, b) => {
    const statusDiff = STATUS_PRIORITY[a.opportunityStatus] - STATUS_PRIORITY[b.opportunityStatus];
    if (statusDiff !== 0) return statusDiff;
    if (a.originTable !== b.originTable) {
      return a.originTable === 'live_opportunities' ? -1 : 1;
    }
    const bTime = parseTimestampMs(b.discoveryDate || b.applicationStartDate, false) ?? 0;
    const aTime = parseTimestampMs(a.discoveryDate || a.applicationStartDate, false) ?? 0;
    return bTime - aTime;
  });
}

export function extractUniqueLocationFacets(items: readonly LiveOpportunity[]): string[] {
  const set = new Set<string>();
  for (const item of items) {
    if (item.country?.trim()) set.add(item.country.trim());
    if (item.city?.trim()) set.add(item.city.trim());
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}
