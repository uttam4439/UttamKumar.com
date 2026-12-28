import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpDown, ChevronDown, SlidersHorizontal, X } from 'lucide-react';
import { FilterPanel } from '../components/FilterPanel';
import { JobList } from '../components/JobList';
import { SearchBar } from '../components/SearchBar';
import { SelectDropdown } from '../components/SelectDropdown';
import { VERIFIED_JOBS, VERIFIED_OPPORTUNITIES } from '../data/verifiedOpportunitiesRepository';
import type { JobFilterState, JobSortOption } from '../types/job';
import {
  DEFAULT_FILTER_STATE,
  filterJobs,
  getUniqueFilterOptions,
  sortJobs,
} from '../utils/jobFilters';
import {
  getAvailableStatesForCountry,
  normalizeCountryName,
  normalizeStateName,
  parseLocation,
  resolveCountryStateChange,
} from '../utils/locationUtils';
import { buildVerifiedJobsIndexSeoData } from '../utils/seoMetadata';
import { usePageSeo } from '../hooks/usePageSeo';
import seoRoutes from '../data/seoRoutes.json';

const JOBS_PAGE_BATCH_SIZE = 24;

const CURATED_DOMAIN_HUBS = [
  { label: 'Software Engineering', to: '/categories/software-companies' },
  { label: 'iOS & Mobile', to: '/categories/mobile-development' },
  { label: 'Java Developer', to: '/categories/java-developer' },
  { label: 'Frontend & React', to: '/categories/web-development' },
  { label: 'AI / Machine Learning', to: '/categories/ai-machine-learning' },
  { label: 'Data & Analytics', to: '/categories/data-science' },
  { label: 'UI/UX Design', to: '/categories/design' },
  { label: 'Internships', to: '/categories/internships' },
];

export function Jobs() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(JOBS_PAGE_BATCH_SIZE);

  const hasQueryParams = searchParams.toString().length > 0;

  usePageSeo(
    buildVerifiedJobsIndexSeoData({
      opportunities: VERIFIED_OPPORTUNITIES,
      title: seoRoutes.jobs.title,
      description: seoRoutes.jobs.description,
      hasQueryParams,
    }),
  );

  const filterOptions = useMemo(() => getUniqueFilterOptions(VERIFIED_JOBS), []);

  const filters: JobFilterState = useMemo(() => {
    const rawCountry = searchParams.get('country');
    const rawState = searchParams.get('state');
    const rawLocation = searchParams.get('location') ?? 'All';
    const rawWorkMode = searchParams.get('workMode') ?? 'All';

    let country = rawCountry ? (normalizeCountryName(rawCountry) ?? rawCountry) : 'All';
    let state = rawState ? (normalizeStateName(rawState, country === 'All' ? undefined : country) ?? rawState) : 'All';
    let location = rawLocation;
    let workMode = rawWorkMode;

    if (!rawCountry && !rawState && rawLocation && rawLocation !== 'All') {
      const parsed = parseLocation(rawLocation);
      if (parsed.isRemote && !parsed.country && workMode === 'All') {
        workMode = 'Remote';
        location = 'All';
      } else if (parsed.country && !parsed.state && !parsed.city) {
        country = parsed.country;
        location = 'All';
      } else if (parsed.state) {
        if (parsed.country) country = parsed.country;
        state = parsed.state;
        if (!parsed.city || parsed.city.toLowerCase() === parsed.state.toLowerCase()) {
          location = 'All';
        }
      }
    }

    if (country !== 'All' && state !== 'All') {
      const validStates = getAvailableStatesForCountry(filterOptions.locationHierarchy, country);
      if (!validStates.includes(state)) {
        state = 'All';
      }
    }

    return {
      query: searchParams.get('q') ?? '',
      jobType: searchParams.get('jobType') ?? 'All',
      experience: searchParams.get('experience') ?? 'All',
      country,
      state,
      location,
      workMode,
      category: searchParams.get('category') ?? 'All',
      includeExpired: searchParams.get('expired') !== 'false',
    };
  }, [searchParams, filterOptions.locationHierarchy]);

  const sortBy: JobSortOption =
    searchParams.get('sort') === 'company' ? 'company' : 'latest';

  const updateUrlParams = (nextFilters: JobFilterState, nextSort: JobSortOption = sortBy) => {
    const params = new URLSearchParams();
    if (nextFilters.query.trim()) params.set('q', nextFilters.query);
    if (nextFilters.jobType !== 'All') params.set('jobType', nextFilters.jobType);
    if (nextFilters.experience !== 'All') params.set('experience', nextFilters.experience);
    if (nextFilters.country && nextFilters.country !== 'All') params.set('country', nextFilters.country);
    if (nextFilters.state && nextFilters.state !== 'All') params.set('state', nextFilters.state);
    if (nextFilters.location && nextFilters.location !== 'All') params.set('location', nextFilters.location);
    if (nextFilters.workMode !== 'All') params.set('workMode', nextFilters.workMode);
    if (nextFilters.category !== 'All') params.set('category', nextFilters.category);
    if (!nextFilters.includeExpired) params.set('expired', 'false');
    if (nextSort !== 'latest') params.set('sort', nextSort);
    setSearchParams(params, { replace: true });
  };

  const filteredAndSortedJobs = useMemo(() => {
    const filtered = filterJobs(VERIFIED_JOBS, filters);
    return sortJobs(filtered, sortBy);
  }, [filters, sortBy]);

  const activeFilterChips = useMemo(() => {
    const chips: { key: keyof JobFilterState; label: string; value: string }[] = [];
    if (filters.jobType !== 'All') chips.push({ key: 'jobType', label: 'Type', value: filters.jobType });
    if (filters.experience !== 'All') chips.push({ key: 'experience', label: 'Experience', value: filters.experience });
    if (filters.country && filters.country !== 'All') chips.push({ key: 'country', label: 'Country', value: filters.country });
    if (filters.state && filters.state !== 'All') chips.push({ key: 'state', label: 'State', value: filters.state });
    if (filters.location && filters.location !== 'All') chips.push({ key: 'location', label: 'City', value: filters.location });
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
    } else if (key === 'country') {
      const resolved = resolveCountryStateChange(
        filters.state ?? 'All',
        'All',
        filterOptions.locationHierarchy
      );
      updateUrlParams({ ...filters, country: resolved.country, state: resolved.state });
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
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 text-[#292D29]">
      {/* Header */}
      <div className="border-b border-[#C9D0B6] pb-6">
        <span className="editorial-tag text-[#567254] normal-case tracking-normal font-semibold">
          Verified Official Openings
        </span>
        <h1 className="mt-2 font-display text-[clamp(1.5rem,4.5vw,3rem)] font-bold tracking-tight text-[#344B38] leading-[1.12] text-balance">
          Explore Verified Opportunities
        </h1>
        <p className="mt-2 text-[13.5px] sm:text-sm text-[#585E53] max-w-[66ch] leading-relaxed text-pretty">
          Browse <strong className="text-[#344B38]">{VERIFIED_JOBS.length} verified active roles</strong> sourced from official corporate ATS feeds and employer career portals — or explore our{' '}
          <Link to="/companies" className="font-semibold text-[#344B38] underline hover:text-[#567254]">
            743 Verified Company Portals
          </Link>
          . Zero middlemen and zero application fees.
        </p>

        {/* Domain Hubs Strip */}
        <nav aria-label="Domain Career Hubs" className="mt-4 flex flex-wrap gap-1.5">
          {CURATED_DOMAIN_HUBS.map((hub) => (
            <Link
              key={hub.to}
              to={hub.to}
              className="inline-flex items-center rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-2.5 py-1 font-mono text-[11px] font-medium text-[#344B38] hover:border-[#789575] hover:bg-[#E5E8CE] transition-colors"
            >
              {hub.label}
            </Link>
          ))}
        </nav>

        {/* Quick Filter Bar without emojis */}
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => quickPillFilter('jobType', 'Internship')}
            className={`cursor-pointer rounded-sm px-3 py-1 font-mono text-xs font-bold transition-colors ${
              filters.jobType === 'Internship'
                ? 'bg-[#344B38] text-[#F7F7EF]'
                : 'border border-[#C9D0B6] bg-[#F7F7EF] text-[#344B38] hover:border-[#789575] hover:bg-[#EEF1DF]'
            }`}
          >
            Internships
          </button>
          <button
            type="button"
            onClick={() => quickPillFilter('experience', 'Fresher')}
            className={`cursor-pointer rounded-sm px-3 py-1 font-mono text-xs font-bold transition-colors ${
              filters.experience === 'Fresher'
                ? 'bg-[#344B38] text-[#F7F7EF]'
                : 'border border-[#C9D0B6] bg-[#F7F7EF] text-[#344B38] hover:border-[#789575] hover:bg-[#EEF1DF]'
            }`}
          >
            Fresher &amp; Entry Level
          </button>
          <button
            type="button"
            onClick={() => quickPillFilter('workMode', 'Remote')}
            className={`cursor-pointer rounded-sm px-3 py-1 font-mono text-xs font-bold transition-colors ${
              filters.workMode === 'Remote'
                ? 'bg-[#344B38] text-[#F7F7EF]'
                : 'border border-[#C9D0B6] bg-[#F7F7EF] text-[#344B38] hover:border-[#789575] hover:bg-[#EEF1DF]'
            }`}
          >
            Remote Only
          </button>
          <button
            type="button"
            onClick={() => quickPillFilter('category', 'Software Development')}
            className={`cursor-pointer rounded-sm px-3 py-1 font-mono text-xs font-bold transition-colors ${
              filters.category === 'Software Development'
                ? 'bg-[#344B38] text-[#F7F7EF]'
                : 'border border-[#C9D0B6] bg-[#F7F7EF] text-[#344B38] hover:border-[#789575] hover:bg-[#EEF1DF]'
            }`}
          >
            Software Engineering
          </button>
          <button
            type="button"
            onClick={() => quickPillFilter('category', 'UI/UX Design')}
            className={`cursor-pointer rounded-sm px-3 py-1 font-mono text-xs font-bold transition-colors ${
              filters.category === 'UI/UX Design'
                ? 'bg-[#344B38] text-[#F7F7EF]'
                : 'border border-[#C9D0B6] bg-[#F7F7EF] text-[#344B38] hover:border-[#789575] hover:bg-[#EEF1DF]'
            }`}
          >
            UI/UX Design
          </button>
        </div>

        {/* Search & Sort Controls */}
        <div className="mt-5 flex flex-col gap-3 md:flex-row md:items-center">
          <div className="flex-1 min-w-0">
            <SearchBar
              value={filters.query}
              onChange={(query) => updateUrlParams({ ...filters, query })}
              location={
                filters.state && filters.state !== 'All'
                  ? filters.state
                  : filters.country && filters.country !== 'All'
                  ? filters.country
                  : filters.location ?? 'All'
              }
              locationOptions={['All', ...filterOptions.countries, ...filterOptions.allStates, 'Remote']}
              onLocationChange={(selected) => {
                if (selected === 'All') {
                  updateUrlParams({ ...filters, country: 'All', state: 'All', location: 'All' });
                  return;
                }
                if (selected === 'Remote') {
                  updateUrlParams({ ...filters, workMode: 'Remote', country: 'All', state: 'All', location: 'All' });
                  return;
                }
                if (filterOptions.countries.includes(selected)) {
                  const resolved = resolveCountryStateChange(
                    filters.state ?? 'All',
                    selected,
                    filterOptions.locationHierarchy
                  );
                  updateUrlParams({ ...filters, country: resolved.country, state: resolved.state, location: 'All' });
                  return;
                }
                const parsed = parseLocation(selected);
                updateUrlParams({
                  ...filters,
                  country: parsed.country ?? 'All',
                  state: parsed.state ?? selected,
                  location: 'All',
                });
              }}
              showLocationSelect
              showSubmitButton={false}
              inputId="jobs-page-search"
              placeholder="Search by role, company, skill (Swift, React, Python)..."
            />
          </div>

          <div className="grid grid-cols-2 lg:flex items-center gap-2.5 shrink-0">
            {/* Mobile Filter Drawer Button */}
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
              aria-expanded={mobileFiltersOpen}
              className="inline-flex h-11 sm:h-10 min-h-[44px] sm:min-h-[40px] w-full lg:w-auto items-center justify-center gap-2 rounded-sm border border-[#C9D0B6] bg-[#F7F7EF] px-4 font-mono text-xs font-bold uppercase tracking-wider text-[#344B38] lg:hidden shrink-0"
            >
              <SlidersHorizontal className="h-4 w-4 shrink-0 text-[#567254]" aria-hidden="true" />
              <span>Filters</span>
              {activeFilterChips.length > 0 && (
                <span className="rounded-sm bg-[#344B38] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#F7F7EF]">
                  {activeFilterChips.length}
                </span>
              )}
            </button>

            {/* Sort Dropdown */}
            <SelectDropdown
              id="sort-jobs-select"
              leftIcon={ArrowUpDown}
              value={sortBy}
              onChange={(e) =>
                updateUrlParams(filters, e.target.value as JobSortOption)
              }
              aria-label="Sort opportunities"
              wrapperClassName="w-full lg:w-[195px] min-w-0"
              selectClassName="bg-[#F7F7EF] font-bold text-[11px] sm:text-xs !pr-10"
            >
              <option value="latest">Newest First</option>
              <option value="company">Company (A–Z)</option>
            </SelectDropdown>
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
            <p className="font-mono text-xs text-[#585E53]">
              SHOWING{' '}
              <span className="font-bold text-[#344B38]">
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
                    className="inline-flex items-center gap-1.5 rounded-sm border border-[#C9D0B6] bg-[#F7F7EF] px-2.5 py-1 font-mono text-xs text-[#585E53] hover:border-[#789575] hover:text-[#344B38] transition-colors cursor-pointer"
                  >
                    <span>
                      {chip.label}: <strong className="text-[#344B38]">{chip.value}</strong>
                    </span>
                    <X className="h-3 w-3 shrink-0 text-[#777D72]" aria-hidden="true" />
                  </button>
                ))}

                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="font-mono text-xs font-bold text-[#344B38] underline hover:text-[#567254] cursor-pointer"
                >
                  Clear all
                </button>
              </div>
            )}
          </div>

          <JobList jobs={filteredAndSortedJobs.slice(0, visibleCount)} onResetFilters={handleClearFilters} />

          {filteredAndSortedJobs.length > visibleCount && (
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3 border-t border-[#C9D0B6] pt-6">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + JOBS_PAGE_BATCH_SIZE)}
                className="btn-sage-primary inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-sm px-6 py-2.5 font-mono text-xs font-bold cursor-pointer"
              >
                <span>
                  Load {Math.min(JOBS_PAGE_BATCH_SIZE, filteredAndSortedJobs.length - visibleCount)} More
                </span>
                <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setVisibleCount(filteredAndSortedJobs.length)}
                className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center rounded-sm border border-[#A9B99B] bg-[#F7F7EF] px-5 py-2.5 font-mono text-xs font-bold text-[#344B38] hover:border-[#344B38] hover:bg-[#EEF1DF] transition-colors cursor-pointer"
              >
                Show All ({filteredAndSortedJobs.length})
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
