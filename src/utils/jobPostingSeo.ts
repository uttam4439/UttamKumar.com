import { FEATURE_FLAGS } from '../config/features.ts';
import type { Company } from '../types/company.ts';
import type { CategoryPageDefinition } from '../data/categoryPages.ts';
import { getCompanySlug } from './companySlug.ts';
import { isValidHttpUrl } from './jobValidation.ts';
import {
  buildBreadcrumbSchema,
  DEFAULT_OG_IMAGE,
  fitMetaText,
  SITE_NAME,
  SITE_ORIGIN,
  type JsonLdNode,
  type PageSeoSpec,
} from './seoMetadata.ts';

export interface VerifiedOpportunityVerificationEvidence {
  http_status?: number;
  source_type?: string;
  has_apply_signal?: boolean;
  title_word_matches?: number;
  [key: string]: unknown;
}

export interface VerifiedOpportunityEntry {
  id: string;
  slug: string;
  companyId: string;
  companyName: string;
  companySlug?: string;
  companyLogoUrl?: string;
  companyIndustry?: string;
  companyCareersUrl?: string;
  careerSourceId?: string | null;
  atsJobId?: string | null;
  title: string;
  description: string;
  jobCategory?: string | null;
  domain?: string | null;
  specialization?: string | null;
  requiredSkills: string[];
  preferredSkills: string[];
  experienceLevel?: string | null;
  minExperienceYears?: number | null;
  maxExperienceYears?: number | null;
  experienceRaw?: string | null;
  opportunityType?: string | null;
  employmentType?: string | null;
  locationRaw?: string | null;
  country?: string | null;
  state?: string | null;
  city?: string | null;
  workMode?: string | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  stipendAmount?: number | null;
  currency?: string | null;
  compensationRaw?: string | null;
  applicationDeadline?: string | null;
  postingDate?: string | null;
  originalSourceUrl: string;
  officialApplicationUrl: string;
  sourceType: string;
  verificationStatus: 'VERIFIED' | 'NEEDS_RECHECK' | 'UNVERIFIED';
  verificationSummary?: string | null;
  verificationEvidence?: VerifiedOpportunityVerificationEvidence | null;
  isActive: boolean;
  lastDiscoveredAt?: string | null;
  lastVerifiedAt?: string | null;
}

const COUNTRY_TO_ISO: Array<{ pattern: RegExp; code: string; name: string }> = [
  { pattern: /\b(?:india|bengaluru|bangalore|mumbai|delhi|hyderabad|chennai|pune|gurugram|gurgaon|noida|kolkata)\b/i, code: 'IN', name: 'India' },
  { pattern: /\b(?:united states|usa|u\.s\.a\.|u\.s\.|san francisco|new york|nyc|seattle|austin|boston|chicago|california|washington)\b/i, code: 'US', name: 'United States' },
  { pattern: /\b(?:united kingdom|uk|u\.k\.|london|manchester|england)\b/i, code: 'GB', name: 'United Kingdom' },
  { pattern: /\b(?:ireland|dublin)\b/i, code: 'IE', name: 'Ireland' },
  { pattern: /\b(?:canada|toronto|vancouver|montreal|waterloo)\b/i, code: 'CA', name: 'Canada' },
  { pattern: /\b(?:germany|berlin|munich|frankfurt|hamburg)\b/i, code: 'DE', name: 'Germany' },
  { pattern: /\b(?:singapore)\b/i, code: 'SG', name: 'Singapore' },
  { pattern: /\b(?:australia|sydney|melbourne)\b/i, code: 'AU', name: 'Australia' },
  { pattern: /\b(?:malaysia|kuala lumpur)\b/i, code: 'MY', name: 'Malaysia' },
  { pattern: /\b(?:spain|barcelona|madrid)\b/i, code: 'ES', name: 'Spain' },
  { pattern: /\b(?:france|paris)\b/i, code: 'FR', name: 'France' },
  { pattern: /\b(?:netherlands|amsterdam)\b/i, code: 'NL', name: 'Netherlands' },
  { pattern: /\b(?:luxembourg)\b/i, code: 'LU', name: 'Luxembourg' },
  { pattern: /\b(?:japan|tokyo)\b/i, code: 'JP', name: 'Japan' },
  { pattern: /\b(?:brazil|sao paulo|são paulo)\b/i, code: 'BR', name: 'Brazil' },
  { pattern: /\b(?:mexico|mexico city)\b/i, code: 'MX', name: 'Mexico' },
  { pattern: /\b(?:sweden|stockholm)\b/i, code: 'SE', name: 'Sweden' },
  { pattern: /\b(?:poland|warsaw|krakow)\b/i, code: 'PL', name: 'Poland' },
  { pattern: /\b(?:united arab emirates|uae|dubai|abu dhabi)\b/i, code: 'AE', name: 'United Arab Emirates' },
];

export function resolveVerifiedCountryForSchema(
  opp: Pick<VerifiedOpportunityEntry, 'country' | 'city' | 'state' | 'locationRaw'>,
): { code: string; name: string } | null {
  const haystack = [opp.country, opp.city, opp.state, opp.locationRaw]
    .filter(Boolean)
    .join(' ');
  if (!haystack.trim()) return null;

  for (const rule of COUNTRY_TO_ISO) {
    if (rule.pattern.test(haystack)) {
      return { code: rule.code, name: rule.name };
    }
  }
  return null;
}

export function isOpportunityExpired(
  opp: Pick<VerifiedOpportunityEntry, 'applicationDeadline'>,
  referenceTimeMs = Date.now(),
): boolean {
  if (!opp.applicationDeadline) return false;
  const deadlineMs = Date.parse(opp.applicationDeadline);
  return Number.isFinite(deadlineMs) && deadlineMs <= referenceTimeMs;
}

export function isOpportunityEligibleForPublicPage(
  opp: Pick<
    VerifiedOpportunityEntry,
    'verificationStatus' | 'isActive' | 'officialApplicationUrl' | 'applicationDeadline' | 'title' | 'companyName'
  >,
  referenceTimeMs = Date.now(),
): boolean {
  if (opp.verificationStatus !== 'VERIFIED') return false;
  if (!opp.isActive) return false;
  if (isOpportunityExpired(opp, referenceTimeMs)) return false;
  if (!opp.title?.trim() || !opp.companyName?.trim()) return false;
  if (!isValidHttpUrl(opp.officialApplicationUrl)) return false;
  return true;
}

/**
 * Checks strict eligibility for Google `JobPosting` structured data.
 * Never fabricates `datePosted`, `validThrough`, `addressCountry`, or salary fields.
 */
export function isOpportunityEligibleForJobPostingSchema(
  opp: VerifiedOpportunityEntry,
  referenceTimeMs = Date.now(),
): boolean {
  if (!isOpportunityEligibleForPublicPage(opp, referenceTimeMs)) return false;
  if (!opp.postingDate || !Number.isFinite(Date.parse(opp.postingDate))) return false;
  if ((opp.description || '').trim().length < 120) return false;

  const countryInfo = resolveVerifiedCountryForSchema(opp);
  return Boolean(countryInfo);
}

export function resolveEmploymentTypeForSchema(
  opp: Pick<VerifiedOpportunityEntry, 'opportunityType' | 'employmentType' | 'title'>,
): string {
  const combined = `${opp.opportunityType || ''} ${opp.employmentType || ''} ${opp.title || ''}`.toLowerCase();
  if (/\b(?:intern|internship|co-op|trainee)\b/.test(combined)) return 'INTERN';
  if (/\bpart[- ]?time\b/.test(combined)) return 'PART_TIME';
  if (/\b(?:contract|contractor|freelance)\b/.test(combined)) return 'CONTRACTOR';
  return 'FULL_TIME';
}

export function formatIsoDateForSchema(rawDate: string | null | undefined): string | null {
  if (!rawDate) return null;
  const ms = Date.parse(rawDate);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms).toISOString();
}

export function formatSourceTypeLabel(sourceType: string | null | undefined): string {
  const s = (sourceType || '').toLowerCase();
  if (s === 'greenhouse_api') return 'Official Greenhouse ATS API';
  if (s === 'ashby_api') return 'Official Ashby ATS API';
  if (s === 'lever_api') return 'Official Lever ATS API';
  if (s === 'smartrecruiters_api') return 'Official SmartRecruiters API';
  if (s === 'workday_api') return 'Official Workday Career Portal';
  if (s === 'jsonld_career_page') return 'Official Company JSON-LD Career Page';
  return 'Official Company Career Portal';
}

export function resolveOpportunitySlugPath(opp: Pick<VerifiedOpportunityEntry, 'slug'>): string {
  return `/opportunities/${opp.slug}`;
}

export function findPrimaryCategoryHubForOpportunity<
  TCat extends Pick<CategoryPageDefinition, 'slug' | 'name' | 'matchRule'>,
>(
  opp: Pick<VerifiedOpportunityEntry, 'jobCategory' | 'domain' | 'requiredSkills' | 'opportunityType' | 'title'>,
  categoryDefinitions: readonly TCat[],
): TCat | undefined {
  const titleAndSkills = `${opp.title} ${opp.jobCategory || ''} ${opp.domain || ''} ${opp.requiredSkills.join(' ')}`.toLowerCase();

  if (opp.opportunityType === 'Internship' || /\bintern\b/.test(titleAndSkills)) {
    const internHub = categoryDefinitions.find((c) => c.slug === 'internships');
    if (internHub) return internHub;
  }
  if (/\bjava\b(?!script)/.test(titleAndSkills) || opp.jobCategory === 'Backend Development') {
    const javaHub = categoryDefinitions.find((c) => c.slug === 'java-developer');
    if (javaHub) return javaHub;
  }
  if (opp.jobCategory === 'Artificial Intelligence & Machine Learning' || /\b(?:machine learning|llm|ai)\b/.test(titleAndSkills)) {
    const aiHub = categoryDefinitions.find((c) => c.slug === 'ai-machine-learning');
    if (aiHub) return aiHub;
  }
  if (opp.jobCategory === 'UI/UX Design' || /\bfigma|ui\/ux|product design\b/.test(titleAndSkills)) {
    const designHub = categoryDefinitions.find((c) => c.slug === 'design');
    if (designHub) return designHub;
  }
  if (opp.jobCategory === 'Frontend Development' || /\breact\b|front[- ]?end/.test(titleAndSkills)) {
    const webHub = categoryDefinitions.find((c) => c.slug === 'web-development');
    if (webHub) return webHub;
  }
  if (opp.jobCategory === 'Cloud & DevOps') {
    const cloudHub = categoryDefinitions.find((c) => c.slug === 'cloud-devops');
    if (cloudHub) return cloudHub;
  }
  if (opp.jobCategory === 'Cybersecurity') {
    const secHub = categoryDefinitions.find((c) => c.slug === 'cybersecurity');
    if (secHub) return secHub;
  }
  if (opp.jobCategory === 'Data Science & Analytics') {
    const dataHub = categoryDefinitions.find((c) => c.slug === 'data-science');
    if (dataHub) return dataHub;
  }
  return categoryDefinitions.find((c) => c.slug === 'software-companies');
}

export function buildJobPostingJsonLd(
  opp: VerifiedOpportunityEntry,
  company?: Company,
  referenceTimeMs = Date.now(),
): JsonLdNode | null {
  if (!isOpportunityEligibleForJobPostingSchema(opp, referenceTimeMs)) {
    return null;
  }

  const countryInfo = resolveVerifiedCountryForSchema(opp)!;
  const datePosted = formatIsoDateForSchema(opp.postingDate)!;
  const validThrough = formatIsoDateForSchema(opp.applicationDeadline);
  const companySlug = company ? getCompanySlug(company) : opp.companySlug;
  const orgUrl =
    company?.careersUrl || opp.companyCareersUrl || opp.originalSourceUrl || opp.officialApplicationUrl;

  const hiringOrganization: JsonLdNode = {
    '@type': 'Organization',
    name: opp.companyName,
    sameAs: orgUrl,
    ...(companySlug ? { url: `${SITE_ORIGIN}/companies/${companySlug}` } : {}),
  };

  const canonicalUrl = `${SITE_ORIGIN}${resolveOpportunitySlugPath(opp)}`;
  const isRemote = (opp.workMode || '').toLowerCase() === 'remote';

  const address: JsonLdNode = {
    '@type': 'PostalAddress',
    ...(opp.city ? { addressLocality: opp.city } : {}),
    ...(opp.state ? { addressRegion: opp.state } : {}),
    addressCountry: countryInfo.code,
  };

  const jobPosting: JsonLdNode = {
    '@type': 'JobPosting',
    '@id': `${canonicalUrl}#jobposting`,
    url: canonicalUrl,
    title: opp.title,
    description: opp.description,
    identifier: {
      '@type': 'PropertyValue',
      name: opp.companyName,
      value: opp.atsJobId || opp.id,
    },
    datePosted,
    ...(validThrough ? { validThrough } : {}),
    employmentType: resolveEmploymentTypeForSchema(opp),
    hiringOrganization,
    directApply: true,
    ...(isRemote
      ? {
          jobLocationType: 'TELECOMMUTE',
          applicantLocationRequirements: {
            '@type': 'Country',
            name: countryInfo.name,
          },
          ...(opp.city
            ? {
                jobLocation: {
                  '@type': 'Place',
                  address,
                },
              }
            : {}),
        }
      : {
          jobLocation: {
            '@type': 'Place',
            address,
          },
        }),
  };

  const salaryValue = opp.salaryMin ?? opp.salaryMax ?? opp.stipendAmount;
  if (salaryValue && salaryValue > 0 && opp.currency) {
    jobPosting.baseSalary = {
      '@type': 'MonetaryAmount',
      currency: opp.currency,
      value: {
        '@type': 'QuantitativeValue',
        ...(opp.salaryMin != null ? { minValue: opp.salaryMin } : {}),
        ...(opp.salaryMax != null ? { maxValue: opp.salaryMax } : {}),
        ...(opp.stipendAmount != null && opp.salaryMin == null ? { value: opp.stipendAmount } : {}),
        unitText: opp.stipendAmount != null && opp.salaryMin == null ? 'MONTH' : 'YEAR',
      },
    };
  }

  return jobPosting;
}

export function buildOpportunityPageSeoData(
  opp: VerifiedOpportunityEntry | undefined,
  company?: Company,
  primaryHub?: Pick<CategoryPageDefinition, 'slug' | 'name' | 'matchRule'>,
  referenceTimeMs = Date.now(),
): PageSeoSpec {
  if (!opp) {
    return {
      title: `Verified Opportunity Not Found | ${SITE_NAME}`,
      description: 'The requested verified career opportunity could not be found.',
      canonicalPath: FEATURE_FLAGS.PUBLIC_JOBS_PAGE ? '/jobs' : '/companies',
      robots: 'noindex, follow',
    };
  }

  const canonicalPath = resolveOpportunitySlugPath(opp);
  const canonicalUrl = `${SITE_ORIGIN}${canonicalPath}`;
  const isActiveEligible = isOpportunityEligibleForPublicPage(opp, referenceTimeMs);

  if (!isActiveEligible) {
    return {
      title: `${opp.title} at ${opp.companyName} (Closed / Unverified) | ${SITE_NAME}`,
      description: `This ${opp.title} listing at ${opp.companyName} is closed, expired, or awaiting re-verification. Visit ${opp.companyName} on ${SITE_NAME} for official career links.`,
      canonicalPath,
      robots: 'noindex, follow',
      ogType: 'article',
      ogImage: DEFAULT_OG_IMAGE,
      ogImageAlt: `${opp.title} at ${opp.companyName}`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebPage',
            '@id': `${canonicalUrl}#webpage`,
            url: canonicalUrl,
            name: `${opp.title} at ${opp.companyName}`,
          },
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            ...(FEATURE_FLAGS.PUBLIC_JOBS_PAGE ? [{ name: 'Jobs', path: '/jobs' }] : []),
            { name: opp.companyName, path: company ? `/companies/${getCompanySlug(company)}` : '/companies' },
            { name: opp.title, path: canonicalPath },
          ]),
        ],
      },
    };
  }

  const locLabel = opp.locationRaw || [opp.city, opp.country].filter(Boolean).join(', ') || 'Official Portal';
  const workModePart = opp.workMode ? ` · ${opp.workMode}` : '';
  const title = fitMetaText(`${opp.title} at ${opp.companyName} | ${SITE_NAME}`, 68).replace(/\.$/, '');
  const description = fitMetaText(
    `${opp.title} at ${opp.companyName} (${locLabel}${workModePart}). Official career portal link & CareerGuard source verification.`,
    158,
  );

  const breadcrumbItems: Array<{ name: string; path?: string }> = [
    { name: 'Home', path: '/' },
    FEATURE_FLAGS.PUBLIC_JOBS_PAGE
      ? { name: 'Jobs', path: '/jobs' }
      : { name: 'Companies', path: '/companies' },
  ];
  if (primaryHub) {
    breadcrumbItems.push({ name: primaryHub.name, path: `/categories/${primaryHub.slug}` });
  }
  breadcrumbItems.push({ name: opp.title, path: canonicalPath });

  const graph: JsonLdNode[] = [
    {
      '@type': 'WebPage',
      '@id': `${canonicalUrl}#webpage`,
      url: canonicalUrl,
      name: `${opp.title} at ${opp.companyName}`,
      description,
      ...(opp.lastVerifiedAt ? { dateModified: opp.lastVerifiedAt } : {}),
      isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
      breadcrumb: { '@id': `${canonicalUrl}#breadcrumb` },
    },
    {
      '@id': `${canonicalUrl}#breadcrumb`,
      ...buildBreadcrumbSchema(breadcrumbItems),
    },
  ];

  const jobPostingNode = buildJobPostingJsonLd(opp, company, referenceTimeMs);
  if (jobPostingNode) {
    graph.push(jobPostingNode);
  }

  return {
    title,
    description,
    canonicalPath,
    robots: 'index, follow',
    ogType: 'article',
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: `${opp.title} at ${opp.companyName} — ${SITE_NAME}`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': graph,
    },
  };
}

export interface IndexingNotificationItem {
  url: string;
  type: 'URL_UPDATED' | 'URL_DELETED';
  fingerprint: string | null;
}

/**
 * Computes Google Indexing API notifications restricted strictly to
 * individual `/opportunities/*` detail pages carrying valid `JobPosting` schema.
 */
export function buildJobPostingIndexingPlan(
  opportunities: readonly VerifiedOpportunityEntry[],
  previousPublishedMap: Record<string, string> = {},
  referenceTimeMs = Date.now(),
): {
  eligibleUrls: Map<string, string>;
  notifications: IndexingNotificationItem[];
} {
  const eligibleUrls = new Map<string, string>();
  const notifications: IndexingNotificationItem[] = [];

  for (const opp of opportunities) {
    if (!isOpportunityEligibleForJobPostingSchema(opp, referenceTimeMs)) continue;
    const relPath = resolveOpportunitySlugPath(opp);
    if (!relPath.startsWith('/opportunities/')) continue;
    const fullUrl = `${SITE_ORIGIN}${relPath}`;
    const fingerprint = `${opp.lastVerifiedAt || opp.postingDate || ''}:${opp.applicationDeadline || ''}:${opp.title}`;
    eligibleUrls.set(fullUrl, fingerprint);

    if (previousPublishedMap[fullUrl] !== fingerprint) {
      notifications.push({ url: fullUrl, type: 'URL_UPDATED', fingerprint });
    }
  }

  for (const prevUrl of Object.keys(previousPublishedMap)) {
    if (!prevUrl.startsWith(`${SITE_ORIGIN}/opportunities/`)) continue;
    if (!eligibleUrls.has(prevUrl)) {
      const matched = opportunities.find(
        (o) => `${SITE_ORIGIN}${resolveOpportunitySlugPath(o)}` === prevUrl,
      );
      if (!matched || !isOpportunityEligibleForPublicPage(matched, referenceTimeMs)) {
        notifications.push({ url: prevUrl, type: 'URL_DELETED', fingerprint: null });
      }
    }
  }

  return { eligibleUrls, notifications };
}

/**
 * Canonical category/domain matcher for individual verified opportunities, shared across
 * CategoryLanding pages and the static prerender script.
 */
export function matchesOpportunityCategory(
  opp: VerifiedOpportunityEntry,
  definition: Pick<CategoryPageDefinition, 'slug' | 'matchRule'>,
): boolean {
  const titleLow = (opp.title || '').toLowerCase();
  const catLow = (opp.jobCategory || '').toLowerCase();
  const domLow = (opp.domain || '').toLowerCase();
  const skillSet = new Set((opp.requiredSkills || []).map((s) => s.toLowerCase()));
  const slug = definition.slug;
  const { categories = [], industries = [], workModes = [], skills = [] } =
    definition.matchRule || {};

  if (slug === 'internships' || categories.includes('Internships')) {
    return opp.opportunityType === 'Internship' || /\bintern\b/.test(titleLow);
  }

  if (slug === 'fresher-opportunities') {
    return (
      opp.experienceLevel === 'Fresher / Entry-level' ||
      opp.experienceLevel === 'Intern' ||
      opp.opportunityType === 'Graduate / Fresher' ||
      (opp.minExperienceYears != null && opp.minExperienceYears <= 1)
    );
  }

  if (slug === 'remote-opportunities' || workModes.includes('Remote')) {
    return (opp.workMode || '').toLowerCase() === 'remote';
  }

  if (slug === 'java-developer') {
    return (
      skillSet.has('java') ||
      /\bjava\b(?!script)/i.test(titleLow) ||
      /\bjava\b(?!script)/i.test(opp.description || '')
    );
  }

  if (slug === 'mobile-development') {
    return (
      skillSet.has('ios') ||
      skillSet.has('swift') ||
      skillSet.has('android') ||
      skillSet.has('kotlin') ||
      skillSet.has('react native') ||
      skillSet.has('flutter') ||
      ['mobile application development', 'ios development', 'android development'].includes(catLow) ||
      /\b(ios|android|mobile|swift|kotlin)\b/i.test(titleLow)
    );
  }

  if (slug === 'web-development') {
    return (
      skillSet.has('react') ||
      skillSet.has('next.js') ||
      ['web development', 'frontend development'].includes(catLow) ||
      /\b(front[- ]?end|web engineer|react)\b/i.test(titleLow)
    );
  }

  if (slug === 'ai-machine-learning') {
    return (
      catLow === 'artificial intelligence & machine learning' ||
      skillSet.has('ai') ||
      skillSet.has('machine learning') ||
      skillSet.has('llm') ||
      /\b(ai\b|ml\b|machine learning|llm|deep learning)\b/i.test(titleLow)
    );
  }

  if (slug === 'data-science') {
    return (
      catLow === 'data science & analytics' ||
      /\b(data analy|analytics|data scien|bi analyst)\b/i.test(titleLow)
    );
  }

  if (slug === 'design') {
    return (
      catLow === 'ui/ux design' ||
      catLow === 'graphic design' ||
      skillSet.has('figma') ||
      /\b(design|ui\/ux|ux)\b/i.test(titleLow)
    );
  }

  if (skills.some((sk) => skillSet.has(sk.toLowerCase()))) {
    return true;
  }

  if (categories.some((c) => c.toLowerCase() === catLow || c.toLowerCase() === domLow)) {
    return true;
  }

  if (
    industries.length > 0 &&
    (industries.includes(opp.companyIndustry || '') || industries.includes(opp.domain || ''))
  ) {
    return true;
  }

  return false;
}
