import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import seoRoutes from '../../data/seoRoutes.json';
import * as supabaseClientModule from '../../services/supabaseClient';
import {
  clearDiscoveryHistory,
  executeUnifiedDirectorySearch,
  fetchCompanyVerifiedOpportunities,
  loadDiscoveryHistory,
  saveDiscoveryHistory,
  UNIFIED_SEARCH_SUGGESTIONS,
} from '../../services/opportunityDiscoveryService';
import { NO_VERIFIED_OPENING_LABEL } from '../jobMatchingEngine';

describe('Unified Directory Discovery Service, History & SEO Consolidation', () => {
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

  it('consolidates directory discovery under /companies without a separate /discover SEO route', () => {
    expect(seoRoutes.companies.path).toBe('/companies');
    expect((seoRoutes as Record<string, unknown>).discover).toBeUndefined();
    expect(UNIFIED_SEARCH_SUGGESTIONS.length).toBeGreaterThanOrEqual(5);
  });

  it('persists, deduplicates, and clears recent discovery queries cleanly', () => {
    saveDiscoveryHistory('Backend engineer in Bengaluru');
    saveDiscoveryHistory('Remote React jobs');
    saveDiscoveryHistory('backend engineer in bengaluru');
    const saved = loadDiscoveryHistory();
    expect(saved[0]).toBe('backend engineer in bengaluru');
    expect(saved.length).toBe(2);
    expect(clearDiscoveryHistory()).toEqual([]);
    expect(loadDiscoveryHistory()).toEqual([]);
  });

  it('rejects completely empty search requests without invoking backend', async () => {
    const invokeSpy = vi.spyOn(supabaseClientModule, 'invokeEdgeFunction');
    const res = await executeUnifiedDirectorySearch({ query: '   ' });
    expect(res.data).toBeNull();
    expect(res.error).toBeTruthy();
    expect(invokeSpy).not.toHaveBeenCalled();
  });

  it('returns unique relevant company portals (zero fabricated vacancies) when Supabase is unconfigured', async () => {
    vi.spyOn(supabaseClientModule, 'getSupabaseStatus').mockReturnValue({
      isConfigured: false,
    });

    const res = await executeUnifiedDirectorySearch({
      query: 'Find iOS developer internships for freshers in India',
    });

    expect(res.error).toBeNull();
    expect(res.data).not.toBeNull();
    expect(res.data?.meta.searchMode).toBe('offline_directory');
    expect(res.data?.totalCompanies).toBeGreaterThan(0);
    expect(res.data?.totalMatchingOpportunities).toBe(0);

    const companyIds = res.data!.results.map((r) => r.company.id);
    expect(new Set(companyIds).size).toBe(companyIds.length);
    expect(
      res.data!.results.every(
        (r) =>
          !r.hasMatchingOpportunities &&
          r.matchingOpportunities.length === 0 &&
          r.vacancyStatusLabel === NO_VERIFIED_OPENING_LABEL,
      ),
    ).toBe(true);
  });

  it('resolves verified directory search browser-first from cached PostgREST opportunities without Edge Function cold starts', async () => {
    vi.spyOn(supabaseClientModule, 'getSupabaseStatus').mockReturnValue({
      isConfigured: true,
      url: 'https://example.supabase.co',
      keyType: 'publishable',
    });
    const invokeSpy = vi.spyOn(supabaseClientModule, 'invokeEdgeFunction');
    vi.spyOn(supabaseClientModule, 'postgrestFetch').mockResolvedValue({
      data: [
        {
          id: 'opp-live-1',
          company_id: 'COMP-596',
          company_name: 'Sarvam AI',
          title: 'Software Development Engineer 2, API Platform',
          description: 'Python and FastAPI backend services in Bengaluru.',
          job_category: 'Backend Development',
          domain: 'Software Engineering',
          required_skills: ['Python', 'FastAPI', 'PostgreSQL'],
          preferred_skills: [],
          experience_level: 'Mid-level',
          opportunity_type: 'Full-time Job',
          country: 'India',
          city: 'Bengaluru',
          work_mode: 'Onsite',
          original_source_url: 'https://jobs.ashbyhq.com/sarvam/test',
          official_application_url: 'https://jobs.ashbyhq.com/sarvam/test/application',
          source_type: 'ashby_api',
          verification_status: 'VERIFIED',
          is_active: true,
          last_verified_at: '2026-12-27T12:00:00Z',
        },
        {
          id: 'opp-unverified',
          company_id: 'COMP-999',
          company_name: 'Fake Corp',
          title: 'Python Backend',
          required_skills: ['Python'],
          preferred_skills: [],
          country: 'India',
          city: 'Bengaluru',
          original_source_url: 'https://example.com',
          official_application_url: 'https://example.com',
          source_type: 'official_career_page',
          verification_status: 'UNVERIFIED',
          is_active: true,
        },
      ],
      error: null,
    });

    const res = await executeUnifiedDirectorySearch({
      query: 'Backend engineer jobs in Bengaluru with Python',
    });

    expect(res.error).toBeNull();
    expect(res.data?.meta.searchMode).toBe('unified_fts');
    expect(invokeSpy).not.toHaveBeenCalled();
    const sarvam = res.data?.results.find((r) => r.company.name === 'Sarvam AI');
    expect(sarvam).toBeDefined();
    expect(sarvam?.matchingOpportunities.length).toBe(1);
    expect(sarvam?.matchingOpportunities[0].opportunity.verificationStatus).toBe('VERIFIED');
    expect(res.data?.results.some((r) => r.company.name === 'Fake Corp')).toBe(false);
  });

  it('loads and filters only non-expired VERIFIED openings for a single company directly via PostgREST without Edge Function overhead', async () => {
    vi.spyOn(supabaseClientModule, 'getSupabaseStatus').mockReturnValue({
      isConfigured: true,
      url: 'https://example.supabase.co',
      keyType: 'publishable',
    });
    const invokeSpy = vi.spyOn(supabaseClientModule, 'invokeEdgeFunction');
    vi.spyOn(supabaseClientModule, 'postgrestFetch').mockResolvedValue({
      data: [
        {
          id: 'opp-valid',
          company_id: 'COMP-642',
          company_name: 'Stripe',
          title: 'Backend Engineer',
          official_application_url: 'https://stripe.com/jobs/listing/backend/123',
          original_source_url: 'https://stripe.com/jobs',
          source_type: 'official_career_page',
          verification_status: 'VERIFIED',
          is_active: true,
        },
        {
          id: 'opp-expired',
          company_id: 'COMP-642',
          company_name: 'Stripe',
          title: 'Old Expired Role',
          official_application_url: 'https://stripe.com/jobs/listing/old/999',
          original_source_url: 'https://stripe.com/jobs',
          application_deadline: '2020-01-01T00:00:00Z',
          source_type: 'official_career_page',
          verification_status: 'VERIFIED',
          is_active: true,
        },
      ],
      error: null,
    });

    const { opportunities, error } = await fetchCompanyVerifiedOpportunities('COMP-642');
    expect(error).toBeNull();
    expect(invokeSpy).not.toHaveBeenCalled();
    expect(opportunities.map((o) => o.id)).toEqual(['opp-valid']);
  });
});
