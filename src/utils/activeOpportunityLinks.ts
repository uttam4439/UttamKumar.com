import type { ActiveOpportunity } from '../types/activeOpportunity';
import {
  inferSourcePresentation,
  parseEligibilityItems,
} from './activeOpportunityEngine';
import { isValidHttpUrl } from './jobValidation';

export type OpportunityLinkCategory =
  | 'application'
  | 'source'
  | 'details'
  | 'eligibility'
  | 'documents'
  | 'organization';

export type OpportunityLinkVariant = 'primary' | 'secondary' | 'subtle';

export interface ContextualOpportunityLink {
  category: OpportunityLinkCategory;
  label: string;
  url: string;
  variant: OpportunityLinkVariant;
  isPdf?: boolean;
}

export interface ContextualOpportunityLinksBundle {
  applyLink: ContextualOpportunityLink | null;
  sourceLink: ContextualOpportunityLink | null;
  programmeDetailsLinks: ContextualOpportunityLink[];
  eligibilityLinks: ContextualOpportunityLink[];
  documentLinks: ContextualOpportunityLink[];
  organizationLink: ContextualOpportunityLink | null;
  cleanedDescriptionParagraphs: string[];
  cleanedEligibilityItems: string[];
}

const RAW_URL_PATTERN = /https?:\/\/[^\s<>"']+/gi;
const TRACKING_QUERY_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'fbclid',
  'gclid',
  'mc_cid',
  'mc_eid',
  'ref',
  'trk',
  'trkinfo',
]);

function stripTrailingUrlPunctuation(raw: string): string {
  let clean = raw.trim();
  while (/[.,;:!?)]$/.test(clean)) {
    if (clean.endsWith(')')) {
      const openCount = (clean.match(/\(/g) || []).length;
      const closeCount = (clean.match(/\)/g) || []).length;
      if (closeCount <= openCount) break;
    }
    clean = clean.slice(0, -1);
  }
  return clean;
}

/**
 * Extracts valid unique http(s) URLs from prose strings in order of appearance.
 */
export function extractHttpUrlsFromText(text: string): string[] {
  if (!text) return [];
  const matches = text.match(RAW_URL_PATTERN) || [];
  const results: string[] = [];
  const localSeen = new Set<string>();

  for (const match of matches) {
    const clean = stripTrailingUrlPunctuation(match);
    const key = normalizeUrlKey(clean);
    if (!key || localSeen.has(key)) continue;
    localSeen.add(key);
    results.push(clean);
  }

  return results;
}

/**
 * Produces a canonical comparison key for deduplicating URLs without mutating the actual href.
 * Preserves case-sensitivity in path/query strings (essential for URL shorteners).
 */
export function normalizeUrlKey(rawUrl: string | null | undefined): string | null {
  const clean = (rawUrl || '').trim();
  if (!isValidHttpUrl(clean)) return null;

  try {
    const parsed = new URL(clean);
    const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
    const pathname =
      parsed.pathname.length > 1 ? parsed.pathname.replace(/\/+$/, '') : parsed.pathname || '/';

    const params = new URLSearchParams(parsed.search);
    for (const key of Array.from(params.keys())) {
      const lower = key.toLowerCase();
      if (lower.startsWith('utm_') || TRACKING_QUERY_PARAMS.has(lower)) {
        params.delete(key);
      }
    }
    const sortedSearch = Array.from(params.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join('&');
    const searchPart = sortedSearch ? `?${sortedSearch}` : '';
    const hashPart = parsed.hash && parsed.hash !== '#' ? parsed.hash : '';

    return `${parsed.protocol.toLowerCase()}//${host}${pathname}${searchPart}${hashPart}`;
  } catch {
    return null;
  }
}

/**
 * Classifies whether a URL points directly to a PDF, brochure, or official notification document.
 */
export function isDocumentLikeUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    const pathname = parsed.pathname.toLowerCase();
    const full = `${pathname}${parsed.search.toLowerCase()}`;
    if (/\.(pdf|docx?|odt)(?:$|\?)/i.test(pathname)) return true;
    if (
      /\/(pdf|circulars?|notices?|notifications?|brochure|prospectus|guidelines|advertisement)\b/i.test(
        full,
      )
    ) {
      return true;
    }
    if (parsed.hostname.includes('drive.google.com') && full.includes('/file/')) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function isPdfUrl(rawUrl: string): boolean {
  try {
    const pathname = new URL(rawUrl).pathname.toLowerCase();
    return pathname.endsWith('.pdf') || pathname.includes('/pdf/');
  } catch {
    return false;
  }
}

function getShortOrganizationName(companyName: string): string {
  const words = companyName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  // Prefer recognizable acronym first word (e.g. "UIDAI Technology Centre" -> "UIDAI")
  if (words[0].length >= 2 && words[0] === words[0].toUpperCase() && /[A-Z]/.test(words[0])) {
    return words[0];
  }
  const twoWords = words.slice(0, 2).join(' ');
  return twoWords.length <= 18 ? twoWords : words[0].slice(0, 18);
}

/**
 * Derives a clear human-authored label for the verified source announcement button.
 */
export function deriveSourceButtonLabel(
  sourceName: string,
  sourceUrl: string,
  companyName: string,
): string {
  const { platform } = inferSourcePresentation(sourceName, sourceUrl, companyName);
  const lower = sourceName.trim().toLowerCase();
  const shortOrg = getShortOrganizationName(companyName);

  if (
    lower.includes('notification') ||
    lower.includes('circular') ||
    lower.includes('gazette') ||
    platform === 'Government Portal'
  ) {
    return 'Official Notification';
  }

  if (
    shortOrg &&
    shortOrg.length <= 16 &&
    (lower.includes('announcement') || lower.includes(shortOrg.toLowerCase()))
  ) {
    return `Official ${shortOrg} Announcement`;
  }

  if (platform === 'LinkedIn') return 'Original LinkedIn Post';
  if (platform === 'Instagram') return 'Original Instagram Post';
  if (platform === 'Telegram') return 'Original Telegram Announcement';

  return 'View Official Announcement';
}

/**
 * Removes raw embedded URLs and dangling link lead-ins from narrative copy so
 * descriptions and eligibility criteria read cleanly without raw URL clutter.
 */
export function sanitizeOpportunityText(rawText: string): string {
  if (!rawText) return '';

  let cleaned = rawText
    // Remove full standalone URL-reference sentences at boundaries or inside text
    .replace(
      /(?:^|[.!?]\s+)(?:Refer to|Check|See|Visit|View)\s+(?:the\s+)?(?:official\s+)?(?:programme\s+|program\s+)?(?:details|announcement|eligibility|application|notification|document|pdf|source)?\s*(?:link|url)\s*[:\-–—]?\s*https?:\/\/[^\s<>"')\]]+\.?/gi,
      (match) => (match.startsWith('.') || match.startsWith('!') || match.startsWith('?') ? match[0] : ''),
    )
    // Remove "Official details link: https://..." or "Details: https://..."
    .replace(
      /(?:Official\s+|Programme\s+|Program\s+|Eligibility\s+|Application\s+|Notification\s+|Announcement\s+)?(?:details|source|document|pdf|more\s+info|apply)?\s*(?:link|url)\s*[:\-–—]\s*https?:\/\/[^\s<>"')\]]+[.,;:!?]?/gi,
      '',
    )
    .replace(
      /\b(?:Details|Link|Source|URL|PDF|Notification)\s*[:\-–—]\s*https?:\/\/[^\s<>"')\]]+[.,;:!?]?/gi,
      '',
    )
    // Remove parenthesized or bracketed URLs: "(https://...)" or "[https://...]"
    .replace(/\s*\(\s*https?:\/\/[^\s)]+\s*\)/gi, '')
    .replace(/\s*\[\s*https?:\/\/[^\s\]]+\s*\]/gi, '')
    // Remove inline preposition + bare URL ("at https://...", "on https://...", "via https://...")
    .replace(/\s*\b(?:at|on|via|from)\b\s+https?:\/\/[^\s<>"')\]]+/gi, '')
    // Remove any remaining standalone URLs
    .replace(/https?:\/\/[^\s<>"')\]]+/gi, '')
    // Clean orphaned punctuation / empty parens / phrases left after removing URLs
    .replace(/\(\s*\)/g, '')
    .replace(/\[\s*\]/g, '')
    .replace(/\band\s+details\s+link\b/gi, 'and programme details')
    .replace(/\bdetails\s+link\b/gi, 'programme details')
    .replace(/\s+([.,;:!?])/g, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/:\s*(?=[.,;!?]|$)/g, '')
    .trim();

  // Drop dangling lead-ins with nothing meaningful remaining
  if (
    /^(?:refer\s+to|see|visit|check|view|apply(?:\s+online)?|more\s+details|official\s+(?:details|link|url|source)|(?:see|check|view)?\s*eligibility(?:\s+criteria)?|details)\s*[.,:;\-–—]*$/i.test(
      cleaned,
    )
  ) {
    return '';
  }

  return cleaned;
}

/**
 * Splits and sanitizes Role & Programme Overview paragraphs so raw URLs never appear inline.
 */
export function sanitizeOpportunityParagraphs(description: string): string[] {
  const paragraphs = description
    .split(/\n{2,}/)
    .map((block) =>
      block
        .split(/\r?\n/)
        .map((line) => sanitizeOpportunityText(line))
        .filter(Boolean)
        .join(' ')
        .trim(),
    )
    .filter(Boolean);

  return paragraphs.length > 0 ? paragraphs : ['Refer to the official source announcement for programme information.'];
}

/**
 * Builds one contextual, globally deduplicated link bundle and cleaned narrative sections
 * for an Active Opportunity detail view. Every distinct URL appears at most once across all slots.
 */
export function buildContextualOpportunityLinks(
  opportunity: ActiveOpportunity,
): ContextualOpportunityLinksBundle {
  const seenUrls = new Set<string>();

  const claimUrl = (rawUrl: string | null | undefined): string | null => {
    const clean = (rawUrl || '').trim();
    const key = normalizeUrlKey(clean);
    if (!key || seenUrls.has(key)) return null;
    seenUrls.add(key);
    return clean;
  };

  // 1. Primary Application CTA (highest priority)
  const claimedApplyUrl = claimUrl(opportunity.applicationUrl);
  const applyLink: ContextualOpportunityLink | null = claimedApplyUrl
    ? {
        category: 'application',
        label: 'Apply on Official Website',
        url: claimedApplyUrl,
        variant: 'primary',
      }
    : null;

  // 2. Verified Official Announcement / Source
  const claimedSourceUrl = claimUrl(opportunity.sourceUrl);
  const sourceLink: ContextualOpportunityLink | null = claimedSourceUrl
    ? {
        category: 'source',
        label: deriveSourceButtonLabel(
          opportunity.sourceName,
          claimedSourceUrl,
          opportunity.companyName,
        ),
        url: claimedSourceUrl,
        variant: 'secondary',
      }
    : null;

  // Collect candidate URLs embedded inside description & eligibility alongside explicit fields
  const descriptionEmbeddedUrls = extractHttpUrlsFromText(opportunity.description);
  const eligibilityEmbeddedUrls = extractHttpUrlsFromText(opportunity.eligibility);

  const explicitDocUrls = Array.isArray(opportunity.documentUrls)
    ? opportunity.documentUrls
    : [];

  // 3. Official Documents / PDFs (claim document URLs from explicit list and embedded PDF/notice links)
  const documentCandidateUrls: string[] = [
    ...explicitDocUrls,
    ...(opportunity.detailsUrl && isDocumentLikeUrl(opportunity.detailsUrl)
      ? [opportunity.detailsUrl]
      : []),
    ...(opportunity.eligibilityUrl && isDocumentLikeUrl(opportunity.eligibilityUrl)
      ? [opportunity.eligibilityUrl]
      : []),
    ...descriptionEmbeddedUrls.filter((u) => isDocumentLikeUrl(u)),
    ...eligibilityEmbeddedUrls.filter((u) => isDocumentLikeUrl(u)),
  ];

  const documentLinks: ContextualOpportunityLink[] = [];
  for (const candidate of documentCandidateUrls) {
    const claimed = claimUrl(candidate);
    if (!claimed) continue;
    const pdf = isPdfUrl(claimed);
    const baseLabel = pdf ? 'View Official PDF' : 'View Official Notification';
    documentLinks.push({
      category: 'documents',
      label: documentLinks.length > 0 ? `${baseLabel} (${documentLinks.length + 1})` : baseLabel,
      url: claimed,
      variant: 'subtle',
      isPdf: pdf,
    });
  }

  // 4. Official Programme Details (distinct detailsUrl or non-PDF URL from description)
  const detailsCandidateUrls: string[] = [
    ...(opportunity.detailsUrl && !isDocumentLikeUrl(opportunity.detailsUrl)
      ? [opportunity.detailsUrl]
      : []),
    ...descriptionEmbeddedUrls.filter((u) => !isDocumentLikeUrl(u)),
  ];

  const programmeDetailsLinks: ContextualOpportunityLink[] = [];
  for (const candidate of detailsCandidateUrls) {
    const claimed = claimUrl(candidate);
    if (!claimed) continue;
    programmeDetailsLinks.push({
      category: 'details',
      label:
        programmeDetailsLinks.length > 0
          ? `View Programme Details (${programmeDetailsLinks.length + 1})`
          : 'View Programme Details',
      url: claimed,
      variant: 'subtle',
    });
  }

  // 5. Eligibility Criteria Document / URL (distinct eligibilityUrl or non-PDF URL from eligibility)
  const eligibilityCandidateUrls: string[] = [
    ...(opportunity.eligibilityUrl && !isDocumentLikeUrl(opportunity.eligibilityUrl)
      ? [opportunity.eligibilityUrl]
      : []),
    ...eligibilityEmbeddedUrls.filter((u) => !isDocumentLikeUrl(u)),
  ];

  const eligibilityLinks: ContextualOpportunityLink[] = [];
  for (const candidate of eligibilityCandidateUrls) {
    const claimed = claimUrl(candidate);
    if (!claimed) continue;
    eligibilityLinks.push({
      category: 'eligibility',
      label:
        eligibilityLinks.length > 0
          ? `View Eligibility Criteria (${eligibilityLinks.length + 1})`
          : 'View Eligibility Criteria',
      url: claimed,
      variant: 'subtle',
    });
  }

  // 6. Official Organization Portal (optional, only if explicitly present & distinct)
  const claimedOrgUrl = claimUrl(opportunity.organizationUrl);
  const organizationLink: ContextualOpportunityLink | null = claimedOrgUrl
    ? {
        category: 'organization',
        label: 'Official Organization Careers Portal',
        url: claimedOrgUrl,
        variant: 'subtle',
      }
    : null;

  // Clean prose paragraphs & eligibility list items without duplicating raw URLs inline
  const cleanedDescriptionParagraphs = sanitizeOpportunityParagraphs(opportunity.description);
  const rawEligibilityItems = parseEligibilityItems(opportunity.eligibility);
  const cleanedEligibility = rawEligibilityItems
    .map((item) => sanitizeOpportunityText(item))
    .filter(Boolean);

  const cleanedEligibilityItems =
    cleanedEligibility.length > 0
      ? cleanedEligibility
      : [
          eligibilityLinks.length > 0
            ? 'Review the full eligibility requirements in the linked eligibility criteria.'
            : 'Refer to the official source announcement for complete eligibility criteria.',
        ];

  return {
    applyLink,
    sourceLink,
    programmeDetailsLinks,
    eligibilityLinks,
    documentLinks,
    organizationLink,
    cleanedDescriptionParagraphs,
    cleanedEligibilityItems,
  };
}
