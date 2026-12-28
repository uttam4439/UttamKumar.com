import { describe, expect, it } from 'vitest';
import { getPublishedCategoryPages } from '../../data/categoryPages';
import { ALL_COMPANIES } from '../../data/companiesRepository';
import {
  ALL_VERIFIED_OPPORTUNITIES,
  VERIFIED_OPPORTUNITIES,
  filterVerifiedOpportunitiesForCategory,
  getVerifiedOpportunityPath,
  mapVerifiedOpportunityToJob,
  resolveOpportunityParam,
} from '../../data/verifiedOpportunitiesRepository';
import {
  buildJobPostingIndexingPlan,
  buildJobPostingJsonLd,
  buildOpportunityPageSeoData,
  isOpportunityEligibleForJobPostingSchema,
  isOpportunityEligibleForPublicPage,
  resolveVerifiedCountryForSchema,
  type VerifiedOpportunityEntry,
} from '../jobPostingSeo';
import { buildVerifiedJobsIndexSeoData } from '../seoMetadata';

const SAMPLE_VALID_OPP: VerifiedOpportunityEntry = {
  id: '11111111-2222-3333-4444-555555555555',
  slug: 'sarvam-ai-backend-java-engineer-11111111',
  companyId: 'COMP-555',
  companyName: 'Sarvam AI',
  companySlug: 'sarvam-ai',
  companyCareersUrl: 'https://www.sarvam.ai/careers',
  title: 'Backend Java Engineer',
  description:
    'Join our engineering platform team building scalable low-latency microservices in Java, Spring Boot, Kafka, and PostgreSQL for real-time voice and inference APIs across India.',
  jobCategory: 'Backend Development',
  domain: 'AI & Platform Engineering',
  requiredSkills: ['Java', 'Spring Boot', 'PostgreSQL'],
  preferredSkills: [],
  experienceLevel: 'Mid-level',
  minExperienceYears: 2,
  opportunityType: 'Full-time',
  employmentType: 'Full-time',
  locationRaw: 'Bengaluru, Karnataka, India',
  country: 'India',
  state: 'Karnataka',
  city: 'Bengaluru',
  workMode: 'Hybrid',
  applicationDeadline: '2099-12-31T23:59:59Z',
  postingDate: '2026-12-01T10:00:00Z',
  originalSourceUrl: 'https://jobs.ashbyhq.com/sarvam/java-engineer',
  officialApplicationUrl: 'https://jobs.ashbyhq.com/sarvam/java-engineer/application',
  sourceType: 'ashby_api',
  verificationStatus: 'VERIFIED',
  verificationSummary: 'Confirmed HTTP 200 direct ATS feed.',
  verificationEvidence: {
    http_status: 200,
    source_type: 'ashby_api',
    has_apply_signal: true,
    title_word_matches: 3,
  },
  isActive: true,
  lastVerifiedAt: '2026-12-27T08:00:00Z',
};

describe('JobPosting SEO & Verified Opportunity Safety', () => {
  it('emits compliant JobPosting JSON-LD only when all required fields are verified without fabrication', () => {
    const refNow = Date.parse('2026-12-28T00:00:00Z');
    const sarvam = ALL_COMPANIES.find((c) => c.slug === 'sarvam-ai');

    expect(isOpportunityEligibleForJobPostingSchema(SAMPLE_VALID_OPP, refNow)).toBe(true);
    const jsonLd = buildJobPostingJsonLd(SAMPLE_VALID_OPP, sarvam, refNow);
    expect(jsonLd).not.toBeNull();
    expect(jsonLd!['@type']).toBe('JobPosting');
    expect(jsonLd!.title).toBe(SAMPLE_VALID_OPP.title);
    expect(jsonLd!.description).toBe(SAMPLE_VALID_OPP.description);
    expect((jsonLd!.hiringOrganization as Record<string, unknown>).name).toBe('Sarvam AI');
    expect(
      ((jsonLd!.jobLocation as Record<string, unknown>).address as Record<string, unknown>)
        .addressCountry,
    ).toBe('IN');

    const seo = buildOpportunityPageSeoData(SAMPLE_VALID_OPP, sarvam, undefined, refNow);
    expect(seo.robots).toBe('index, follow');
    expect(seo.canonicalPath).toBe('/opportunities/sarvam-ai-backend-java-engineer-11111111');
    expect(JSON.stringify(seo.jsonLd)).toContain('"@type":"JobPosting"');
  });

  it('supports TELECOMMUTE with verified applicantLocationRequirements and omits JobPosting when country is missing', () => {
    const refNow = Date.parse('2026-12-28T00:00:00Z');

    const remoteIndia: VerifiedOpportunityEntry = {
      ...SAMPLE_VALID_OPP,
      workMode: 'Remote',
      locationRaw: 'Remote, India',
      city: null,
      state: null,
      country: 'India',
    };
    const remoteSchema = buildJobPostingJsonLd(remoteIndia, undefined, refNow);
    expect(remoteSchema).not.toBeNull();
    expect(remoteSchema!.jobLocationType).toBe('TELECOMMUTE');
    expect(remoteSchema!.applicantLocationRequirements).toEqual({
      '@type': 'Country',
      name: 'India',
    });

    const vagueRegion: VerifiedOpportunityEntry = {
      ...SAMPLE_VALID_OPP,
      workMode: 'Remote',
      locationRaw: 'Remote, APAC',
      country: null,
      state: null,
      city: null,
    };
    expect(resolveVerifiedCountryForSchema(vagueRegion)).toBeNull();
    expect(isOpportunityEligibleForJobPostingSchema(vagueRegion, refNow)).toBe(false);
    expect(buildJobPostingJsonLd(vagueRegion, undefined, refNow)).toBeNull();
    const seoVague = buildOpportunityPageSeoData(vagueRegion, undefined, undefined, refNow);
    expect(seoVague.robots).toBe('index, follow');
    expect(JSON.stringify(seoVague.jsonLd)).not.toContain('"@type":"JobPosting"');
  });

  it('suppresses JobPosting schema and marks page noindex, follow when expired, closed, or NEEDS_RECHECK', () => {
    const refNow = Date.parse('2026-12-28T00:00:00Z');

    const expiredOpp: VerifiedOpportunityEntry = {
      ...SAMPLE_VALID_OPP,
      applicationDeadline: '2026-12-20T00:00:00Z',
    };
    const inactiveOpp: VerifiedOpportunityEntry = {
      ...SAMPLE_VALID_OPP,
      isActive: false,
    };
    const recheckOpp: VerifiedOpportunityEntry = {
      ...SAMPLE_VALID_OPP,
      verificationStatus: 'NEEDS_RECHECK',
    };

    for (const bad of [expiredOpp, inactiveOpp, recheckOpp]) {
      expect(isOpportunityEligibleForPublicPage(bad, refNow)).toBe(false);
      expect(isOpportunityEligibleForJobPostingSchema(bad, refNow)).toBe(false);
      const seo = buildOpportunityPageSeoData(bad, undefined, undefined, refNow);
      expect(seo.robots).toBe('noindex, follow');
      expect(JSON.stringify(seo.jsonLd)).not.toContain('"@type":"JobPosting"');
    }
  });

  it('never emits JobPosting markup on /jobs index and keeps filtered query URLs non-indexed', () => {
    const defaultSeo = buildVerifiedJobsIndexSeoData({
      opportunities: VERIFIED_OPPORTUNITIES,
      hasQueryParams: false,
    });
    expect(defaultSeo.robots).toBe('index, follow');
    expect(defaultSeo.canonicalPath).toBe('/jobs');
    expect(JSON.stringify(defaultSeo.jsonLd)).toContain('"@type":"CollectionPage"');
    expect(JSON.stringify(defaultSeo.jsonLd)).not.toContain('"@type":"JobPosting"');

    const filteredSeo = buildVerifiedJobsIndexSeoData({
      opportunities: VERIFIED_OPPORTUNITIES,
      hasQueryParams: true,
    });
    expect(filteredSeo.robots).toBe('noindex, follow');
  });

  it('restricts Google Indexing API notifications exclusively to eligible /opportunities/* JobPosting URLs', () => {
    const vagueRegion: VerifiedOpportunityEntry = {
      ...SAMPLE_VALID_OPP,
      id: '99999999-2222-3333-4444-555555555555',
      slug: 'sarvam-ai-apac-role-99999999',
      country: null,
      state: null,
      city: null,
      locationRaw: 'Remote, APAC',
    };
    const removedUrl = 'https://opportunityfinder.tech/opportunities/old-expired-role-00000000';
    const nonJobUrl = 'https://opportunityfinder.tech/companies/dribbble';

    const { eligibleUrls, notifications } = buildJobPostingIndexingPlan(
      [SAMPLE_VALID_OPP, vagueRegion],
      { [removedUrl]: 'old', [nonJobUrl]: 'old' },
    );

    expect(
      eligibleUrls.has('https://opportunityfinder.tech/opportunities/sarvam-ai-backend-java-engineer-11111111'),
    ).toBe(true);
    expect(eligibleUrls.has('https://opportunityfinder.tech/opportunities/sarvam-ai-apac-role-99999999')).toBe(false);

    expect(notifications.some((n) => n.url.includes('sarvam-ai-backend-java-engineer') && n.type === 'URL_UPDATED')).toBe(true);
    expect(notifications.some((n) => n.url === removedUrl && n.type === 'URL_DELETED')).toBe(true);
    expect(notifications.some((n) => n.url === nonJobUrl)).toBe(false);
  });

  it('ensures synced active opportunities have unique slugs, non-empty verification data, and working hub matches', () => {
    expect(VERIFIED_OPPORTUNITIES.length).toBeGreaterThan(0);

    const seenSlugs = new Set<string>();
    for (const opp of ALL_VERIFIED_OPPORTUNITIES) {
      expect(opp.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(seenSlugs.has(opp.slug)).toBe(false);
      seenSlugs.add(opp.slug);

      const resolved = resolveOpportunityParam(opp.slug, ALL_VERIFIED_OPPORTUNITIES);
      expect(resolved.opportunity?.id).toBe(opp.id);
      expect(getVerifiedOpportunityPath(opp)).toBe(`/opportunities/${opp.slug}`);

      const mappedJob = mapVerifiedOpportunityToJob(opp);
      expect(mappedJob.isSample).toBe(false);
      expect(mappedJob.detailPath).toBe(`/opportunities/${opp.slug}`);
    }

    const publishedHubs = getPublishedCategoryPages(ALL_COMPANIES);
    const javaHub = publishedHubs.find((c) => c.slug === 'java-developer');
    expect(javaHub).toBeDefined();
    expect(javaHub!.companyCount).toBeGreaterThanOrEqual(10);

    const javaMatches = filterVerifiedOpportunitiesForCategory(VERIFIED_OPPORTUNITIES, javaHub!);
    expect(javaMatches.length).toBeGreaterThan(0);
  });
});
