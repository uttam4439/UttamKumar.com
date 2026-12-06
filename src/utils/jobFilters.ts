import type { Job, JobFilterState, JobSortOption } from '../types/job';
import { searchJobs } from './jobSearch';
import { getEffectiveJobStatus } from './jobValidation';
import {
  extractLocationHierarchy,
  matchesNormalizedLocation,
  type LocationHierarchyOptions,
} from './locationUtils';

export const DEFAULT_FILTER_STATE: JobFilterState = {
  query: '',
  jobType: 'All',
  experience: 'All',
  country: 'All',
  state: 'All',
  location: 'All',
  workMode: 'All',
  category: 'All',
  includeExpired: true,
};

const KNOWN_EXPERIENCE_ORDER = ['Fresher', '0-1 years', '1-3 years', '3-5 years', '5+ years'];

function matchesExperienceFilter(job: Job, selectedExperience: string): boolean {
  if (!selectedExperience || selectedExperience === 'All') return true;
  if (selectedExperience === 'Fresher') {
    return (
      job.experience === 'Fresher' ||
      job.eligibility.toLowerCase().includes('fresher')
    );
  }
  return job.experience === selectedExperience;
}

export function filterJobs(
  jobs: Job[],
  filters: JobFilterState,
  referenceDate: Date = new Date()
): Job[] {
  const searched = searchJobs(jobs, filters.query);

  return searched.filter((job) => {
    const effectiveStatus = getEffectiveJobStatus(job, referenceDate);

    if (!filters.includeExpired && effectiveStatus === 'expired') {
      return false;
    }

    if (filters.jobType !== 'All' && job.jobType !== filters.jobType) {
      return false;
    }

    if (!matchesExperienceFilter(job, filters.experience)) {
      return false;
    }

    if (
      !matchesNormalizedLocation(job.location, job.workMode, {
        country: filters.country,
        state: filters.state,
        location: filters.location,
      })
    ) {
      return false;
    }

    if (filters.workMode !== 'All' && job.workMode !== filters.workMode) {
      return false;
    }

    if (filters.category !== 'All' && job.category !== filters.category) {
      return false;
    }

    return true;
  });
}

export function sortJobs(
  jobs: Job[],
  sortBy: JobSortOption = 'latest',
  referenceDate: Date = new Date()
): Job[] {
  const copy = [...jobs];

  if (sortBy === 'company') {
    return copy.sort((a, b) => {
      const companyCmp = a.company.localeCompare(b.company);
      if (companyCmp !== 0) return companyCmp;
      return b.postedDate.localeCompare(a.postedDate);
    });
  }

  // Default: active first, then latest postedDate descending
  return copy.sort((a, b) => {
    const statusA = getEffectiveJobStatus(a, referenceDate) === 'expired' ? 1 : 0;
    const statusB = getEffectiveJobStatus(b, referenceDate) === 'expired' ? 1 : 0;
    if (statusA !== statusB) return statusA - statusB;
    return b.postedDate.localeCompare(a.postedDate);
  });
}

export interface JobFilterOptions {
  jobTypes: string[];
  experiences: string[];
  workModes: string[];
  categories: string[];
  countries: string[];
  statesByCountry: Record<string, string[]>;
  allStates: string[];
  locations: string[];
  locationHierarchy: LocationHierarchyOptions;
}

export function getUniqueFilterOptions(jobs: Job[]): JobFilterOptions {
  const jobTypes = Array.from(new Set(jobs.map((j) => j.jobType))).sort();
  const experiences = Array.from(new Set(jobs.map((j) => j.experience))).sort((a, b) => {
    const idxA = KNOWN_EXPERIENCE_ORDER.indexOf(a);
    const idxB = KNOWN_EXPERIENCE_ORDER.indexOf(b);
    return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
  });
  const workModes = Array.from(new Set(jobs.map((j) => j.workMode))).sort();
  const categories = Array.from(new Set(jobs.map((j) => j.category))).sort();

  const locationHierarchy = extractLocationHierarchy(jobs);
  const locations = ['India', 'Remote', ...locationHierarchy.cities];

  return {
    jobTypes,
    experiences,
    workModes,
    categories,
    countries: locationHierarchy.countries,
    statesByCountry: locationHierarchy.statesByCountry,
    allStates: locationHierarchy.allStates,
    locations,
    locationHierarchy,
  };
}

export function getPopularCategories(jobs: Job[], referenceDate: Date = new Date()) {
  const counts = new Map<string, number>();
  for (const job of jobs) {
    if (getEffectiveJobStatus(job, referenceDate) === 'expired') continue;
    counts.set(job.category, (counts.get(job.category) ?? 0) + 1);
  }

  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export function getPopularCompanies(jobs: Job[], referenceDate: Date = new Date()) {
  const map = new Map<string, { name: string; activeCount: number; locations: Set<string> }>();
  for (const job of jobs) {
    if (getEffectiveJobStatus(job, referenceDate) === 'expired') continue;
    const entry = map.get(job.company) ?? {
      name: job.company,
      activeCount: 0,
      locations: new Set<string>(),
    };
    entry.activeCount += 1;
    if (job.location) entry.locations.add(job.location);
    map.set(job.company, entry);
  }

  return Array.from(map.values())
    .map((item) => ({
      name: item.name,
      activeCount: item.activeCount,
      locations: Array.from(item.locations),
    }))
    .sort((a, b) => b.activeCount - a.activeCount || a.name.localeCompare(b.name));
}
