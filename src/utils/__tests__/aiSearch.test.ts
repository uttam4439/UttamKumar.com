import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ALL_COMPANIES } from '../../data/companiesRepository';
import {
  clearDiscoveryHistory,
  executeUnifiedDirectorySearch,
  loadDiscoveryHistory,
  saveDiscoveryHistory,
  UNIFIED_SEARCH_SUGGESTIONS,
} from '../../services/opportunityDiscoveryService';
import * as supabaseClientModule from '../../services/supabaseClient';
import {
  buildUnifiedCompanySearchResults,
  NO_VERIFIED_OPENING_LABEL,
  type VerifiedOpportunityRecord,
} from '../jobMatchingEngine';
import { getCompanyPath, resolveCompanyParam } from '../companySlug';
import { parseNaturalLanguageSearchIntent } from '../searchIntentParser';

function makeOpp(
  id: string,
  companyId: string,
  companyName: string,
  title: string,
  opts: Partial<VerifiedOpportunityRecord> = {},
): VerifiedOpportunityRecord {
  return {
    id,
    companyId,
    companyName,
    title,
    description: `${title} at ${companyName}`,
    jobCategory: 'Software Development',
    domain: 'Software Engineering',
    requiredSkills: ['Java'],
    preferredSkills: [],
    experienceLevel: 'Mid-level',
    minExperienceYears: 2,
    opportunityType: 'Full-time Job',
    locationRaw: 'Remote - India',
    country: 'India',
    workMode: 'Remote',
    originalSourceUrl: 'https://example.com/careers',
    officialApplicationUrl: `https://example.com/careers/${id}`,
    sourceType: 'official_career_page',
    verificationStatus: 'VERIFIED',
    isActive: true,
    ...opts,
  };
}

describe('Unified Company-First Discovery Engine & Mandatory Scenarios', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('deduplicates companies so each company appears at most once even with multiple openings', () => {
    const sarvam = ALL_COMPANIES.find((c) => c.name === 'Sarvam AI')!;
    const opps: VerifiedOpportunityRecord[] = [
      makeOpp('s-1', sarvam.id, 'Sarvam AI', 'React Frontend Engineer', {
        jobCategory: 'Frontend Development',
        requiredSkills: ['React', 'TypeScript'],
        workMode: 'Onsite',
        city: 'Delhi',
      }),
      makeOpp('s-2', sarvam.id, 'Sarvam AI', 'Full Stack Engineer (React + AI)', {
        jobCategory: 'Frontend Development',
        requiredSkills: ['React', 'Python'],
        workMode: 'Hybrid',
        city: 'Bengaluru',
      }),
      makeOpp('s-3', sarvam.id, 'Sarvam AI', 'Platform Engineer, AI Infrastructure', {
        jobCategory: 'Cloud & DevOps',
        requiredSkills: ['Kubernetes'],
        workMode: 'Onsite',
        city: 'Bengaluru',
      }),
    ];

    const intent = parseNaturalLanguageSearchIntent('Sarvam AI');
    const unified = buildUnifiedCompanySearchResults(ALL_COMPANIES, opps, intent, undefined, 12);

    const sarvamMatches = unified.results.filter((r) => r.company.id === sarvam.id);
    expect(sarvamMatches.length).toBe(1);
    expect(sarvamMatches[0].matchingOpportunities.length).toBe(3);
    expect(sarvamMatches[0].vacancyStatusLabel).toBe('3 verified active openings');
  });

  it('never inflates company relevance score or rank solely because a company has more job listings', () => {
    const stripe = ALL_COMPANIES.find((c) => c.name === 'Stripe')!;
    const razorpay = ALL_COMPANIES.find((c) => c.name === 'Razorpay')!;

    // Give Stripe 12 weak/partial openings while Razorpay has 1 strong exact opening
    const manyWeakStripeOpps = Array.from({ length: 12 }, (_, idx) =>
      makeOpp(`st-${idx}`, stripe.id, 'Stripe', 'Software Engineer (General)', {
        requiredSkills: ['Java'],
        country: 'India',
        workMode: 'Remote',
        experienceLevel: 'Mid-level',
        minExperienceYears: 3,
      }),
    );

    const singleExactRazorpayOpp = makeOpp('rz-1', razorpay.id, 'Razorpay', 'Java Backend Engineer (Bengaluru)', {
      requiredSkills: ['Java'],
      country: 'India',
      city: 'Bengaluru',
      workMode: 'Remote',
      experienceLevel: 'Fresher / Entry-level',
      minExperienceYears: 0,
    });

    const intent = parseNaturalLanguageSearchIntent('Remote Java jobs in Bengaluru India');
    const unified = buildUnifiedCompanySearchResults(
      [stripe, razorpay],
      [...manyWeakStripeOpps, singleExactRazorpayOpp],
      intent,
      undefined,
      10,
    );

    const rzEntry = unified.results.find((r) => r.company.id === razorpay.id)!;
    const stEntry = unified.results.find((r) => r.company.id === stripe.id)!;
    expect(rzEntry).toBeDefined();
    expect(stEntry).toBeDefined();
    expect(rzEntry.companyRelevanceScore).toBeGreaterThanOrEqual(stEntry.companyRelevanceScore);
    expect(unified.results[0].company.id).toBe(razorpay.id);
  });

  it('shows exact career-page-only status when no active verified vacancy matches and excludes expired roles', () => {
    const adobe = ALL_COMPANIES.find((c) => c.name === 'Adobe')!;
    const expiredOpp = makeOpp('exp-1', adobe.id, 'Adobe', 'UI/UX Design Intern', {
      jobCategory: 'UI/UX Design',
      requiredSkills: ['Figma'],
      city: 'Bengaluru',
      opportunityType: 'Internship',
      applicationDeadline: '2020-02-01T00:00:00Z',
    });

    const intent = parseNaturalLanguageSearchIntent('UI/UX internships in Bangalore');
    const unified = buildUnifiedCompanySearchResults([adobe], [expiredOpp], intent, undefined, 10);

    expect(unified.results.length).toBe(1);
    expect(unified.results[0].matchingOpportunities).toEqual([]);
    expect(unified.results[0].hasMatchingOpportunities).toBe(false);
    expect(unified.results[0].vacancyStatusLabel).toBe(NO_VERIFIED_OPENING_LABEL);
  });

  it('supports AI/ML queries without requiring both exact terms on the same role', () => {
    const intent = parseNaturalLanguageSearchIntent('AI/ML companies in India');
    expect(intent.requiredSkills).toContain('AI');
    expect(intent.requiredSkills).not.toContain('Machine Learning');
    expect(intent.preferredSkills).toContain('Machine Learning');
    expect(intent.conflicts).toEqual([]);
  });

  it('exposes unified suggestions and clean local history helpers', async () => {
    expect(UNIFIED_SEARCH_SUGGESTIONS.some((s) => /iOS/i.test(s.query))).toBe(true);
    clearDiscoveryHistory();
    expect(loadDiscoveryHistory()).toEqual([]);

    const saved = saveDiscoveryHistory('Remote Java developer jobs');
    expect(saved).toEqual(['Remote Java developer jobs']);
    expect(clearDiscoveryHistory()).toEqual([]);

    vi.spyOn(supabaseClientModule, 'getSupabaseStatus').mockReturnValue({
      isConfigured: false,
    });
    const res = await executeUnifiedDirectorySearch({
      query: 'Remote onsite contradictory query in Bangalore',
    });
    expect(res.data?.conflictNotices.length).toBeGreaterThan(0);
    expect(res.data?.results).toEqual([]);
  });

  it('covers remaining mandatory scenarios cleanly: Remote Java, React India, and specific company entity lookup', () => {
    const databricks = ALL_COMPANIES.find((c) => c.name === 'Databricks')!;
    const sarvam = ALL_COMPANIES.find((c) => c.name === 'Sarvam AI')!;
    const stripe = ALL_COMPANIES.find((c) => c.name === 'Stripe')!;
    const subset = [databricks, sarvam, stripe];

    const opps: VerifiedOpportunityRecord[] = [
      makeOpp('java-1', databricks.id, 'Databricks', 'Forward Deployed Engineer (Java)', {
        requiredSkills: ['Java'],
        country: 'Global',
        workMode: 'Remote',
      }),
      makeOpp('react-1', sarvam.id, 'Sarvam AI', 'Frontend Engineer - React', {
        jobCategory: 'Frontend Development',
        requiredSkills: ['React'],
        country: 'India',
        city: 'Delhi',
        workMode: 'Onsite',
      }),
      makeOpp('stripe-1', stripe.id, 'Stripe', 'Business Systems Engineer', {
        jobCategory: 'Software Development',
        requiredSkills: ['TypeScript'],
        country: 'United States',
        workMode: 'Hybrid',
      }),
    ];

    const javaRes = buildUnifiedCompanySearchResults(
      subset,
      opps,
      parseNaturalLanguageSearchIntent('Remote Java developer jobs'),
    );
    expect(javaRes.results[0].company.id).toBe(databricks.id);
    expect(javaRes.results[0].matchingOpportunities.map((m) => m.opportunity.id)).toEqual(['java-1']);

    const reactRes = buildUnifiedCompanySearchResults(
      subset,
      opps,
      parseNaturalLanguageSearchIntent('React companies hiring in India'),
    );
    expect(reactRes.results[0].company.id).toBe(sarvam.id);
    expect(reactRes.results[0].matchingOpportunities.map((m) => m.opportunity.id)).toEqual(['react-1']);

    const stripeRes = buildUnifiedCompanySearchResults(
      subset,
      opps,
      parseNaturalLanguageSearchIntent('Stripe'),
    );
    expect(stripeRes.results[0].company.id).toBe(stripe.id);
    expect(stripeRes.results[0].matchingOpportunities.length).toBe(1);
  });

  it('resolves legacy -comp-NNN suffixed database slugs cleanly to canonical SEO paths', () => {
    const resolved = resolveCompanyParam(ALL_COMPANIES, 'sarvam-ai-comp-596');
    expect(resolved.company?.name).toBe('Sarvam AI');
    expect(resolved.needsRedirect).toBe(true);
    expect(getCompanyPath(resolved.company!)).toBe('/companies/sarvam-ai');
  });
});
