import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import type { ActiveOpportunity } from '../../types/activeOpportunity';
import {
  DEFAULT_ACTIVE_FILTERS,
  filterActiveOpportunities,
  formatActiveCompensation,
  formatCalendarDate,
  formatEditorialDate,
  getEffectiveOpportunityStatus,
  getIstDateString,
  inferSourcePresentation,
  isActiveOpportunityLive,
  isClosingSoonIst,
  parseEligibilityItems,
  sortActiveOpportunities,
  validateActiveOpportunitySubmission,
} from '../activeOpportunityEngine';
import {
  fetchActiveOpportunities,
  fetchActiveOpportunityBySlug,
  mapActiveOpportunityDbRow,
} from '../../services/activeOpportunitiesService';

function makeUidaiOpportunity(overrides: Partial<ActiveOpportunity> = {}): ActiveOpportunity {
  return {
    id: 'uidai-2026-0001',
    slug: 'uidai-technology-centre-uidai-bengaluru-internship-programme-2026-uidai202',
    companyId: null,
    title: 'UIDAI Bengaluru Internship Programme 2026',
    companyName: 'UIDAI Technology Centre',
    opportunityType: 'Internship',
    location: 'Bengaluru',
    salaryMin: null,
    salaryMax: null,
    compensationCurrency: 'INR',
    compensationPeriod: null,
    compensationStatus: 'Not disclosed',
    applicationStart: null,
    applicationEnd: '2027-01-04',
    sourceName: 'UIDAI LinkedIn Announcement',
    sourceUrl: 'https://lnkd.in/p/g-_Ax2Ep',
    applicationUrl: 'https://lnkd.in/d53WBznY',
    description:
      'UIDAI Technology Centre in Bengaluru is inviting applications for the Internship Programme 2026. The announcement mentions an attractive stipend without disclosing a specific numeric figure. Official details link: https://lnkd.in/dtxkaBTb',
    eligibility: 'Refer to official announcement details link (https://lnkd.in/dtxkaBTb).',
    status: 'Active',
    approvedAt: '2026-12-30T10:00:00Z',
    createdAt: '2026-12-30T09:50:00Z',
    updatedAt: '2026-12-30T10:00:00Z',
    ...overrides,
  };
}

describe('Active Opportunities Lifecycle, Timezone Expiration & Validation Engine', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('accurately represents UIDAI Bengaluru Internship Programme 2026 without inventing undisclosed fields', () => {
    const uidai = makeUidaiOpportunity();
    const comp = formatActiveCompensation(uidai);

    expect(comp.disclosed).toBe(false);
    expect(comp.summaryText).toBe('Not disclosed');
    expect(formatCalendarDate(uidai.applicationStart, 'Not specified in announcement')).toBe(
      'Not specified in announcement',
    );
    expect(formatCalendarDate(uidai.applicationEnd)).toBe('4 January 2027');
    expect(uidai.sourceUrl).toBe('https://lnkd.in/p/g-_Ax2Ep');
    expect(uidai.applicationUrl).toBe('https://lnkd.in/d53WBznY');
    expect(uidai.sourceUrl).not.toBe(uidai.applicationUrl);
  });

  it('handles Asia/Kolkata closing date expiration precisely at midnight IST', () => {
    const uidai = makeUidaiOpportunity({ applicationEnd: '2027-01-04', status: 'Active' });

    // Still Active on 4 January 2027 at 23:59:59 IST (18:29:59 UTC)
    const beforeMidnightIst = new Date('2027-01-04T18:29:59.000Z');
    expect(getIstDateString(beforeMidnightIst)).toBe('2027-01-04');
    expect(getEffectiveOpportunityStatus(uidai, beforeMidnightIst)).toBe('Active');
    expect(isActiveOpportunityLive(uidai, beforeMidnightIst)).toBe(true);
    expect(isClosingSoonIst(uidai, beforeMidnightIst)).toBe(true);

    // First day after closing date: 5 January 2027 at 00:00:01 IST (2027-01-04T18:30:01Z)
    const afterMidnightIst = new Date('2027-01-04T18:30:01.000Z');
    expect(getIstDateString(afterMidnightIst)).toBe('2027-01-05');
    expect(getEffectiveOpportunityStatus(uidai, afterMidnightIst)).toBe('Expired');
    expect(isActiveOpportunityLive(uidai, afterMidnightIst)).toBe(false);

    // Disappears from Active Opportunities listing immediately after deadline
    const visibleBefore = filterActiveOpportunities([uidai], DEFAULT_ACTIVE_FILTERS, beforeMidnightIst);
    const visibleAfter = filterActiveOpportunities([uidai], DEFAULT_ACTIVE_FILTERS, afterMidnightIst);
    expect(visibleBefore).toHaveLength(1);
    expect(visibleAfter).toHaveLength(0);
  });

  it('never displays Pending, Rejected, or Expired items publicly', () => {
    const now = new Date('2026-12-30T11:00:00Z');
    const items = [
      makeUidaiOpportunity({ id: '1', status: 'Active' }),
      makeUidaiOpportunity({ id: '2', status: 'Pending' }),
      makeUidaiOpportunity({ id: '3', status: 'Rejected' }),
      makeUidaiOpportunity({ id: '4', status: 'Expired' }),
      makeUidaiOpportunity({ id: '5', status: 'Active', applicationEnd: '2026-12-29' }),
    ];

    const liveOnly = filterActiveOpportunities(items, DEFAULT_ACTIVE_FILTERS, now);
    expect(liveOnly.map((o) => o.id)).toEqual(['1']);
  });

  it('supports Full-time, Internship, Remote, Disclosed ranges, and Not disclosed compensation filtering', () => {
    const now = new Date('2026-12-30T11:00:00Z');
    const uidai = makeUidaiOpportunity();
    const fullTime = makeUidaiOpportunity({
      id: 'ft-1',
      companyName: 'Razorpay',
      title: 'Backend Engineer I',
      opportunityType: 'Full-time',
      location: 'Bengaluru',
      compensationStatus: 'Disclosed',
      salaryMin: 1800000,
      salaryMax: 2400000,
      compensationCurrency: 'INR',
      compensationPeriod: 'yearly',
      applicationStart: '2026-12-20',
      applicationEnd: '2027-01-20',
      sourceName: 'Razorpay Careers Page',
      sourceUrl: 'https://razorpay.com/jobs',
      applicationUrl: 'https://razorpay.com/jobs/apply',
    });
    const remoteIntern = makeUidaiOpportunity({
      id: 'rem-1',
      companyName: 'Supabase',
      title: 'Open Source Documentation Intern',
      opportunityType: 'Internship',
      location: 'Remote',
      compensationStatus: 'Disclosed',
      salaryMin: 40000,
      salaryMax: 50000,
      compensationCurrency: 'INR',
      compensationPeriod: 'monthly',
      applicationEnd: '2027-02-15',
      sourceName: 'Supabase Blog',
      sourceUrl: 'https://supabase.com/careers',
      applicationUrl: 'https://boards.greenhouse.io/supabase',
    });

    expect(formatActiveCompensation(fullTime).summaryText).toBe('₹18,00,000 – ₹24,00,000 / year');
    expect(formatActiveCompensation(remoteIntern).summaryText).toBe('₹40,000 – ₹50,000 / month');

    const all = [remoteIntern, fullTime, uidai];
    expect(sortActiveOpportunities(all, 'closing_soonest').map((o) => o.id)).toEqual([
      uidai.id,
      'ft-1',
      'rem-1',
    ]);
    expect(
      filterActiveOpportunities(all, { ...DEFAULT_ACTIVE_FILTERS, opportunityType: 'Full-time' }, now).map(
        (o) => o.id,
      ),
    ).toEqual(['ft-1']);
    expect(
      filterActiveOpportunities(all, { ...DEFAULT_ACTIVE_FILTERS, location: 'Remote' }, now).map(
        (o) => o.id,
      ),
    ).toEqual(['rem-1']);
    expect(
      filterActiveOpportunities(
        all,
        { ...DEFAULT_ACTIVE_FILTERS, compensationStatus: 'Not disclosed' },
        now,
      ).map((o) => o.id),
    ).toEqual([uidai.id]);

    // Application deadline filter windows in Asia/Kolkata IST
    expect(
      filterActiveOpportunities(
        all,
        { ...DEFAULT_ACTIVE_FILTERS, deadline: 'Within 7 days' },
        now,
      ).map((o) => o.id),
    ).toEqual([uidai.id]);
    expect(
      filterActiveOpportunities(
        all,
        { ...DEFAULT_ACTIVE_FILTERS, deadline: 'Within 30 days' },
        now,
      ).map((o) => o.id),
    ).toEqual(['ft-1', uidai.id]);

    expect(formatEditorialDate('2027-01-04', 'short')).toBe('04 Jan 2027');
    expect(formatEditorialDate('2027-01-04', 'long')).toBe('04 January 2027');
    expect(
      inferSourcePresentation('UIDAI LinkedIn Announcement', 'https://lnkd.in/p/g-_Ax2Ep', 'UIDAI Technology Centre'),
    ).toMatchObject({ platform: 'LinkedIn', compactCardLabel: 'UIDAI · LinkedIn' });
    expect(parseEligibilityItems('Final-year B.Tech students\n• Minimum 7.0 CGPA')).toEqual([
      'Final-year B.Tech students',
      'Minimum 7.0 CGPA',
    ]);
  });

  it('rejects invalid URLs, invalid date orders, and incomplete Disclosed compensation', () => {
    const res = validateActiveOpportunitySubmission({
      companyName: 'UIDAI Technology Centre',
      title: 'UIDAI Bengaluru Internship Programme 2026',
      opportunityType: 'Internship',
      location: 'Bengaluru',
      compensationStatus: 'Disclosed',
      salaryMin: null,
      salaryMax: null,
      compensationPeriod: null,
      applicationStart: '2027-01-10',
      applicationEnd: '2027-01-04',
      sourceName: 'LinkedIn',
      sourceUrl: 'javascript:alert(1)',
      applicationUrl: 'not-a-url',
      eligibility: 'Students',
      description: 'Short',
      email: 'bad-email',
    });

    expect(res.valid).toBe(false);
    expect(res.errors.email).toBeDefined();
    expect(res.errors.sourceUrl).toBeDefined();
    expect(res.errors.applicationUrl).toBeDefined();
    expect(res.errors.applicationEnd).toContain('earlier than opening date');
    expect(res.errors.salaryMin).toBeDefined();
    expect(res.errors.description).toContain('10 characters');
  });

  it('maps database rows and fetches active opportunities directly from public.active_opportunities', async () => {
    const rawRow = {
      id: '9e2f107a-1111-4444-8888-abcdef123456',
      slug: 'uidai-technology-centre-uidai-bengaluru-internship-programme-2026-9e2f107a',
      company_id: null,
      title: 'UIDAI Bengaluru Internship Programme 2026',
      company_name: 'UIDAI Technology Centre',
      opportunity_type: 'Internship',
      location: 'Bengaluru',
      salary_min: null,
      salary_max: null,
      compensation_currency: 'INR',
      compensation_period: null,
      compensation_status: 'Not disclosed',
      application_start: null,
      application_end: '2027-01-04',
      source_name: 'UIDAI LinkedIn Announcement',
      source_url: 'https://lnkd.in/p/g-_Ax2Ep',
      application_url: 'https://lnkd.in/d53WBznY',
      description:
        'UIDAI Technology Centre internship announcement in Bengaluru with attractive stipend (amount not disclosed). Details: https://lnkd.in/dtxkaBTb',
      eligibility: 'Open per official announcement criteria.',
      status: 'Active',
      approved_at: '2026-12-30T10:00:00Z',
      created_at: '2026-12-30T09:50:00Z',
      updated_at: '2026-12-30T10:00:00Z',
    };

    const mapped = mapActiveOpportunityDbRow(rawRow, new Date('2026-12-30T12:00:00Z'));
    expect(mapped).not.toBeNull();
    expect(mapped?.compensationStatus).toBe('Not disclosed');
    expect(mapped?.applicationStart).toBeNull();
    expect(mapped?.applicationEnd).toBe('2027-01-04');

    // Past closing date returns null cleanly
    const expiredMapped = mapActiveOpportunityDbRow(rawRow, new Date('2027-01-05T06:00:00Z'));
    expect(expiredMapped).toBeNull();

    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify([rawRow]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'sb_publishable_testkey');
    vi.stubEnv('VITE_TEST_LIVE_NETWORK', 'true');

    const res = await fetchActiveOpportunities(new Date('2026-12-30T12:00:00Z'));
    expect(res.source).toBe('supabase');
    expect(res.opportunities).toHaveLength(1);
    expect(res.opportunities[0].title).toBe('UIDAI Bengaluru Internship Programme 2026');
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain('/active_opportunities?select=');
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain('application_end=gte.2026-12-30');

    const single = await fetchActiveOpportunityBySlug(rawRow.slug, new Date('2026-12-30T12:00:00Z'));
    expect(single.opportunity?.sourceUrl).toBe('https://lnkd.in/p/g-_Ax2Ep');
    expect(single.opportunity?.applicationUrl).toBe('https://lnkd.in/d53WBznY');

    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
});
