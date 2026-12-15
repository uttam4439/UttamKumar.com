import { describe, expect, it } from 'vitest';
import {
  AI_SEARCH_SUGGESTIONS,
  clearAiSearchHistory,
  executeAiHybridSearch,
  loadAiSearchHistory,
  saveAiSearchHistory,
} from '../../services/aiSearchService';
import { parseNaturalLanguageSearchIntent } from '../searchIntentParser';

describe('parseNaturalLanguageSearchIntent', () => {
  it('extracts country, category, and role for iOS development in India', () => {
    const parsed = parseNaturalLanguageSearchIntent('Find iOS development companies in India');
    expect(parsed.isLikelyCompanyName).toBe(false);
    expect(parsed.country).toBe('India');
    expect(parsed.category).toBe('iOS Development');
    expect(parsed.jobRole).toBe('iOS Developer');
    expect(parsed.technologies).toContain('iOS');
    expect(parsed.inferredIntent.country).toBe('India');
    expect(parsed.unverifiedRequests).toEqual([]);
  });

  it('extracts startup company type and technologies for Java and React query', () => {
    const parsed = parseNaturalLanguageSearchIntent('Show me startups working with Java and React');
    expect(parsed.isLikelyCompanyName).toBe(false);
    expect(parsed.companyType).toBe('Startup');
    expect(parsed.technologies).toEqual(expect.arrayContaining(['Java', 'React']));
    expect(parsed.inferredIntent.companyType).toBe('Startup');
  });

  it('extracts Animation & VFX category without fabricating location filters', () => {
    const parsed = parseNaturalLanguageSearchIntent('Find animation companies with official career pages');
    expect(parsed.category).toBe('Animation & VFX');
    expect(parsed.jobRole).toBe('Animator & VFX Artist');
    expect(parsed.country).toBeNull();
  });

  it('extracts fresher and software opportunity intent accurately', () => {
    const parsed = parseNaturalLanguageSearchIntent('Freshers looking for software opportunities');
    expect(parsed.experienceLevel).toBe('Fresher / Entry-level');
    expect(parsed.opportunityType).toBe('Graduate / Fresher');
    expect(parsed.category).toBe('Software Development');
  });

  it('extracts remote internship constraints cleanly', () => {
    const parsed = parseNaturalLanguageSearchIntent('Find companies offering remote internships');
    expect(parsed.workMode).toBe('Remote');
    expect(parsed.opportunityType).toBe('Internship');
    expect(parsed.experienceLevel).toBe('Intern');
  });

  it('treats exact or misspelled standalone company names as entity lookups without stray filters', () => {
    const exact = parseNaturalLanguageSearchIntent('Infosys');
    expect(exact.isLikelyCompanyName).toBe(true);
    expect(exact.category).toBeNull();
    expect(exact.country).toBeNull();

    const typo = parseNaturalLanguageSearchIntent('Microsft');
    expect(typo.isLikelyCompanyName).toBe(true);
    expect(typo.category).toBeNull();
  });

  it('discloses unavailable salary, live vacancy, and visa sponsorship requests honestly', () => {
    const parsed = parseNaturalLanguageSearchIntent(
      'Companies paying 20 LPA salary with open iOS vacancies and visa sponsorship right now',
    );
    expect(parsed.category).toBe('iOS Development');
    expect(parsed.unverifiedRequests.length).toBeGreaterThanOrEqual(3);
    expect(parsed.unverifiedRequests.some((d) => /salary|compensation/i.test(d))).toBe(true);
    expect(parsed.unverifiedRequests.some((d) => /vacancy|openings/i.test(d))).toBe(true);
    expect(parsed.unverifiedRequests.some((d) => /visa/i.test(d))).toBe(true);
  });

  it('preserves explicit UI filter overrides separately from AI-inferred intent', () => {
    const parsed = parseNaturalLanguageSearchIntent('software companies', {
      country: 'United States',
      workMode: 'Remote',
      industry: 'Global Technology',
    });
    expect(parsed.explicitFilters).toEqual({
      country: 'United States',
      state: undefined,
      industry: 'Global Technology',
      category: undefined,
      workMode: 'Remote',
    });
    expect(parsed.country).toBe('United States');
    expect(parsed.workMode).toBe('Remote');
    expect(parsed.industry).toBe('Global Technology');
    expect(parsed.inferredIntent.category).toBe('Software Development');
  });
});

describe('aiSearchService', () => {
  it('provides curated natural-language search suggestions', () => {
    expect(AI_SEARCH_SUGGESTIONS.length).toBeGreaterThanOrEqual(5);
    expect(AI_SEARCH_SUGGESTIONS.some((s) => /iOS/i.test(s.query))).toBe(true);
  });

  it('handles local search history cleanly when storage is empty or cleared', () => {
    clearAiSearchHistory();
    expect(loadAiSearchHistory()).toEqual([]);
    const saved = saveAiSearchHistory('Remote internships');
    if (typeof window !== 'undefined' && window.localStorage) {
      expect(saved).toEqual(['Remote internships']);
      const cleared = clearAiSearchHistory();
      expect(cleared).toEqual([]);
    }
  });

  it('returns an explicit configuration/network error cleanly in offline test mode instead of mocking results', async () => {
    const res = await executeAiHybridSearch({ query: 'Find iOS development companies in India' });
    expect(res.data).toBeNull();
    expect(res.error).toBeTruthy();
  });
});
