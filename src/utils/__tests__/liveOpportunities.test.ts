import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  computeDynamicOpportunityStatus,
  filterLiveOpportunities,
  formatCompensationDisplay,
  formatLiveDate,
  getVerificationCheckBadges,
  isApplicationAllowed,
  normalizeOpportunityType,
  normalizeSourcePlatform,
  sortLiveOpportunities,
  DEFAULT_LIVE_FILTERS,
} from '../liveOpportunityEngine';
import type { LiveOpportunity } from '../../types/liveOpportunity';
import * as supabaseClientModule from '../../services/supabaseClient';
import { fetchCompanies } from '../../services/companiesService';
import {
  fetchLiveOpportunities,
  hydrateLiveOpportunityDetails,
} from '../../services/liveOpportunitiesService';

function makeLiveOpp(overrides: Partial<LiveOpportunity> = {}): LiveOpportunity {
  return {
    opportunityId: 'live-1',
    slug: 'acme-labs-software-intern-11111111',
    companyId: 'COMP-001',
    companySlug: 'acme-labs',
    companyName: 'Acme Labs',
    opportunityTitle: 'Software Engineering Intern',
    opportunityType: 'Internship',
    applicationStartDate: '2026-12-20T00:00:00Z',
    applicationEndDate: '2027-01-15T23:59:59Z',
    isDeadlineUnknown: false,
    deadlineTimezone: 'Asia/Kolkata',
    location: 'Bengaluru, Karnataka, India',
    city: 'Bengaluru',
    state: 'Karnataka',
    country: 'India',
    workMode: 'Hybrid',
    compensationMin: 35000,
    compensationMax: 45000,
    compensationCurrency: 'INR',
    compensationPeriod: 'monthly',
    compensationType: 'estimated_in_hand',
    originalSourcePlatform: 'LinkedIn',
    originalSourceUrl: 'https://www.linkedin.com/jobs/view/123456',
    officialCompanyUrl: 'https://acme.example.com/careers',
    applicationUrl: 'https://acme.example.com/careers/apply/intern',
    sourceVerificationStatus: 'verified',
    companyVerificationStatus: 'verified',
    destinationVerificationStatus: 'verified',
    lastVerifiedAt: '2026-12-28T10:00:00Z',
    description: 'Engineering internship building backend services.',
    eligibility: 'B.Tech 2027 batch',
    eligibleDegrees: ['B.Tech', 'B.E.'],
    graduationBatches: ['2027'],
    experienceRequirements: 'Fresher',
    requiredSkills: ['TypeScript', 'PostgreSQL'],
    requiredDocuments: ['Resume'],
    ageRequirements: null,
    internshipDuration: '6 months',
    responsibilities: ['Build REST APIs'],
    requirements: ['Strong CS fundamentals'],
    discoveryDate: '2026-12-20T09:00:00Z',
    dbOpportunityStatus: 'open',
    opportunityStatus: 'Open',
    originTable: 'live_opportunities',
    ...overrides,
  };
}

describe('Live Opportunities Dynamic Status, Compensation & Source Trail', () => {
  const refNow = new Date('2026-12-29T10:00:00Z');

  it('classifies Upcoming, Open, Closing Soon, Closed, and Needs Review accurately by date boundaries', () => {
    const upcoming = makeLiveOpp({
      applicationStartDate: '2027-01-05T00:00:00Z',
      applicationEndDate: '2027-01-20T00:00:00Z',
    });
    expect(computeDynamicOpportunityStatus(upcoming, refNow)).toBe('Upcoming');
    expect(isApplicationAllowed('Upcoming')).toBe(false);

    const open = makeLiveOpp({
      applicationStartDate: '2026-12-20T00:00:00Z',
      applicationEndDate: '2027-01-10T00:00:00Z',
    });
    expect(computeDynamicOpportunityStatus(open, refNow)).toBe('Open');
    expect(isApplicationAllowed('Open')).toBe(true);

    const closingSoon = makeLiveOpp({
      applicationStartDate: '2026-12-20T00:00:00Z',
      applicationEndDate: '2026-12-31T08:00:00Z',
    });
    expect(computeDynamicOpportunityStatus(closingSoon, refNow)).toBe('Closing Soon');
    expect(isApplicationAllowed('Closing Soon')).toBe(true);

    const closedByDate = makeLiveOpp({
      applicationEndDate: '2026-12-28T23:59:59Z',
    });
    expect(computeDynamicOpportunityStatus(closedByDate, refNow)).toBe('Closed');
    expect(isApplicationAllowed('Closed')).toBe(false);

    const closedByStatus = makeLiveOpp({
      dbOpportunityStatus: 'closed',
    });
    expect(computeDynamicOpportunityStatus(closedByStatus, refNow)).toBe('Closed');

    const contradictoryDates = makeLiveOpp({
      applicationStartDate: '2027-01-20T00:00:00Z',
      applicationEndDate: '2027-01-01T00:00:00Z',
    });
    expect(computeDynamicOpportunityStatus(contradictoryDates, refNow)).toBe('Needs Review');
    expect(isApplicationAllowed('Needs Review')).toBe(false);
  });

  it('distinguishes confirmed vs estimated in-hand pay and handles missing compensation safely', () => {
    const confirmed = formatCompensationDisplay(
      makeLiveOpp({
        compensationMin: 60000,
        compensationMax: 60000,
        compensationCurrency: 'INR',
        compensationPeriod: 'monthly',
        compensationType: 'confirmed_in_hand',
      }),
    );
    expect(confirmed.hasDisclosedAmount).toBe(true);
    expect(confirmed.isConfirmed).toBe(true);
    expect(confirmed.qualifierText).toBe('Confirmed In-Hand');
    expect(confirmed.primaryText).toContain('60,000');
    expect(confirmed.primaryText).toContain('/ month');

    const estimated = formatCompensationDisplay(
      makeLiveOpp({
        compensationMin: 35000,
        compensationMax: 45000,
        compensationCurrency: 'INR',
        compensationPeriod: 'monthly',
        compensationType: 'estimated_in_hand',
      }),
    );
    expect(estimated.hasDisclosedAmount).toBe(true);
    expect(estimated.isConfirmed).toBe(false);
    expect(estimated.qualifierText).toBe('Estimated In-Hand (Approx.)');

    const undisclosed = formatCompensationDisplay(
      makeLiveOpp({
        compensationMin: null,
        compensationMax: null,
        compensationType: 'unknown',
      }),
    );
    expect(undisclosed.hasDisclosedAmount).toBe(false);
    expect(undisclosed.primaryText).toBe('Not disclosed');
  });

  it('normalizes all opportunity types, source platforms, and missing verification badges honestly', () => {
    expect(normalizeOpportunityType('walk_in_drive', 'Walk-in / Drive', 'Java Walk-in')).toBe('Walk-in Drive');
    expect(normalizeOpportunityType('campus_drive', null, '2027 Batch Drive')).toBe('Campus Drive');
    expect(normalizeOpportunityType('off_campus_drive', null, 'Off Campus Hiring')).toBe('Off-campus Drive');
    expect(normalizeOpportunityType('internship', null, 'SDE Intern')).toBe('Internship');
    expect(normalizeOpportunityType('job', 'Part-time', 'Support Associate')).toBe('Part-time');

    expect(normalizeSourcePlatform('instagram')).toBe('Instagram');
    expect(normalizeSourcePlatform('telegram')).toBe('Telegram');
    expect(normalizeSourcePlatform('linkedin')).toBe('LinkedIn');
    expect(normalizeSourcePlatform('greenhouse_api')).toBe('Company Website');

    const unverifiedOpp = makeLiveOpp({
      sourceVerificationStatus: 'verified',
      companyVerificationStatus: 'unverified',
      destinationVerificationStatus: 'pending',
    });
    const checks = getVerificationCheckBadges(unverifiedOpp);
    expect(checks.find((c) => c.key === 'source')?.passed).toBe(true);
    expect(checks.find((c) => c.key === 'company')?.passed).toBe(false);
    expect(checks.find((c) => c.key === 'destination')?.passed).toBe(false);
  });

  it('filters across opportunity type, work mode, location, compensation, status, and keyword query', () => {
    const items: LiveOpportunity[] = [
      makeLiveOpp({ opportunityId: '1', opportunityType: 'Walk-in Drive', opportunityStatus: 'Open', workMode: 'On-site', city: 'Pune', location: 'Pune, Maharashtra, India', compensationType: 'confirmed_in_hand' }),
      makeLiveOpp({ opportunityId: '2', opportunityType: 'Internship', opportunityStatus: 'Closing Soon', workMode: 'Remote', country: 'India', location: 'Remote, India', compensationMin: null, compensationMax: null, compensationType: 'unknown' }),
      makeLiveOpp({ opportunityId: '3', opportunityType: 'Campus Drive', companyName: 'Razorpay', opportunityTitle: 'SDE Grad', opportunityStatus: 'Upcoming', workMode: 'Hybrid' }),
      makeLiveOpp({ opportunityId: '4', opportunityType: 'Full-time', opportunityStatus: 'Closed', workMode: 'Hybrid' }),
    ];

    expect(filterLiveOpportunities(items, { ...DEFAULT_LIVE_FILTERS, type: 'Walk-in Drive' }).map((i) => i.opportunityId)).toEqual(['1']);
    expect(filterLiveOpportunities(items, { ...DEFAULT_LIVE_FILTERS, compensation: 'Confirmed In-Hand' }).map((i) => i.opportunityId)).toEqual(['1']);
    expect(filterLiveOpportunities(items, { ...DEFAULT_LIVE_FILTERS, query: 'Razorpay' }).map((i) => i.opportunityId)).toEqual(['3']);
    expect(filterLiveOpportunities(items, { ...DEFAULT_LIVE_FILTERS, status: 'Closed' }).map((i) => i.opportunityId)).toEqual(['4']);
    expect(filterLiveOpportunities(items, { ...DEFAULT_LIVE_FILTERS, location: 'Pune' }).map((i) => i.opportunityId)).toEqual(['1']);

    const sorted = sortLiveOpportunities(items, 'closing_soonest');
    expect(sorted[0].opportunityStatus).toBe('Closing Soon');
    expect(sorted[sorted.length - 1].opportunityStatus).toBe('Closed');
  });

  it('formats dates cleanly and safely falls back when null or invalid', () => {
    expect(formatLiveDate('2026-12-29', 'Asia/Kolkata')).toBe('29 Dec 2026');
    expect(formatLiveDate(null, 'Asia/Kolkata', 'Not specified')).toBe('Not specified');
    expect(formatLiveDate('not-a-date', 'Asia/Kolkata', 'Not specified')).toBe('Not specified');
  });
});

describe('Architecture Optimization: Projections, Lazy Hydration & Single-Flight Dedup', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('deduplicates concurrent identical postgrestFetch GET requests into a single network call', async () => {
    supabaseClientModule.invalidateQueryCache();
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'sb_publishable_test_key_1234567890');
    vi.stubEnv('VITE_TEST_LIVE_NETWORK', 'true');

    const fetchMock = vi.fn().mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 15));
      return new Response(JSON.stringify([{ id: '1' }]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const [r1, r2, r3] = await Promise.all([
      supabaseClientModule.postgrestFetch('/opportunities?select=id&limit=1'),
      supabaseClientModule.postgrestFetch('/opportunities?select=id&limit=1'),
      supabaseClientModule.postgrestFetch('/opportunities?select=id&limit=1'),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(r1.data).toEqual([{ id: '1' }]);
    expect(r2.data).toEqual([{ id: '1' }]);
    expect(r3.data).toEqual([{ id: '1' }]);
  });

  it('projects only summary columns for Live Opportunities lists and lazily hydrates opened details', async () => {
    vi.spyOn(supabaseClientModule, 'getSupabaseStatus').mockReturnValue({
      isConfigured: true,
      url: 'https://example.supabase.co',
      keyType: 'publishable',
    });

    const pgSpy = vi.spyOn(supabaseClientModule, 'postgrestFetch').mockImplementation(async (path) => {
      if (path.startsWith('/live_opportunities?') && !path.includes('&id=eq.')) {
        return {
          data: [
            {
              id: 'live-101',
              company_name: 'Razorpay',
              title: 'SDE Intern',
              slug: 'razorpay-sde-intern-101',
              opportunity_type: 'internship',
              location: 'Bengaluru, Karnataka, India',
              work_mode: 'Hybrid',
              original_source_url: 'https://www.linkedin.com/jobs/view/101',
              official_application_url: 'https://razorpay.com/jobs/101',
              verification_status: 'verified',
              publication_status: 'published',
              opportunity_status: 'open',
              is_deadline_unknown: true,
              original_source_platform: 'linkedin',
              source_verification_status: 'verified',
              company_verification_status: 'verified',
              destination_verification_status: 'verified',
            },
          ],
          error: null,
        };
      }
      if (path.startsWith('/opportunities?') && !path.includes('&id=eq.')) {
        return { data: [], error: null };
      }
      if (path.startsWith('/live_opportunities?') && path.includes('id=eq.live-101')) {
        return {
          data: [
            {
              id: 'live-101',
              description: 'Full intern role details hydrated lazily.',
              responsibilities: ['Build APIs'],
              requirements: ['TypeScript'],
              eligible_degrees: ['B.Tech'],
              graduation_batches: ['2027'],
              required_documents: ['Resume'],
            },
          ],
          error: null,
        };
      }
      return { data: [], error: null };
    });

    const listRes = await fetchLiveOpportunities();
    expect(listRes.source).toBe('supabase');
    expect(listRes.opportunities.length).toBe(1);
    expect(listRes.opportunities[0].detailsLoaded).toBe(false);
    expect(listRes.opportunities[0].description).toBe('');

    const listPaths = pgSpy.mock.calls.map((c) => String(c[0]));
    expect(listPaths.every((p) => !p.includes('select=*') && !p.includes(',description,'))).toBe(true);

    const hydrated = await hydrateLiveOpportunityDetails(listRes.opportunities[0]);
    expect(hydrated.detailsLoaded).toBe(true);
    expect(hydrated.description).toBe('Full intern role details hydrated lazily.');
    expect(hydrated.responsibilities).toEqual(['Build APIs']);
    expect(hydrated.eligibleDegrees).toEqual(['B.Tech']);
  });

  it('requests explicit UI columns instead of select=* in companiesService', async () => {
    vi.spyOn(supabaseClientModule, 'getSupabaseStatus').mockReturnValue({
      isConfigured: true,
      url: 'https://example.supabase.co',
      keyType: 'publishable',
    });

    const pgSpy = vi.spyOn(supabaseClientModule, 'postgrestFetch').mockResolvedValue({
      data: [],
      error: null,
    });

    await fetchCompanies();
    const queriedPath = String(pgSpy.mock.calls[0]?.[0] ?? '');
    expect(queriedPath).not.toContain('select=*');
    expect(queriedPath).not.toContain('embedding');
    expect(queriedPath).not.toContain(',fts');
  });
});
