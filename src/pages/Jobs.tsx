import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowUpDown, SlidersHorizontal, X } from 'lucide-react';
import { FilterPanel } from '../components/FilterPanel';
import { JobList } from '../components/JobList';
import { SearchBar } from '../components/SearchBar';
import { ALL_JOBS } from '../data/jobsRepository';
import type { JobFilterState, JobSortOption } from '../types/job';
import {
  DEFAULT_FILTER_STATE,
  filterJobs,
  getUniqueFilterOptions,
  sortJobs,
} from '../utils/jobFilters';

export function Jobs() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    document.title = 'Browse Opportunities — Opportunity Finder';
  }, []);

  const filters: JobFilterState = useMemo(
    () => ({
      query: searchParams.get('q') ?? '',
      jobType: searchParams.get('jobType') ?? 'All',
      experience: searchParams.get('experience') ?? 'All',
      location: searchParams.get('location') ?? 'All',
      workMode: searchParams.get('workMode') ?? 'All',
      category: searchParams.get('category') ?? 'All',
      includeExpired: searchParams.get('expired') !== 'false',
    }),
    [searchParams]
  );

  const sortBy: JobSortOption =
    searchParams.get('sort') === 'company' ? 'company' : 'latest';

  const filterOptions = useMemo(() => getUniqueFilterOptions(ALL_JOBS), []);

  const updateUrlParams = (nextFilters: JobFilterState, nextSort: JobSortOption = sortBy) => {
    const params = new URLSearchParams();
    if (nextFilters.query.trim()) params.set('q', nextFilters.query);
    if (nextFilters.jobType !== 'All') params.set('jobType', nextFilters.jobType);
    if (nextFilters.experience !== 'All') params.set('experience', nextFilters.experience);
    if (nextFilters.location !== 'All') params.set('location', nextFilters.location);
    if (nextFilters.workMode !== 'All') params.set('workMode', nextFilters.workMode);
    if (nextFilters.category !== 'All') params.set('category', nextFilters.category);
    if (!nextFilters.includeExpired) params.set('expired', 'false');
    if (nextSort !== 'latest') params.set('sort', nextSort);
    setSearchParams(params, { replace: true });
  };

  const filteredAndSortedJobs = useMemo(() => {
    const filtered = filterJobs(ALL_JOBS, filters);
    return sortJobs(filtered, sortBy);
  }, [filters, sortBy]);

  const activeFilterChips = useMemo(() => {
    const chips: { key: keyof JobFilterState; label: string; value: string }[] = [];
    if (filters.jobType !== 'All') chips.push({ key: 'jobType', label: 'Type', value: filters.jobType });
    if (filters.experience !== 'All') chips.push({ key: 'experience', label: 'Experience', value: filters.experience });
    if (filters.location !== 'All') chips.push({ key: 'location', label: 'Location', value: filters.location });
    if (filters.workMode !== 'All') chips.push({ key: 'workMode', label: 'Mode', value: filters.workMode });
    if (filters.category !== 'All') chips.push({ key: 'category', label: 'Category', value: filters.category });
    if (!filters.includeExpired) chips.push({ key: 'includeExpired', label: 'Status', value: 'Active & Unverified only' });
    return chips;
  }, [filters]);

  const handleClearFilters = () => {
    updateUrlParams({ ...DEFAULT_FILTER_STATE, query: '' }, sortBy);
  };

  const handleRemoveChip = (key: keyof JobFilterState) => {
    if (key === 'includeExpired') {
      updateUrlParams({ ...filters, includeExpired: true });
    } else {
      updateUrlParams({ ...filters, [key]: 'All' });
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="border-b border-[var(--border-subtle)] pb-6">
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
          Explore Opportunities
        </h1>
        <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
          Search across roles, companies, skills, and locations. All applications redirect directly
          to official company portals.
        </p>

        <div className="mt-5 flex flex-col gap-3 md:flex-row md:items-center">
          <div className="flex-1">
            <SearchBar
              value={filters.query}
              onChange={(query) => updateUrlParams({ ...filters, query })}
              inputId="jobs-page-search"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
              aria-expanded={mobileFiltersOpen}
              className="inline-flex h-12 items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--text-primary)] lg:hidden"
            >
              <SlidersHorizontal className="h-4 w-4 text-[var(--accent-text)]" aria-hidden="true" />
              Filters
              {activeFilterChips.length > 0 && (
                <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--accent-text)]">
                  {activeFilterChips.length}
                </span>
              )}
            </button>

            <div className="relative flex items-center">
              <ArrowUpDown
                className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <label htmlFor="sort-jobs-select" className="sr-only">
                Sort opportunities
              </label>
              <select
                id="sort-jobs-select"
                value={sortBy}
                onChange={(e) =>
                  updateUrlParams(filters, e.target.value as JobSortOption)
                }
                className="h-12 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-9 pr-4 text-sm font-medium text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              >
                <option value="latest">Sort: Latest Posted</option>
                <option value="company">Sort: Company (A–Z)</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className={`${mobileFiltersOpen ? 'block' : 'hidden'} lg:col-span-3 lg:block`}>
          <FilterPanel
            filters={filters}
            options={filterOptions}
            onChange={(next) => updateUrlParams(next)}
            onClear={handleClearFilters}
            activeFilterCount={activeFilterChips.length}
          />
        </div>

        <div className="lg:col-span-9">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-[var(--text-secondary)]">
              Showing{' '}
              <span className="font-semibold text-[var(--text-primary)]">
                {filteredAndSortedJobs.length}
              </span>{' '}
              {filteredAndSortedJobs.length === 1 ? 'opportunity' : 'opportunities'}
            </p>

            {activeFilterChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {activeFilterChips.map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => handleRemoveChip(chip.key)}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
                  >
                    <span>
                      {chip.label}: {chip.value}
                    </span>
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <JobList jobs={filteredAndSortedJobs} onResetFilters={handleClearFilters} />
        </div>
      </div>
    </div>
  );
}
