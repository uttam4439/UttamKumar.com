import type { CareerCategory, Company, WorkMode } from '../types/company.ts';
import type { CategoryMatchRule, CategoryPageDefinition } from '../data/categoryPages.ts';
import { getCompanySlug } from './companySlug.ts';

export const SITE_ORIGIN = 'https://opportunityfinder.tech';
export const SITE_NAME = 'Opportunity Finder';
export const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/og-image.png`;
export const MIN_PUBLISHED_CATEGORY_SIZE = 10;

export type JsonLdNode = Record<string, unknown>;

export interface PageSeoSpec {
  title: string;
  description: string;
  canonicalPath: string;
  robots: string;
  ogType?: 'website' | 'article' | 'profile';
  ogImage?: string;
  ogImageAlt?: string;
  jsonLd?: JsonLdNode | JsonLdNode[];
}

/**
 * Collapses extra spaces and trims cleanly at word boundaries without cutting words mid-token.
 */
export function fitMetaText(raw: string, maxLength = 158): string {
  const clean = (raw || '').replace(/\s+/g, ' ').trim();
  if (!clean || clean.length <= maxLength) return clean;

  const sliced = clean.slice(0, maxLength - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const boundary = lastSpace > Math.floor(maxLength * 0.65) ? sliced.slice(0, lastSpace) : sliced;
  const normalized = boundary.replace(/[,:;.\-–—\s]+$/g, '');
  return `${normalized}.`;
}

/**
 * Compares two descriptive strings ignoring trailing punctuation and case to detect duplicates.
 */
export function isDuplicateSummary(a?: string, b?: string): boolean {
  const norm = (value?: string) =>
    (value || '')
      .toLowerCase()
      .replace(/[.!?\s]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  const na = norm(a);
  const nb = norm(b);
  return Boolean(na && nb && na === nb);
}

/**
 * Safely extracts hostname and official website root origin from an external careers URL.
 */
export function extractPortalHostInfo(careersUrl: string): {
  valid: boolean;
  hostname: string;
  origin: string;
  displayPath: string;
} {
  try {
    const parsed = new URL((careersUrl || '').trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { valid: false, hostname: '', origin: '', displayPath: '' };
    }
    const hostname = parsed.hostname.replace(/^www\./i, '');
    const cleanPath =
      parsed.pathname && parsed.pathname !== '/'
        ? parsed.pathname.replace(/\/+$/, '').slice(0, 28)
        : '';
    return {
      valid: Boolean(hostname),
      hostname,
      origin: `${parsed.protocol}//${parsed.hostname}`,
      displayPath: cleanPath ? `${hostname}${cleanPath}` : hostname,
    };
  } catch {
    return { valid: false, hostname: '', origin: '', displayPath: '' };
  }
}

/**
 * Determines whether a company profile has sufficient verified metadata to be indexed in search.
 */
export function shouldIndexCompany(company: Company): boolean {
  if (company.isSample) return false;
  if (!company.name?.trim() || !company.industry?.trim()) return false;
  const { valid } = extractPortalHostInfo(company.careersUrl);
  if (!valid) return false;
  const summary = (company.description || company.famousFor || '').trim();
  return summary.length >= 12;
}

/**
 * Matches a company record against a single category hub `matchRule`.
 */
export function matchesCategoryRule(
  company: Company,
  rule: CategoryMatchRule = {},
): boolean {
  const { categories, industries, workModes } = rule;
  if (
    categories?.length &&
    categories.some((entry) => company.categories.includes(entry as CareerCategory))
  ) {
    return true;
  }
  if (industries?.length && industries.includes(company.industry)) {
    return true;
  }
  if (
    workModes?.length &&
    workModes.some((mode) => company.workModes.includes(mode as WorkMode))
  ) {
    return true;
  }
  return false;
}

/**
 * Matches verified categories defined in categoryDefinitions.json for internal breadcrumb & hub linking.
 */
export function findMatchingCategoryHubs<
  TCat extends Pick<CategoryPageDefinition, 'slug' | 'name' | 'matchRule'>,
>(company: Company, categoryDefinitions: readonly TCat[]): TCat[] {
  return categoryDefinitions.filter((cat) => matchesCategoryRule(company, cat.matchRule));
}

/**
 * Strips repeated `<Name> —` prefixes, directory boilerplate (`Official corporate career portal`),
 * and vague marketing lead-ins (`World's largest...`), returning empty string when no useful description exists.
 */
export function extractConciseCompanyOverview(
  company: Pick<Company, 'name' | 'description' | 'famousFor'>,
): string {
  const raw = (company.description || company.famousFor || '').replace(/\s+/g, ' ').trim();
  if (!raw) return '';

  let cleaned = raw;
  const escapedName = (company.name || '')
    .trim()
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (escapedName) {
    cleaned = cleaned.replace(new RegExp(`^${escapedName}\\s*[—–\\-:]+\\s*`, 'i'), '');
  }

  cleaned = cleaned
    .replace(/\s*\.?\s*Official(?: corporate)? career portal\.?$/i, '')
    .replace(/^(?:World['’]s|India['’]s)\s+(?:largest|leading|#1|biggest)\s+/i, '')
    .replace(/^Revolutionary\s+/i, '')
    .replace(/^[.\s]+|[.\s]+$/g, '')
    .trim();

  if (cleaned.length < 8) return '';
  return `${cleaned.charAt(0).toUpperCase()}${cleaned.slice(1)}.`;
}

const BULK_BOILERPLATE_PREFIXES = [
  'builds modern enterprise software products, developer platforms and cloud-native applications',
  'operates financial services, digital payments, and institutional technology infrastructure',
  'delivers global technology consulting, software engineering and enterprise digital transformation solutions',
  'engineers advanced hardware, life sciences, industrial, and enterprise technology products globally',
  'builds artificial intelligence products, machine learning workflows and modern cloud software',
  'develops cloud cybersecurity platforms, identity defense tools and resilient enterprise infrastructure',
  'powers scalable data intelligence, real-time analytics and cloud engineering platforms',
];

const BULK_BOILERPLATE_FAMOUS_FOR = new Set([
  'cloud software platforms, product engineering and scalable digital solutions',
  'global financial services, fintech engineering and enterprise capital platforms',
  'enterprise consulting, digital engineering and cloud transformation services',
  'industrial engineering, r&d systems and global enterprise operations',
  'applied ai systems, intelligent automation and scalable software engineering',
  'enterprise cybersecurity, cloud threat protection and zero-trust software',
  'data engineering platforms, enterprise analytics and cloud infrastructure',
]);

/**
 * Detects whether a company description or famousFor carries one of the bulk generic templates
 * so SEO metadata generation avoids repeating boilerplate text across hundreds of pages.
 */
export function isBulkTemplatedSummary(
  company: Pick<Company, 'name' | 'description' | 'famousFor'>,
): boolean {
  const desc = (company.description || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const famous = (company.famousFor || '').toLowerCase().replace(/[.!\s]+$/g, '').trim();
  if (famous && BULK_BOILERPLATE_FAMOUS_FOR.has(famous)) {
    return true;
  }
  return BULK_BOILERPLATE_PREFIXES.some((prefix) => desc.includes(prefix));
}

function getAtsPortalLabel(hostname: string): string {
  const host = hostname.toLowerCase();
  if (host.includes('myworkdayjobs.com') || host.includes('workday.com')) return 'official Workday portal';
  if (host.includes('greenhouse.io')) return 'official Greenhouse portal';
  if (host.includes('lever.co')) return 'official Lever portal';
  if (host.includes('ashbyhq.com')) return 'official Ashby portal';
  if (host.includes('smartrecruiters.com')) return 'official SmartRecruiters portal';
  if (host.includes('icims.com')) return 'official iCIMS portal';
  if (host.includes('successfactors')) return 'official SAP SuccessFactors portal';
  if (host.includes('oraclecloud.com')) return 'official Oracle Careers portal';
  return '';
}

/**
 * Filters category hub links for a company profile down to genuinely relevant discipline/domain hubs,
 * omitting generic work-mode or overly broad duplicates.
 */
export function filterRelevantCategoryHubs<
  TCat extends Pick<CategoryPageDefinition, 'slug' | 'name' | 'matchRule'>,
>(company: Company, categoryDefinitions: readonly TCat[], maxCount = 5): TCat[] {
  const matchedByCategory = categoryDefinitions.filter((cat) => {
    const { categories } = cat.matchRule;
    return Boolean(
      categories?.length &&
        categories.some((entry) => company.categories.includes(entry as CareerCategory)),
    );
  });

  if (matchedByCategory.length > 0) {
    return matchedByCategory.slice(0, maxCount);
  }

  // Fallback to industry match when no primary discipline hub matched
  return categoryDefinitions
    .filter((cat) => Boolean(cat.matchRule.industries?.includes(company.industry)))
    .slice(0, maxCount);
}

export function buildBreadcrumbSchema(
  items: ReadonlyArray<{ name: string; path?: string }>,
): JsonLdNode {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => {
      const entry: Record<string, unknown> = {
        '@type': 'ListItem',
        position: idx + 1,
        name: item.name,
      };
      if (item.path) {
        entry.item = item.path.startsWith('http') ? item.path : `${SITE_ORIGIN}${item.path}`;
      }
      return entry;
    }),
  };
}

/**
 * Generates dynamic, high-CTR, strictly factual SEO metadata and structured data for any company page.
 */
export function buildCompanySeoData<
  TCat extends Pick<CategoryPageDefinition, 'slug' | 'name' | 'matchRule'>,
>(company: Company, categoryDefinitions: readonly TCat[] = []): PageSeoSpec {
  const slug = getCompanySlug(company);
  const canonicalPath = `/companies/${slug}`;
  const canonicalUrl = `${SITE_ORIGIN}${canonicalPath}`;
  const portal = extractPortalHostInfo(company.careersUrl);
  const matchedHubs = findMatchingCategoryHubs(company, categoryDefinitions);
  const primaryHub = matchedHubs[0];

  const mentionsInternships =
    company.categories.some((c) => c.toLowerCase().includes('intern')) ||
    /\bintern(ship|s)?\b/i.test(`${company.description} ${company.famousFor}`);

  let title: string;
  if (mentionsInternships && company.name.length <= 18) {
    title = `${company.name} Careers & Internships | ${SITE_NAME}`;
  } else if (company.name.length <= 24) {
    title = `${company.name} Careers & Official Portal | ${SITE_NAME}`;
  } else if (company.name.length <= 38) {
    title = `${company.name} Careers | ${SITE_NAME}`;
  } else {
    title = `${company.name} | ${SITE_NAME}`;
  }

  const topLocations = (company.locations || []).slice(0, 2).join(', ');
  const workModeHint = company.workModes.includes('Remote')
    ? 'Remote & official roles'
    : company.workModes.length > 0
      ? `${company.workModes.slice(0, 2).join('/')} roles`
      : 'official roles';

  const atsLabel = portal.hostname ? getAtsPortalLabel(portal.hostname) : '';
  const lead = portal.hostname
    ? atsLabel
      ? `Explore ${company.name} careers via its ${atsLabel} (${portal.hostname}).`
      : `Explore ${company.name} careers and apply directly via ${portal.hostname}.`
    : `Explore ${company.name} careers and official recruitment information on ${SITE_NAME}.`;

  let composedDesc = lead;
  const usesGenericTemplate = isBulkTemplatedSummary(company);
  const coreFocus = (company.famousFor || company.description || '')
    .replace(/[.!\s]+$/g, '')
    .trim();

  if (!usesGenericTemplate && coreFocus.length >= 12) {
    const normalizedFocus = `${coreFocus.charAt(0).toUpperCase()}${coreFocus.slice(1)}`;
    if (composedDesc.length + 1 + normalizedFocus.length + 1 <= 158) {
      composedDesc = `${composedDesc} ${normalizedFocus}.`;
    }
  } else {
    const specificCategories = (company.categories || [])
      .filter((cat) => cat !== 'Software Development')
      .slice(0, 2);
    const tracks =
      specificCategories.length > 0
        ? specificCategories.join(' & ')
        : company.categories[0] || company.industry;
    const verifiedNote = company.lastVerified
      ? ` Tracks ${tracks} (${company.industry}; verified ${company.lastVerified}).`
      : ` Tracks ${tracks} under ${company.industry}.`;
    if (composedDesc.length + verifiedNote.length <= 158) {
      composedDesc = `${composedDesc}${verifiedNote}`;
    } else {
      const compactTracks = ` Tracks ${tracks}.`;
      if (composedDesc.length + compactTracks.length <= 158) {
        composedDesc = `${composedDesc}${compactTracks}`;
      }
    }
  }

  const contextTag =
    topLocations && company.workModes.includes('Remote')
      ? `(${topLocations} · Remote)`
      : topLocations
        ? `(${topLocations})`
        : `(${workModeHint})`;

  if (composedDesc.length + 1 + contextTag.length <= 158) {
    composedDesc = `${composedDesc.slice(0, -1)} ${contextTag}.`;
  } else {
    const noFeeTail = 'Zero middleman fees.';
    if (composedDesc.length + 1 + noFeeTail.length <= 158) {
      composedDesc = `${composedDesc} ${noFeeTail}`;
    }
  }

  const description = fitMetaText(composedDesc, 158);

  const indexable = shouldIndexCompany(company);
  const robots = indexable ? 'index, follow' : 'noindex, follow';

  const breadcrumbItems: Array<{ name: string; path?: string }> = [
    { name: 'Home', path: '/' },
    { name: 'Companies', path: '/companies' },
  ];
  if (primaryHub) {
    breadcrumbItems.push({ name: primaryHub.name, path: `/categories/${primaryHub.slug}` });
  }
  breadcrumbItems.push({ name: company.name, path: canonicalPath });

  const cleanOrgDescription =
    extractConciseCompanyOverview(company) ||
    `${company.name} — ${company.industry}.`;

  const organizationNode: JsonLdNode = {
    '@type': 'Organization',
    '@id': `${canonicalUrl}#organization`,
    name: company.name,
    description: cleanOrgDescription,
    ...(portal.valid ? { url: portal.origin, sameAs: [company.careersUrl] } : {}),
  };

  const graph: JsonLdNode[] = [
    {
      '@type': 'WebPage',
      '@id': `${canonicalUrl}#webpage`,
      url: canonicalUrl,
      name: `${company.name}`,
      description,
      dateModified: company.lastVerified,
      isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
      about: { '@id': `${canonicalUrl}#organization` },
      breadcrumb: { '@id': `${canonicalUrl}#breadcrumb` },
    },
    organizationNode,
    {
      '@id': `${canonicalUrl}#breadcrumb`,
      ...buildBreadcrumbSchema(breadcrumbItems),
    },
  ];

  return {
    title,
    description,
    canonicalPath,
    robots,
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: `${company.name} Careers & Official Portal on ${SITE_NAME}`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': graph,
    },
  };
}

export function buildHomeSeoData(totalCompanies: number, totalCategories: number): PageSeoSpec {
  const title = `Opportunity Finder — Verified Company Career Portals | I Find, You Apply`;
  const description = fitMetaText(
    `I find opportunities, you just apply. Explore ${totalCompanies}+ verified company career pages across ${totalCategories} career categories and apply directly, zero fees.`,
    158,
  );

  return {
    title,
    description,
    canonicalPath: '/',
    robots: 'index, follow',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: `${SITE_NAME} — Verified Company Career Pages Directory`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Organization',
          '@id': `${SITE_ORIGIN}/#organization`,
          name: SITE_NAME,
          url: `${SITE_ORIGIN}/`,
          logo: `${SITE_ORIGIN}/og-image.png`,
          description:
            'Independent career discovery directory connecting job seekers directly with verified official company career pages.',
        },
        {
          '@type': 'WebSite',
          '@id': `${SITE_ORIGIN}/#website`,
          name: SITE_NAME,
          url: `${SITE_ORIGIN}/`,
          description,
          publisher: { '@id': `${SITE_ORIGIN}/#organization` },
          potentialAction: {
            '@type': 'SearchAction',
            target: `${SITE_ORIGIN}/companies?q={search_term_string}`,
            'query-input': 'required name=search_term_string',
          },
        },
      ],
    },
  };
}

export function buildCompaniesDirectorySeoData(
  companies: readonly Company[],
  hasQueryParams = false,
): PageSeoSpec {
  const total = companies.length;
  const title = `Verified Company Directory (${total}+ Employers) | ${SITE_NAME}`;
  const description = fitMetaText(
    `Search ${total} verified technology companies, startups, and global employers. Filter by category, country, state, or remote work mode and apply on official career pages.`,
    158,
  );

  const featuredSample = companies
    .filter((c) => !c.isSample)
    .slice(0, 16);

  return {
    title,
    description,
    canonicalPath: '/companies',
    robots: hasQueryParams ? 'noindex, follow' : 'index, follow',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: `Verified Company Directory — ${SITE_NAME}`,
    jsonLd: hasQueryParams
      ? undefined
      : {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'CollectionPage',
              '@id': `${SITE_ORIGIN}/companies#webpage`,
              url: `${SITE_ORIGIN}/companies`,
              name: title,
              description,
              isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
              breadcrumb: { '@id': `${SITE_ORIGIN}/companies#breadcrumb` },
              mainEntity: { '@id': `${SITE_ORIGIN}/companies#itemlist` },
            },
            {
              '@type': 'ItemList',
              '@id': `${SITE_ORIGIN}/companies#itemlist`,
              numberOfItems: total,
              itemListElement: featuredSample.map((c, idx) => ({
                '@type': 'ListItem',
                position: idx + 1,
                name: c.name,
                url: `${SITE_ORIGIN}/companies/${getCompanySlug(c)}`,
              })),
            },
            {
              '@id': `${SITE_ORIGIN}/companies#breadcrumb`,
              ...buildBreadcrumbSchema([
                { name: 'Home', path: '/' },
                { name: 'Companies', path: '/companies' },
              ]),
            },
          ],
        },
  };
}

export function buildCategoriesIndexSeoData(
  categories: ReadonlyArray<CategoryPageDefinition & { companyCount: number }>,
): PageSeoSpec {
  const title = `Career Categories Directory — Tech, Design & Internships | ${SITE_NAME}`;
  const description = fitMetaText(
    `Browse ${categories.length} curated career hubs including Software Development, Startups, Mobile Apps, Animation, UI/UX Design, Finance, Internships & Remote companies.`,
    158,
  );

  return {
    title,
    description,
    canonicalPath: '/categories',
    robots: 'index, follow',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: `Career Categories Directory — ${SITE_NAME}`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          '@id': `${SITE_ORIGIN}/categories#webpage`,
          url: `${SITE_ORIGIN}/categories`,
          name: title,
          description,
          isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
          breadcrumb: { '@id': `${SITE_ORIGIN}/categories#breadcrumb` },
          mainEntity: { '@id': `${SITE_ORIGIN}/categories#itemlist` },
        },
        {
          '@type': 'ItemList',
          '@id': `${SITE_ORIGIN}/categories#itemlist`,
          numberOfItems: categories.length,
          itemListElement: categories.map((cat, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: cat.name,
            url: `${SITE_ORIGIN}/categories/${cat.slug}`,
          })),
        },
        {
          '@id': `${SITE_ORIGIN}/categories#breadcrumb`,
          ...buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Categories', path: '/categories' },
          ]),
        },
      ],
    },
  };
}

export function buildCategoryLandingSeoData(
  category: CategoryPageDefinition,
  matchingCompanies: readonly Company[],
): PageSeoSpec {
  const canonicalPath = `/categories/${category.slug}`;
  const canonicalUrl = `${SITE_ORIGIN}${canonicalPath}`;
  const isPublished = matchingCompanies.length >= MIN_PUBLISHED_CATEGORY_SIZE;

  const title = category.seoTitle.includes('|')
    ? category.seoTitle
    : category.seoTitle.replace(/\s*—\s*Opportunity Finder$/i, ` | ${SITE_NAME}`);

  const description = fitMetaText(category.seoDescription, 158);
  const topSample = matchingCompanies.slice(0, 15);

  return {
    title,
    description,
    canonicalPath,
    robots: isPublished ? 'index, follow' : 'noindex, follow',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: `${category.name} — ${SITE_NAME}`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          '@id': `${canonicalUrl}#webpage`,
          url: canonicalUrl,
          name: category.h1,
          description,
          isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
          breadcrumb: { '@id': `${canonicalUrl}#breadcrumb` },
          mainEntity: { '@id': `${canonicalUrl}#itemlist` },
        },
        {
          '@type': 'ItemList',
          '@id': `${canonicalUrl}#itemlist`,
          numberOfItems: matchingCompanies.length,
          itemListElement: topSample.map((c, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: c.name,
            url: `${SITE_ORIGIN}/companies/${getCompanySlug(c)}`,
          })),
        },
        {
          '@id': `${canonicalUrl}#breadcrumb`,
          ...buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Categories', path: '/categories' },
            { name: category.name, path: canonicalPath },
          ]),
        },
      ],
    },
  };
}

export function buildStaticPageSeoData(params: {
  path: string;
  name: string;
  title: string;
  description: string;
  robots?: string;
}): PageSeoSpec {
  const cleanPath = params.path.startsWith('/') ? params.path : `/${params.path}`;
  const canonicalUrl = `${SITE_ORIGIN}${cleanPath}`;
  const description = fitMetaText(params.description, 158);

  return {
    title: params.title,
    description,
    canonicalPath: cleanPath,
    robots: params.robots ?? 'index, follow',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: `${params.name} — ${SITE_NAME}`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebPage',
          '@id': `${canonicalUrl}#webpage`,
          url: canonicalUrl,
          name: params.title,
          description,
          isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
          breadcrumb: { '@id': `${canonicalUrl}#breadcrumb` },
        },
        {
          '@id': `${canonicalUrl}#breadcrumb`,
          ...buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: params.name, path: cleanPath },
          ]),
        },
      ],
    },
  };
}

export interface VerifiedOpportunityIndexItem {
  id: string;
  slug: string;
  title: string;
  companyName: string;
}

/**
 * Generates CollectionPage + ItemList metadata for /jobs (no JobPosting markup on index pages).
 */
export function buildVerifiedJobsIndexSeoData(params: {
  opportunities: VerifiedOpportunityIndexItem[];
  title?: string;
  description?: string;
  hasQueryParams?: boolean;
}): PageSeoSpec {
  const canonicalUrl = `${SITE_ORIGIN}/jobs`;
  const title = params.title || `Verified Active Jobs & Internships Directory | ${SITE_NAME}`;
  const description = fitMetaText(
    params.description ||
      `Browse ${params.opportunities.length} verified active jobs and internships from official company ATS portals and corporate career pages with zero application fees.`,
    158,
  );
  const topSample = params.opportunities.slice(0, 15);

  return {
    title,
    description,
    canonicalPath: '/jobs',
    robots: params.hasQueryParams ? 'noindex, follow' : 'index, follow',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: `Verified Active Openings — ${SITE_NAME}`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          '@id': `${canonicalUrl}#webpage`,
          url: canonicalUrl,
          name: title,
          description,
          isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
          mainEntity: { '@id': `${canonicalUrl}#itemlist` },
          breadcrumb: { '@id': `${canonicalUrl}#breadcrumb` },
        },
        {
          '@type': 'ItemList',
          '@id': `${canonicalUrl}#itemlist`,
          numberOfItems: params.opportunities.length,
          itemListElement: topSample.map((opp, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: `${opp.title} at ${opp.companyName}`,
            url: `${SITE_ORIGIN}/opportunities/${opp.slug}`,
          })),
        },
        {
          '@id': `${canonicalUrl}#breadcrumb`,
          ...buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Verified Jobs', path: '/jobs' },
          ]),
        },
      ],
    },
  };
}

