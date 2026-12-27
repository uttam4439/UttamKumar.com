import type { Company } from '../types/company.ts';

export const RESERVED_COMPANY_SLUGS = new Set([
  'all',
  'new',
  'search',
  'filter',
  'categories',
  'category',
  'companies',
  'index',
  'sitemap',
  'robots',
  'feed',
  'api',
]);

const LEGACY_ID_PATTERN = /^comp-\d+$/i;
const VALID_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type CompanyWithSlug<T extends Pick<Company, 'id' | 'name'> = Company> = T & {
  slug: string;
};

/**
 * Converts an arbitrary company name into a clean lowercase URL slug.
 * Preserves letters/numbers cleanly across Unicode diacritics, apostrophes, and ampersands.
 */
export function slugifyCompanyName(rawName: string): string {
  const normalized = (rawName || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’\u2018\u2019`]/g, '')
    .replace(/&/g, ' and ')
    .replace(/\+/g, ' ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');

  if (!normalized || LEGACY_ID_PATTERN.test(normalized)) {
    return 'company';
  }

  return RESERVED_COMPANY_SLUGS.has(normalized) ? `${normalized}-company` : normalized;
}

/**
 * Checks whether an existing slug string is clean, canonical, non-reserved, and not a legacy ID.
 */
export function isValidCompanySlug(slug: string | undefined | null): slug is string {
  if (!slug || typeof slug !== 'string') return false;
  const trimmed = slug.trim();
  if (!VALID_SLUG_PATTERN.test(trimmed)) return false;
  if (RESERVED_COMPANY_SLUGS.has(trimmed)) return false;
  if (LEGACY_ID_PATTERN.test(trimmed)) return false;
  return true;
}

/**
 * Assigns deterministic, globally unique URL slugs to every company in order.
 * Preserves valid persisted slugs when unique; resolves duplicates with clean suffixes (-2, -3, ...).
 */
export function assignUniqueCompanySlugs<
  T extends Pick<Company, 'id' | 'name'> & { slug?: string },
>(companies: readonly T[]): CompanyWithSlug<T>[] {
  const usedSlugs = new Set<string>();

  return companies.map((company) => {
    const baseCandidate = isValidCompanySlug(company.slug)
      ? company.slug.trim()
      : slugifyCompanyName(company.name);

    let candidate = baseCandidate;
    if (usedSlugs.has(candidate)) {
      let suffix = 2;
      while (usedSlugs.has(`${baseCandidate}-${suffix}`)) {
        suffix += 1;
      }
      candidate = `${baseCandidate}-${suffix}`;
    }

    usedSlugs.add(candidate);
    if (company.slug === candidate) {
      return company as CompanyWithSlug<T>;
    }
    return { ...company, slug: candidate };
  });
}

/**
 * Builds fast lookup maps for slugs and legacy IDs alongside resolved company records.
 */
export function buildCompanyLookup<
  T extends Pick<Company, 'id' | 'name'> & { slug?: string },
>(companies: readonly T[]): {
  resolved: CompanyWithSlug<T>[];
  bySlug: Map<string, CompanyWithSlug<T>>;
  byId: Map<string, CompanyWithSlug<T>>;
} {
  const resolved = assignUniqueCompanySlugs(companies);
  const bySlug = new Map<string, CompanyWithSlug<T>>();
  const byId = new Map<string, CompanyWithSlug<T>>();

  for (const company of resolved) {
    bySlug.set(company.slug.toLowerCase(), company);
    byId.set(company.id.trim().toLowerCase(), company);
  }

  return { resolved, bySlug, byId };
}

/**
 * Returns the canonical URL slug for a company record.
 */
export function getCompanySlug(
  company: Pick<Company, 'id' | 'name'> & { slug?: string },
): string {
  return isValidCompanySlug(company.slug) ? company.slug.trim() : slugifyCompanyName(company.name);
}

/**
 * Returns the canonical relative path for a company profile page.
 */
export function getCompanyPath(
  company: Pick<Company, 'id' | 'name'> & { slug?: string },
): string {
  return `/companies/${getCompanySlug(company)}`;
}

export interface CompanyRouteResolution<T extends Pick<Company, 'id' | 'name'>> {
  company: CompanyWithSlug<T> | undefined;
  matchedBy: 'slug' | 'id' | null;
  needsRedirect: boolean;
}

/**
 * Resolves a route segment (`/companies/:slug`) supporting canonical slugs, mixed-case slugs,
 * and legacy `COMP-XXX` IDs for non-breaking permanent redirects.
 */
export function resolveCompanyParam<
  T extends Pick<Company, 'id' | 'name'> & { slug?: string },
>(companies: readonly T[], rawParam?: string): CompanyRouteResolution<T> {
  if (!rawParam) {
    return { company: undefined, matchedBy: null, needsRedirect: false };
  }

  const trimmed = rawParam.trim();
  if (!trimmed) {
    return { company: undefined, matchedBy: null, needsRedirect: false };
  }

  const { bySlug, byId } = buildCompanyLookup(companies);
  const normalized = trimmed.toLowerCase();

  const slugMatch = bySlug.get(normalized);
  if (slugMatch) {
    return {
      company: slugMatch,
      matchedBy: 'slug',
      needsRedirect: trimmed !== slugMatch.slug,
    };
  }

  const idMatch = byId.get(normalized);
  if (idMatch) {
    return {
      company: idMatch,
      matchedBy: 'id',
      needsRedirect: true,
    };
  }

  // Also resolve database-suffixed slugs like "sarvam-ai-comp-596" to canonical "/companies/sarvam-ai"
  const suffixedIdMatch = normalized.match(/-(comp-\d+)$/i);
  if (suffixedIdMatch) {
    const recovered = byId.get(suffixedIdMatch[1].toLowerCase());
    if (recovered) {
      return {
        company: recovered,
        matchedBy: 'id',
        needsRedirect: true,
      };
    }
  }

  return { company: undefined, matchedBy: null, needsRedirect: false };
}
