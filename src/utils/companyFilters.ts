import { CAREER_CATEGORIES, type CareerCategory, type Company, type CompanyFilterState, type CompanySortOption } from '../types/company';
import { searchCompanies } from './companySearch';
import {
  extractLocationHierarchy,
  matchesNormalizedLocation,
  type LocationHierarchyOptions,
} from './locationUtils';

export const DEFAULT_COMPANY_FILTER_STATE: CompanyFilterState = {
  query: '',
  category: 'All',
  country: 'All',
  state: 'All',
  location: 'All',
  workMode: 'All',
  industry: 'All',
};

// Expansions mapping canonical categories to sub-fields or related categories
const CANONICAL_CATEGORY_EXPANSIONS: Record<string, string[]> = {
  'Software Development': ['Software Development', 'Backend Development', 'Frontend Development'],
  'Web Development': ['Web Development', 'Frontend Development'],
  'Backend Development': ['Backend Development', 'Software Development'],
  'Frontend Development': ['Frontend Development', 'Web Development'],
  'Mobile Application Development': ['Mobile Application Development', 'iOS Development', 'Android Development'],
  'Data Science': ['Data Science', 'Data Science & Analytics'],
  'Artificial Intelligence': ['Artificial Intelligence', 'Artificial Intelligence & Machine Learning'],
  'Machine Learning': ['Machine Learning', 'Artificial Intelligence & Machine Learning'],
  'Cloud Computing': ['Cloud Computing', 'Cloud & DevOps'],
  'DevOps': ['DevOps', 'Cloud & DevOps'],
  'Quality Assurance': ['Quality Assurance', 'Quality Assurance & Testing'],
  'Marketing': ['Marketing', 'Digital Marketing'],
  'Engineering': ['Engineering', 'Software Development'],
};

export function matchesCompanyCategory(company: Company, selectedCategory: string): boolean {
  if (!selectedCategory || selectedCategory === 'All') return true;
  if (company.categories.includes(selectedCategory as CareerCategory)) return true;
  if (selectedCategory === 'Finance' && company.industry === 'Finance & Other Industries') return true;

  const expansions = CANONICAL_CATEGORY_EXPANSIONS[selectedCategory];
  if (expansions) {
    return company.categories.some((c) => expansions.includes(c));
  }

  return false;
}

export function filterCompanies(
  companies: Company[],
  filters: CompanyFilterState
): Company[] {
  const searched = searchCompanies(companies, filters.query);

  return searched.filter((company) => {
    if (!matchesCompanyCategory(company, filters.category)) {
      return false;
    }

    if (
      !matchesNormalizedLocation(company.locations, company.workModes, {
        country: filters.country,
        state: filters.state,
        location: filters.location,
      })
    ) {
      return false;
    }

    if (
      filters.workMode !== 'All' &&
      !company.workModes?.includes(filters.workMode as Company['workModes'][number])
    ) {
      return false;
    }

    if (filters.industry !== 'All' && company.industry !== filters.industry) {
      return false;
    }

    return true;
  });
}

export function sortCompanies(
  companies: Company[],
  sortBy: CompanySortOption = 'featured'
): Company[] {
  const copy = [...companies];

  if (sortBy === 'name') {
    return copy.sort((a, b) => a.name.localeCompare(b.name));
  }

  if (sortBy === 'latest') {
    return copy.sort((a, b) => b.lastVerified.localeCompare(a.lastVerified));
  }

  // Default: featured first, then newest verified
  return copy.sort((a, b) => {
    const featA = a.featured ? 1 : 0;
    const featB = b.featured ? 1 : 0;
    if (featA !== featB) return featB - featA;
    return b.lastVerified.localeCompare(a.lastVerified);
  });
}

export interface CompanyFilterOptions {
  industries: string[];
  countries: string[];
  statesByCountry: Record<string, string[]>;
  allStates: string[];
  locations: string[];
  workModes: string[];
  locationHierarchy: LocationHierarchyOptions;
}

export function getUniqueCompanyFilters(companies: Company[]): CompanyFilterOptions {
  const industrySet = new Set<string>();
  const workModeSet = new Set<string>();

  for (const comp of companies) {
    if (comp.industry) industrySet.add(comp.industry);
    for (const wm of comp.workModes ?? []) {
      workModeSet.add(wm);
    }
  }

  const locationHierarchy = extractLocationHierarchy(companies);

  return {
    industries: Array.from(industrySet).sort(),
    countries: locationHierarchy.countries,
    statesByCountry: locationHierarchy.statesByCountry,
    allStates: locationHierarchy.allStates,
    locations: ['Remote', 'India', ...locationHierarchy.cities],
    workModes: Array.from(workModeSet).sort(),
    locationHierarchy,
  };
}

export function getCategoryCounts(companies: Company[]): Record<string, number> {
  const counts: Record<string, number> = {};

  // Compute counts for canonical 20 categories using smart matching
  for (const cat of CAREER_CATEGORIES) {
    counts[cat] = companies.filter((c) => matchesCompanyCategory(c, cat)).length;
  }

  // Also retain raw counts for any specific category tagged directly
  for (const comp of companies) {
    for (const cat of comp.categories) {
      if (!counts[cat]) {
        counts[cat] = (counts[cat] ?? 0) + 1;
      }
    }
  }

  return counts;
}
