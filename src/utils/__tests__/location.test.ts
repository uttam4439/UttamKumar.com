import { describe, expect, it } from 'vitest';
import { ALL_COMPANIES } from '../../data/companiesRepository';
import { ALL_JOBS } from '../../data/jobsRepository';
import {
  DEFAULT_COMPANY_FILTER_STATE,
  filterCompanies,
  getUniqueCompanyFilters,
} from '../companyFilters';
import { DEFAULT_FILTER_STATE, filterJobs } from '../jobFilters';
import {
  extractLocationHierarchy,
  getAvailableStatesForCountry,
  matchesNormalizedLocation,
  normalizeCountryName,
  normalizeStateName,
  parseLocation,
  resolveCountryStateChange,
} from '../locationUtils';

describe('Normalized Country & State Location Filtering', () => {
  it('normalizes country and state name variations without duplicates', () => {
    expect(normalizeCountryName('in')).toBe('India');
    expect(normalizeCountryName('INDIA')).toBe('India');
    expect(normalizeCountryName('USA')).toBe('United States');
    expect(normalizeCountryName('U.S.A.')).toBe('United States');
    expect(normalizeCountryName('uk')).toBe('United Kingdom');
    expect(normalizeCountryName('Global')).toBe('Global');

    expect(normalizeStateName('karnataka')).toBe('Karnataka');
    expect(normalizeStateName('Bangalore')).toBe('Karnataka');
    expect(normalizeStateName('Bengaluru')).toBe('Karnataka');
    expect(normalizeStateName('maharastra')).toBe('Maharashtra');
    expect(normalizeStateName('Tamilnadu')).toBe('Tamil Nadu');
    expect(normalizeStateName('Delhi NCR')).toBe('Delhi');
    expect(normalizeStateName('gurgaon')).toBe('Haryana');
  });

  it('parses city/state/country patterns and handles missing, null, or malformed inputs gracefully', () => {
    expect(parseLocation('Bengaluru, India')).toMatchObject({
      city: 'Bengaluru',
      state: 'Karnataka',
      country: 'India',
      isRemote: false,
      isGlobal: false,
    });

    expect(parseLocation('Bangalore, IN')).toMatchObject({
      city: 'Bengaluru',
      state: 'Karnataka',
      country: 'India',
    });

    expect(parseLocation('San Francisco, CA, USA')).toMatchObject({
      city: 'San Francisco',
      state: 'California',
      country: 'United States',
    });

    expect(parseLocation('Remote')).toMatchObject({
      isRemote: true,
      isGlobal: false,
    });

    expect(parseLocation('Global')).toMatchObject({
      country: 'Global',
      isGlobal: true,
    });

    expect(parseLocation(null)).toEqual({ raw: '', isRemote: false, isGlobal: false });
    expect(parseLocation(undefined)).toEqual({ raw: '', isRemote: false, isGlobal: false });
    expect(parseLocation('   ')).toEqual({ raw: '', isRemote: false, isGlobal: false });
  });

  it('extracts deduplicated countries and country-dependent states from dataset', () => {
    const mockRecords = [
      { locations: ['bengaluru, india', 'Bangalore, IN'] },
      { locations: ['Mumbai, India', 'Pune, Maharastra, India'] },
      { locations: ['San Francisco, CA, USA'] },
      { locations: ['Global', 'Remote', null, ''] as unknown as string[] },
    ];

    const hierarchy = extractLocationHierarchy(mockRecords);
    expect(hierarchy.countries).toEqual(['India', 'United States', 'Global']);
    expect(getAvailableStatesForCountry(hierarchy, 'India')).toEqual([
      'Karnataka',
      'Maharashtra',
    ]);
    expect(getAvailableStatesForCountry(hierarchy, 'United States')).toEqual(['California']);
    expect(getAvailableStatesForCountry(hierarchy, 'Global')).toEqual([]);
  });

  it('resets incompatible state when changing country and keeps compatible state', () => {
    const hierarchy = extractLocationHierarchy([
      { locations: ['Bengaluru, India', 'Mumbai, India'] },
      { locations: ['San Francisco, CA, USA'] },
      { locations: ['Global'] },
    ]);

    // India -> USA should reset Karnataka to All
    expect(resolveCountryStateChange('Karnataka', 'United States', hierarchy)).toEqual({
      country: 'United States',
      state: 'All',
    });

    // India -> Global (no states) should reset Maharashtra to All
    expect(resolveCountryStateChange('Maharashtra', 'Global', hierarchy)).toEqual({
      country: 'Global',
      state: 'All',
    });

    // All -> India keeps Karnataka because Karnataka belongs to India
    expect(resolveCountryStateChange('Karnataka', 'India', hierarchy)).toEqual({
      country: 'India',
      state: 'Karnataka',
    });
  });

  it('prevents cross-location false positives and empty-location leaks', () => {
    // Company has Bengaluru (India) and New York (USA); selecting India + New York must NOT match
    const multiLoc = ['Bengaluru, India', 'New York, United States'];
    expect(
      matchesNormalizedLocation(multiLoc, ['Hybrid'], {
        country: 'India',
        state: 'New York',
      })
    ).toBe(false);

    expect(
      matchesNormalizedLocation(multiLoc, ['Hybrid'], {
        country: 'United States',
        state: 'New York',
      })
    ).toBe(true);

    // City collision: Mumbai vs Navi Mumbai
    expect(
      matchesNormalizedLocation(['Navi Mumbai, India'], ['On-site'], {
        location: 'Mumbai',
      })
    ).toBe(false);

    // Missing/empty locations never crash and don't match specific countries/states
    expect(matchesNormalizedLocation([], ['Hybrid'], { country: 'India' })).toBe(false);
    expect(matchesNormalizedLocation(null, undefined, { country: 'All', state: 'All' })).toBe(true);
  });

  it('filters ALL_COMPANIES accurately by country, state, and combined filters', () => {
    const opts = getUniqueCompanyFilters(ALL_COMPANIES);
    expect(opts.countries).toContain('India');
    expect(opts.countries).toContain('Global');
    expect(opts.statesByCountry['India']).toContain('Karnataka');
    expect(opts.statesByCountry['India']).toContain('Maharashtra');

    const karnatakaTech = filterCompanies(ALL_COMPANIES, {
      ...DEFAULT_COMPANY_FILTER_STATE,
      country: 'India',
      state: 'Karnataka',
      category: 'Software Development',
    });
    expect(karnatakaTech.length).toBeGreaterThan(0);
    expect(
      karnatakaTech.every((c) =>
        matchesNormalizedLocation(c.locations, c.workModes, {
          country: 'India',
          state: 'Karnataka',
        })
      )
    ).toBe(true);

    const globalOnly = filterCompanies(ALL_COMPANIES, {
      ...DEFAULT_COMPANY_FILTER_STATE,
      country: 'Global',
    });
    expect(globalOnly.some((c) => c.name === 'OpenAI')).toBe(true);
    expect(globalOnly.some((c) => c.name === 'Brave')).toBe(true);
  });

  it('filters ALL_JOBS accurately by country and state without overriding other filters', () => {
    const maharashtraJobs = filterJobs(ALL_JOBS, {
      ...DEFAULT_FILTER_STATE,
      country: 'India',
      state: 'Maharashtra',
    });
    expect(maharashtraJobs.length).toBeGreaterThan(0);
    expect(
      maharashtraJobs.every(
        (j) => j.location.includes('Mumbai') || j.location.includes('Pune')
      )
    ).toBe(true);
  });
});
