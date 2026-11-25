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
    document.title = 'Explore Opportunities — Opportunity Finder';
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
    if (!filters.includeExpired) chips.push({ key: 'includeExpired', label: 'Status', value: 'Active only' });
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

  const quickPillFilter = (field: keyof JobFilterState, value: string) => {
    updateUrlParams({
      ...filters,
      [field]: filters[field] === value ? 'All' : value,
    });
  };

  return (
    <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="border-b border-[#2B2E27] pb-6">
        <span className="editorial-tag text-[#85877D]">
          // LIVE DISCOVERY
        </span>
        <h1 className="mt-2 font-display text-2xl sm:text-4xl lg:text-5xl font-black uppercase tracking-tight text-[#F1F0E9]">
          EXPLORE OPPORTUNITIES
        </h1>
        <p className="mt-2 text-xs sm:text-sm text-[#B1B3A9] max-w-2xl">
          Discover verified internships, fresher roles, and corporate positions. Click apply to go straight to official company ATS pages.
        </p>

        {/* Quick Filter Bar without emojis */}
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => quickPillFilter('jobType', 'Internship')}
            className={`cursor-pointer rounded-sm px-3 py-1 font-mono text-xs font-bold transition-all ${
              filters.jobType === 'Internship'
                ? 'bg-[#C7FF43] text-[#111310]'
                : 'border border-[#2B2E27] bg-[#181A16] text-[#B1B3A9] hover:border-[#85877D] hover:text-[#F1F0E9]'
            }`}
          >
            INTERNSHIPS
          </button>
          <button
            type="button"
            onClick={() => quickPillFilter('experience', 'Fresher')}
            className={`cursor-pointer rounded-sm px-3 py-1 font-mono text-xs font-bold transition-all ${
              filters.experience === 'Fresher'
                ? 'bg-[#C7FF43] text-[#111310]'
                : 'border border-[#2B2E27] bg-[#181A16] text-[#B1B3A9] hover:border-[#85877D] hover:text-[#F1F0E9]'
            }`}
          >
            FRESHER / ENTRY
          </button>
          <button
            type="button"
            onClick={() => quickPillFilter('workMode', 'Remote')}
            className={`cursor-pointer rounded-sm px-3 py-1 font-mono text-xs font-bold transition-all ${
              filters.workMode === 'Remote'
                ? 'bg-[#C7FF43] text-[#111310]'
                : 'border border-[#2B2E27] bg-[#181A16] text-[#B1B3A9] hover:border-[#85877D] hover:text-[#F1F0E9]'
            }`}
          >
            REMOTE ONLY
          </button>
          <button
            type="button"
            onClick={() => quickPillFilter('category', 'Software Development')}
            className={`cursor-pointer rounded-sm px-3 py-1 font-mono text-xs font-bold transition-all ${
              filters.category === 'Software Development'
                ? 'bg-[#C7FF43] text-[#111310]'
                : 'border border-[#2B2E27] bg-[#181A16] text-[#B1B3A9] hover:border-[#85877D] hover:text-[#F1F0E9]'
            }`}
          >
            SOFTWARE ENGINEERING
          </button>
          <button
            type="button"
            onClick={() => quickPillFilter('category', 'UI/UX Design')}
            className={`cursor-pointer rounded-sm px-3 py-1 font-mono text-xs font-bold transition-all ${
              filters.category === 'UI/UX Design'
                ? 'bg-[#C7FF43] text-[#111310]'
                : 'border border-[#2B2E27] bg-[#181A16] text-[#B1B3A9] hover:border-[#85877D] hover:text-[#F1F0E9]'
            }`}
          >
            UI/UX DESIGN
          </button>
        </div>

        {/* Search & Sort Controls */}
        <div className="mt-5 flex flex-col gap-3 md:flex-row md:items-center">
          <div className="flex-1 min-w-0">
            <SearchBar
              value={filters.query}
              onChange={(query) => updateUrlParams({ ...filters, query })}
              location={filters.location}
              onLocationChange={(location) => updateUrlParams({ ...filters, location })}
              showLocationSelect
              showSubmitButton={false}
              inputId="jobs-page-search"
              placeholder="Search by role, company, skill (Swift, React, Python)..."
            />
          </div>

          <div className="flex items-center gap-2">
            {/* Mobile Filter Drawer Button */}
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
              aria-expanded={mobileFiltersOpen}
              className="inline-flex h-11 items-center gap-2 rounded-sm border border-[#2B2E27] bg-[#181A16] px-4 font-mono text-xs font-bold uppercase tracking-wider text-[#F1F0E9] lg:hidden shrink-0"
            >
              <SlidersHorizontal className="h-4 w-4 shrink-0 text-[#C7FF43]" aria-hidden="true" />
              <span>Filters</span>
              {activeFilterChips.length > 0 && (
                <span className="rounded-sm bg-[#C7FF43] px-1.5 py-0.2 font-mono text-[10px] font-bold text-[#111310]">
                  {activeFilterChips.length}
                </span>
              )}
            </button>

            {/* Sort Dropdown */}
            <div className="relative flex-1 sm:flex-initial flex items-center min-w-0">
              <ArrowUpDown
                className="pointer-events-none absolute left-3 h-3.5 w-3.5 shrink-0 text-[#85877D]"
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
                className="h-11 w-full sm:w-auto rounded-sm border border-[#2B2E27] bg-[#181A16] pl-9 pr-4 font-mono text-xs font-bold text-[#F1F0E9] focus:border-[#C7FF43] focus:outline-none"
              >
                <option value="latest">Sort: Latest Drops</option>
                <option value="company">Sort: Company (A–Z)</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid Layout */}
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Sidebar Filter Panel */}
        <div className={`${mobileFiltersOpen ? 'block' : 'hidden'} lg:col-span-3 lg:block h-fit`}>
          <FilterPanel
            filters={filters}
            options={filterOptions}
            onChange={(next) => updateUrlParams(next)}
            onClear={handleClearFilters}
            activeFilterCount={activeFilterChips.length}
          />
        </div>

        {/* Job Listings Column */}
        <div className="lg:col-span-9 min-w-0">
          {/* Active Chips & Result Counter */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-xs text-[#85877D]">
              SHOWING{' '}
              <span className="font-bold text-[#F1F0E9]">
                {filteredAndSortedJobs.length}
              </span>{' '}
              {filteredAndSortedJobs.length === 1 ? 'OPPORTUNITY' : 'OPPORTUNITIES'}
            </p>

            {activeFilterChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {activeFilterChips.map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => handleRemoveChip(chip.key)}
                    className="inline-flex items-center gap-1.5 rounded-sm border border-[#2B2E27] bg-[#181A16] px-2.5 py-1 font-mono text-xs text-[#B1B3A9] hover:border-[#C7FF43] hover:text-[#F1F0E9] transition-all cursor-pointer"
                  >
                    <span>
                      {chip.label}: <strong className="text-[#F1F0E9]">{chip.value}</strong>
                    </span>
                    <X className="h-3 w-3 shrink-0 text-[#85877D]" aria-hidden="true" />
                  </button>
                ))}

                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="font-mono text-xs text-[#C7FF43] underline hover:text-[#D4FF6B] cursor-pointer"
                >
                  Clear all
                </button>
              </div>
            )}
          </div>

          <JobList jobs={filteredAndSortedJobs} onResetFilters={handleClearFilters} />
        </div>
      </div>
    </div>
  );
}
