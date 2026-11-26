import { describe, expect, it } from 'vitest';
import { ALL_COMPANIES } from '../../data/companiesRepository';
import { ALL_JOBS } from '../../data/jobsRepository';
import { CAREER_CATEGORIES } from '../../types/company';
import {
  DEFAULT_COMPANY_FILTER_STATE,
  filterCompanies,
  getCategoryCounts,
  getUniqueCompanyFilters,
  sortCompanies,
} from '../companyFilters';
import { findCompanyById, searchCompanies } from '../companySearch';
import { isValidHttpUrl } from '../jobValidation';
import { fetchCompanies, fetchCompanyById } from '../../services/companiesService';
import { fetchJobs, fetchJobById } from '../../services/jobsService';
import { submitOpportunity } from '../../services/submissionService';

describe('Company Directory & Career Category Logic', () => {
  it('contains authentic corporate entries from the Indian companies dataset', () => {
    expect(ALL_COMPANIES.length).toBeGreaterThanOrEqual(50);
  });

  it('searches companies across name, industry, categories, description, and famousFor', () => {
    const tcsResults = searchCompanies(ALL_COMPANIES, 'TCS');
    expect(tcsResults.length).toBeGreaterThanOrEqual(1);
    expect(tcsResults[0].id).toBe('COMP-001');

    // Search by famousFor keyword (e.g. UPI, semiconductor, CRM)
    const upiResults = searchCompanies(ALL_COMPANIES, 'UPI');
    expect(upiResults.length).toBeGreaterThanOrEqual(1);
    expect(upiResults.some((c) => c.name === 'PhonePe')).toBe(true);

    const aiResults = searchCompanies(ALL_COMPANIES, 'Machine Learning');
    expect(aiResults.length).toBeGreaterThanOrEqual(1);

    const locationSearch = searchCompanies(ALL_COMPANIES, 'Hyderabad');
    expect(locationSearch.length).toBeGreaterThanOrEqual(5);

    expect(searchCompanies(ALL_COMPANIES, '   ').length).toBe(ALL_COMPANIES.length);
  });

  it('filters companies by career category accurately', () => {
    const iosCompanies = filterCompanies(ALL_COMPANIES, {
      ...DEFAULT_COMPANY_FILTER_STATE,
      category: 'iOS Development',
    });
    expect(iosCompanies.length).toBeGreaterThan(0);
    expect(iosCompanies.every((c) => c.categories.includes('iOS Development'))).toBe(true);

    const fresherCompanies = filterCompanies(ALL_COMPANIES, {
      ...DEFAULT_COMPANY_FILTER_STATE,
      category: 'Graduate & Fresher Opportunities',
    });
    expect(fresherCompanies.length).toBeGreaterThanOrEqual(5);
    expect(fresherCompanies.every((c) => c.categories.includes('Graduate & Fresher Opportunities'))).toBe(true);
  });

  it('filters companies by work mode, location, and industry in combination', () => {
    const remoteTech = filterCompanies(ALL_COMPANIES, {
      query: '',
      category: 'Software Development',
      location: 'Remote',
      workMode: 'Remote',
      industry: 'All',
    });
    expect(remoteTech.length).toBeGreaterThan(0);
    expect(
      remoteTech.every(
        (c) => c.categories.includes('Software Development') && c.workModes.includes('Remote')
      )
    ).toBe(true);
  });

  it('sorts companies by featured, recently verified, and alphabetically', () => {
    const byFeatured = sortCompanies(ALL_COMPANIES, 'featured');
    expect(byFeatured[0].featured).toBe(true);

    const byName = sortCompanies(ALL_COMPANIES, 'name');
    expect(byName[0].name.localeCompare(byName[1].name)).toBeLessThanOrEqual(0);

    const byLatest = sortCompanies(ALL_COMPANIES, 'latest');
    expect(byLatest[0].lastVerified.localeCompare(byLatest[byLatest.length - 1].lastVerified)).toBeGreaterThanOrEqual(0);
  });

  it('calculates counts across defined career categories accurately', () => {
    const counts = getCategoryCounts(ALL_COMPANIES);
    for (const cat of CAREER_CATEGORIES) {
      expect(typeof (counts[cat] ?? 0)).toBe('number');
    }
    expect((counts['Software Development'] ?? 0)).toBeGreaterThan(0);
  });

  it('extracts unique filter options cleanly including the 4 CSV categories', () => {
    const filters = getUniqueCompanyFilters(ALL_COMPANIES);
    expect(filters.industries).toContain('IT Services & Consulting');
    expect(filters.industries).toContain('Indian Product & Startup');
    expect(filters.industries).toContain('Global Technology');
    expect(filters.industries).toContain('Finance & Other Industries');
    expect(filters.locations).toContain('Remote');
    expect(filters.locations).toContain('India');
  });

  it('ensures all 50 company records in companies.json have valid HTTPS URLs and ISO dates', () => {
    const seenIds = new Set<string>();
    const seenUrls = new Set<string>();

    for (const comp of ALL_COMPANIES) {
      expect(seenIds.has(comp.id)).toBe(false);
      seenIds.add(comp.id);

      expect(isValidHttpUrl(comp.careersUrl)).toBe(true);
      expect(comp.careersUrl.startsWith('https://')).toBe(true);

      const normalizedUrl = comp.careersUrl.toLowerCase().replace(/\/+$/, '');
      expect(seenUrls.has(normalizedUrl)).toBe(false);
      seenUrls.add(normalizedUrl);

      expect(comp.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(comp.categories.length).toBeGreaterThan(0);
      expect(comp.workModes.length).toBeGreaterThan(0);
      expect(comp.locations.length).toBeGreaterThan(0);
      expect(comp.famousFor && comp.famousFor.length > 0).toBe(true);
    }
  });

  it('locates companies accurately by ID with case insensitivity via findCompanyById', () => {
    const tcs = findCompanyById(ALL_COMPANIES, 'COMP-001');
    expect(tcs).toBeDefined();
    expect(tcs?.name).toBe('Tata Consultancy Services (TCS)');

    const tcsLower = findCompanyById(ALL_COMPANIES, 'comp-001');
    expect(tcsLower).toBeDefined();
    expect(tcsLower?.id).toBe('COMP-001');

    const nonExistent = findCompanyById(ALL_COMPANIES, 'COMP-999');
    expect(nonExistent).toBeUndefined();

    const empty = findCompanyById(ALL_COMPANIES, '');
    expect(empty).toBeUndefined();
  });

  it('validates the complete 20 canonical career category system', () => {
    expect(CAREER_CATEGORIES.length).toBe(20);
    const expectedCategories = [
      'Software Development',
      'Mobile Application Development',
      'Web Development',
      'Backend Development',
      'Frontend Development',
      'UI/UX Design',
      'Data Science',
      'Artificial Intelligence',
      'Machine Learning',
      'Cybersecurity',
      'Cloud Computing',
      'DevOps',
      'Quality Assurance',
      'Product Management',
      'Business & Management',
      'Finance',
      'Marketing',
      'Human Resources',
      'Engineering',
      'Internships',
    ];

    for (const cat of expectedCategories) {
      expect(CAREER_CATEGORIES).toContain(cat);
    }
  });

  it('verifies Supabase data service resilient offline fallback to local repository', async () => {
    // When Supabase environment variables are missing, fetchCompanies must return static ALL_COMPANIES
    const companiesResult = await fetchCompanies();
    expect(companiesResult.source).toBe('fallback');
    expect(companiesResult.companies.length).toBe(ALL_COMPANIES.length);

    // fetchCompanyById fallback
    const singleCompany = await fetchCompanyById('COMP-001');
    expect(singleCompany.source).toBe('fallback');
    expect(singleCompany.company?.id).toBe('COMP-001');

    // fetchJobs fallback
    const jobsResult = await fetchJobs();
    expect(jobsResult.source).toBe('fallback');
    expect(jobsResult.jobs.length).toBe(ALL_JOBS.length);

    // fetchJobById fallback
    const singleJob = await fetchJobById('SAMPLE-001');
    expect(singleJob.source).toBe('fallback');
    expect(singleJob.job?.id).toBe('SAMPLE-001');

    // submitOpportunity offline queueing
    const submissionResult = await submitOpportunity({
      submissionType: 'submit',
      fullName: 'Test Candidate',
      email: 'test@example.com',
      companyName: 'Acme Test Corp',
      officialUrl: 'https://acme.example.com/careers',
      message: 'Verified enterprise tech company.',
    });
    expect(submissionResult.success).toBe(true);
    expect(submissionResult.persisted).toBe('local_queued');
  });
});
