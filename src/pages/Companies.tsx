import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowUpDown,
  ArrowUpRight,
  ChevronDown,
  Compass,
  LayoutGrid,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Table,
  X,
} from 'lucide-react';
import { CompanyCard } from '../components/CompanyCard';
import { CompanyBadge } from '../components/CompanyBadge';
import { SelectDropdown } from '../components/SelectDropdown';
import { ALL_COMPANIES } from '../data/companiesRepository';
import { CAREER_CATEGORIES, type CompanyFilterState, type CompanySortOption } from '../types/company';
import {
  DEFAULT_COMPANY_FILTER_STATE,
  filterCompanies,
  getUniqueCompanyFilters,
  sortCompanies,
} from '../utils/companyFilters';
import {
  getAvailableStatesForCountry,
  normalizeCountryName,
  normalizeStateName,
  parseLocation,
  resolveCountryStateChange,
} from '../utils/locationUtils';
import { usePageSeo } from '../hooks/usePageSeo';
import seoRoutes from '../data/seoRoutes.json';

const CATEGORY_EDITORIAL_HEADINGS: Record<string, { tagline: string; description: string }> = {
  'Software Development': {
    tagline: 'Software Engineering & Systems',
    description: 'Explore verified engineering organizations architecting distributed systems, backend platforms, and core infrastructure.',
  },
  'Web Development': {
    tagline: 'Web Platforms & Applications',
    description: 'Modern frontend engineering, scalable full-stack platforms, and performance-critical web applications.',
  },
  'Mobile Application Development': {
    tagline: 'Mobile Application Engineering',
    description: 'Smartphone platforms and consumer technologies connecting billions of global mobile users.',
  },
  'iOS Development': {
    tagline: 'Apple & iOS Engineering',
    description: 'Apple ecosystem engineering with Swift, SwiftUI, and modern Human Interface Guidelines.',
  },
  'Android Development': {
    tagline: 'Android & Mobile Platforms',
    description: 'Native Android systems, modern Kotlin, Jetpack Compose, and offline-first mobile apps.',
  },
  'Animation & VFX': {
    tagline: 'Animation & Visual Effects',
    description: '3D modeling, CGI sequences, character animation, and creative cinematic production studios.',
  },
  'Graphic Design': {
    tagline: 'Graphic & Brand Design',
    description: 'Brand identity systems, publication design, visual storytelling, and digital typography.',
  },
  'UI/UX Design': {
    tagline: 'UI/UX & Product Design',
    description: 'High-craft design systems, accessible product flows in Figma, and human-centered user experiences.',
  },
  'Artificial Intelligence & Machine Learning': {
    tagline: 'AI & Machine Learning Research',
    description: 'Deep neural networks, LLMs, computer vision, and machine learning research labs.',
  },
  'Data Science & Analytics': {
    tagline: 'Data Science & Analytics',
    description: 'Big data pipelines, statistical modeling, and data-driven product insights.',
  },
  Cybersecurity: {
    tagline: 'Cybersecurity & Defense',
    description: 'Zero-trust networks, SOC operations, penetration testing, and digital identity defense.',
  },
  'Cloud & DevOps': {
    tagline: 'Cloud Computing & DevOps',
    description: 'Cloud orchestration with Kubernetes, CI/CD automated deployment, and AWS infrastructure.',
  },
  'Quality Assurance & Testing': {
    tagline: 'Quality Assurance & Automation',
    description: 'Playwright test automation, REST API regression suites, and release verification.',
  },
  'Product Management': {
    tagline: 'Product Strategy & Roadmaps',
    description: 'Customer problem discovery, sprint governance, and high-impact product delivery.',
  },
  'Digital Marketing': {
    tagline: 'Marketing & Growth Strategy',
    description: 'Technical content writing, search engine optimization, and growth marketing.',
  },
  'Business & Management': {
    tagline: 'Business & Program Management',
    description: 'Corporate strategy, Agile operations coordination, and business program leadership.',
  },
  'Human Resources': {
    tagline: 'People Operations & Talent',
    description: 'People operations, technical talent acquisition, and workplace culture development.',
  },
  Internships: {
    tagline: 'Internships & Student Programs',
    description: 'Verified student internships with engineering squads, design teams, and research groups.',
  },
  'Graduate & Fresher Opportunities': {
    tagline: 'Graduate & Entry-Level Roles',
    description: 'Entry-level full-time corporate opportunities tailored for 0–1 year graduates and new professionals.',
  },
};

const PAGE_BATCH_SIZE = 60;

export function Companies() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [visibleCount, setVisibleCount] = useState(PAGE_BATCH_SIZE);

  const hasQueryParams = searchParams.toString().length > 0;

  usePageSeo({
    title: seoRoutes.companies.title,
    description: seoRoutes.companies.description,
    canonicalPath: '/companies',
    robots: hasQueryParams ? 'noindex, follow' : 'index, follow',
  });

  const filterOptions = useMemo(() => getUniqueCompanyFilters(ALL_COMPANIES), []);

  const filters: CompanyFilterState = useMemo(() => {
    const rawCountry = searchParams.get('country');
    const rawState = searchParams.get('state');
    const rawLocation = searchParams.get('location') ?? 'All';
    const rawWorkMode = searchParams.get('workMode') ?? 'All';

    let country = rawCountry ? (normalizeCountryName(rawCountry) ?? rawCountry) : 'All';
    let state = rawState ? (normalizeStateName(rawState, country === 'All' ? undefined : country) ?? rawState) : 'All';
    let location = rawLocation;
    let workMode = rawWorkMode;

    // Gracefully support legacy ?location= URLs (e.g. from bookmarks or old links)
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
        // Keep exact city match only if user explicitly targeted a city distinct from the state
        if (!parsed.city || parsed.city.toLowerCase() === parsed.state.toLowerCase()) {
          location = 'All';
        }
      }
    }

    // Ensure state stays compatible with selected country
    if (country !== 'All' && state !== 'All') {
      const validStates = getAvailableStatesForCountry(filterOptions.locationHierarchy, country);
      if (!validStates.includes(state)) {
        state = 'All';
      }
    }

    return {
      query: searchParams.get('q') ?? '',
      category: searchParams.get('category') ?? 'All',
      country,
      state,
      location,
      workMode,
      industry: searchParams.get('industry') ?? 'All',
    };
  }, [searchParams, filterOptions.locationHierarchy]);

  const sortBy: CompanySortOption =
    (searchParams.get('sort') as CompanySortOption) || 'featured';

  const availableStates = useMemo(
    () => getAvailableStatesForCountry(filterOptions.locationHierarchy, filters.country),
    [filterOptions.locationHierarchy, filters.country]
  );

  const updateUrlParams = (nextFilters: CompanyFilterState, nextSort: CompanySortOption = sortBy) => {
    setVisibleCount(PAGE_BATCH_SIZE);
    const params = new URLSearchParams();
    if (nextFilters.query.trim()) params.set('q', nextFilters.query);
    if (nextFilters.category !== 'All') params.set('category', nextFilters.category);
    if (nextFilters.country && nextFilters.country !== 'All') params.set('country', nextFilters.country);
    if (nextFilters.state && nextFilters.state !== 'All') params.set('state', nextFilters.state);
    if (nextFilters.location && nextFilters.location !== 'All') params.set('location', nextFilters.location);
    if (nextFilters.workMode !== 'All') params.set('workMode', nextFilters.workMode);
    if (nextFilters.industry !== 'All') params.set('industry', nextFilters.industry);
    if (nextSort !== 'featured') params.set('sort', nextSort);
    setSearchParams(params, { replace: true });
  };

  const handleCountryChange = (nextCountry: string) => {
    const resolved = resolveCountryStateChange(
      filters.state ?? 'All',
      nextCountry,
      filterOptions.locationHierarchy
    );
    updateUrlParams({
      ...filters,
      country: resolved.country,
      state: resolved.state,
      location: 'All',
    });
  };

  const handleStateChange = (nextState: string) => {
    updateUrlParams({
      ...filters,
      state: nextState,
      location: 'All',
    });
  };

  const filteredAndSorted = useMemo(() => {
    const filtered = filterCompanies(ALL_COMPANIES, filters);
    return sortCompanies(filtered, sortBy);
  }, [filters, sortBy]);

  const activeChips = useMemo(() => {
    const chips: { key: keyof CompanyFilterState; label: string; value: string }[] = [];
    if (filters.category !== 'All') chips.push({ key: 'category', label: 'Category', value: filters.category });
    if (filters.country && filters.country !== 'All') chips.push({ key: 'country', label: 'Country', value: filters.country });
    if (filters.state && filters.state !== 'All') chips.push({ key: 'state', label: 'State', value: filters.state });
    if (filters.location && filters.location !== 'All') chips.push({ key: 'location', label: 'City', value: filters.location });
    if (filters.workMode !== 'All') chips.push({ key: 'workMode', label: 'Mode', value: filters.workMode });
    if (filters.industry !== 'All') chips.push({ key: 'industry', label: 'Industry', value: filters.industry });
    return chips;
  }, [filters]);

  const handleClearFilters = () => {
    updateUrlParams({ ...DEFAULT_COMPANY_FILTER_STATE, query: '' }, sortBy);
  };

  const handleRemoveChip = (key: keyof CompanyFilterState) => {
    if (key === 'country') {
      handleCountryChange('All');
      return;
    }
    updateUrlParams({ ...filters, [key]: 'All' });
  };

  const selectCategory = (category: string) => {
    updateUrlParams({ ...filters, category });
  };

  // Check if current category has an editorial contextual heading
  const contextualMeta = filters.category !== 'All' ? CATEGORY_EDITORIAL_HEADINGS[filters.category] : null;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      
      {/* Contextual Editorial Banner or Default Directory Header */}
      <div className="border-b border-[#2B2E27] pb-8">
        <div className="flex items-center gap-2">
          <span className="editorial-tag text-[#85877D] normal-case tracking-normal font-semibold">
            {filters.category !== 'All' ? `Category: ${filters.category}` : 'Verified Company Directory'}
          </span>
        </div>

        {contextualMeta ? (
          <div className="mt-3">
            <h1 className="font-display text-[clamp(1.5rem,4.5vw,3rem)] font-black tracking-tight text-[#F1F0E9] leading-[1.12] break-words text-balance">
              {contextualMeta.tagline}
            </h1>
            <p className="mt-1.5 font-mono text-xs sm:text-sm font-bold text-[#C7FF43]">
              {filters.category}
            </p>
            <p className="mt-2 text-[13.5px] sm:text-sm text-[#B1B3A9] max-w-[60ch] leading-relaxed text-pretty">
              {contextualMeta.description}
            </p>
          </div>
        ) : (
          <div className="mt-3">
            <h1 className="font-display text-[clamp(1.5rem,4.5vw,3rem)] font-black tracking-tight text-[#F1F0E9] leading-[1.12] text-balance">
              Company Directory
            </h1>
            <p className="mt-2 text-[13.5px] sm:text-sm text-[#B1B3A9] max-w-[60ch] leading-relaxed text-pretty">
              Browse verified employers by sector, career field, and core specialty. Apply directly on each official corporate career portal.
            </p>
          </div>
        )}

        {/* Quick Category Strip with safe edge-to-edge mobile scroll */}
        <div className="mt-6 -mx-4 px-4 sm:mx-0 sm:px-0 flex gap-2 overflow-x-auto pb-2 scrollbar-none">
          <button
            type="button"
            onClick={() => selectCategory('All')}
            className={`shrink-0 min-h-[38px] cursor-pointer rounded-sm px-3.5 py-2 font-mono text-xs font-bold transition-all ${
              filters.category === 'All'
                ? 'bg-[#C7FF43] text-[#111310]'
                : 'border border-[#2B2E27] bg-[#181A16] text-[#B1B3A9] hover:border-[#85877D] hover:text-[#F1F0E9]'
            }`}
          >
            All Categories
          </button>
          {CAREER_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => selectCategory(cat)}
              className={`shrink-0 min-h-[38px] cursor-pointer rounded-sm px-3.5 py-2 font-mono text-xs font-bold transition-all ${
                filters.category === cat
                  ? 'bg-[#C7FF43] text-[#111310]'
                  : 'border border-[#2B2E27] bg-[#181A16] text-[#B1B3A9] hover:border-[#85877D] hover:text-[#F1F0E9]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Search & Sort Controls */}
        <div className="mt-6 flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1 min-w-0">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#85877D] shrink-0"
              aria-hidden="true"
            />
            <input
              type="search"
              value={filters.query}
              onChange={(e) => updateUrlParams({ ...filters, query: e.target.value })}
              placeholder="Search companies, roles, skills..."
              aria-label="Search companies by name, category, famous for, or technology"
              className={`h-11 w-full rounded-sm border border-[#2B2E27] bg-[#181A16] pl-10 ${filters.query ? 'pr-10' : 'pr-4'} text-[13px] sm:text-sm text-[#F1F0E9] placeholder:text-[#85877D] focus:border-[#C7FF43] focus:outline-none text-ellipsis`}
            />
            {filters.query && (
              <button
                type="button"
                onClick={() => updateUrlParams({ ...filters, query: '' })}
                aria-label="Clear search query"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-1.5 text-[#85877D] hover:text-[#F1F0E9] transition-colors"
              >
                <X className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 min-[360px]:grid-cols-[auto_1fr] sm:flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
              aria-expanded={mobileFiltersOpen}
              className="inline-flex h-11 min-h-[44px] w-full min-[360px]:w-auto items-center justify-center gap-2 rounded-sm border border-[#2B2E27] bg-[#181A16] px-4 font-mono text-xs font-bold uppercase tracking-wider text-[#F1F0E9] sm:hidden shrink-0"
            >
              <SlidersHorizontal className="h-4 w-4 shrink-0 text-[#C7FF43]" />
              <span>Filters</span>
              {activeChips.length > 0 && (
                <span className="rounded-sm bg-[#C7FF43] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#111310]">
                  {activeChips.length}
                </span>
              )}
            </button>

            <SelectDropdown
              leftIcon={ArrowUpDown}
              value={sortBy}
              onChange={(e) => updateUrlParams(filters, e.target.value as CompanySortOption)}
              aria-label="Sort companies"
              wrapperClassName="w-full sm:w-auto sm:flex-initial min-w-0 sm:min-w-[215px]"
              selectClassName="h-11 bg-[#181A16] font-bold text-[11px] sm:text-xs"
            >
              <option value="featured">Sort: Featured First</option>
              <option value="latest">Sort: Recently Verified</option>
              <option value="name">Sort: Company (A–Z)</option>
            </SelectDropdown>
          </div>
        </div>

        {/* Directory Filters Panel: Placed downward directly after the Search Bar */}
        <div
          className={`${
            mobileFiltersOpen ? 'block' : 'hidden sm:block'
          } mt-5 rounded-sm border border-[#2B2E27] bg-[#181A16] p-4 sm:p-5 shadow-sm transition-all`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2B2E27] pb-3 mb-4">
            <div className="flex items-center gap-2 min-w-0">
              <SlidersHorizontal className="h-4 w-4 shrink-0 text-[#C7FF43]" aria-hidden="true" />
              <h2 className="editorial-tag text-[#F1F0E9] normal-case tracking-normal font-semibold">
                Directory Filters
              </h2>
              {activeChips.length > 0 && (
                <span className="rounded-sm bg-[#C7FF43] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#111310] shrink-0">
                  {activeChips.length} active
                </span>
              )}
            </div>

            {activeChips.length > 0 && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex min-h-[36px] items-center gap-1.5 font-mono text-xs font-semibold text-[#C7FF43] hover:underline cursor-pointer shrink-0"
              >
                <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Reset Filters</span>
                <span className="sm:hidden">Reset</span>
              </button>
            )}
          </div>

          {/* 5 Filters placed in a responsive grid (Category, Sector, Country, State, Work Mode) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
            {/* 1. Career Category */}
            <div className="min-w-0">
              <label htmlFor="filter-cat-select" className="mb-1.5 block font-mono text-[11px] font-semibold text-[#85877D]">
                Career Category
              </label>
              <SelectDropdown
                id="filter-cat-select"
                value={filters.category}
                onChange={(e) => updateUrlParams({ ...filters, category: e.target.value })}
              >
                <option value="All">All Categories</option>
                {CAREER_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </SelectDropdown>
            </div>

            {/* 2. Company Sector */}
            <div className="min-w-0">
              <label htmlFor="filter-ind-select" className="mb-1.5 block font-mono text-[11px] font-semibold text-[#85877D]">
                Company Sector
              </label>
              <SelectDropdown
                id="filter-ind-select"
                value={filters.industry}
                onChange={(e) => updateUrlParams({ ...filters, industry: e.target.value })}
              >
                <option value="All">All Sectors</option>
                {filterOptions.industries.map((ind) => (
                  <option key={ind} value={ind}>
                    {ind}
                  </option>
                ))}
              </SelectDropdown>
            </div>

            {/* 3. Country */}
            <div className="min-w-0">
              <label htmlFor="filter-country-select" className="mb-1.5 block font-mono text-[11px] font-semibold text-[#85877D]">
                Country
              </label>
              <SelectDropdown
                id="filter-country-select"
                value={filters.country ?? 'All'}
                onChange={(e) => handleCountryChange(e.target.value)}
              >
                <option value="All">All Countries</option>
                {filterOptions.countries.map((country) => (
                  <option key={country} value={country}>
                    {country}
                  </option>
                ))}
              </SelectDropdown>
            </div>

            {/* 4. State (Dynamically depends on selected Country) */}
            <div className="min-w-0">
              <label htmlFor="filter-state-select" className="mb-1.5 block font-mono text-[11px] font-semibold text-[#85877D]">
                State / Region
              </label>
              <SelectDropdown
                id="filter-state-select"
                value={filters.state ?? 'All'}
                disabled={availableStates.length === 0}
                onChange={(e) => handleStateChange(e.target.value)}
              >
                <option value="All">
                  {availableStates.length === 0
                    ? `No states (${filters.country})`
                    : filters.country && filters.country !== 'All'
                    ? `All States (${filters.country})`
                    : 'All States'}
                </option>
                {availableStates.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </SelectDropdown>
            </div>

            {/* 5. Work Mode */}
            <div className="min-w-0 sm:col-span-2 lg:col-span-1">
              <label htmlFor="filter-wm-select" className="mb-1.5 block font-mono text-[11px] font-semibold text-[#85877D]">
                Work Mode
              </label>
              <SelectDropdown
                id="filter-wm-select"
                value={filters.workMode}
                onChange={(e) => updateUrlParams({ ...filters, workMode: e.target.value })}
              >
                <option value="All">All Work Modes</option>
                {filterOptions.workModes.map((wm) => (
                  <option key={wm} value={wm}>
                    {wm}
                  </option>
                ))}
              </SelectDropdown>
            </div>
          </div>
        </div>
      </div>

      {/* Directory Listings Content Area (Full-Width, 3-4 Cards Per Line) */}
      <div className="mt-8">
        <h2 className="sr-only">Verified Company Career Portals Directory</h2>
        {/* Header Summary, View Switcher & Active Chips */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <p className="font-mono text-xs text-[#85877D]">
              Showing:{' '}
              <span className="font-bold text-[#F1F0E9]">
                {Math.min(visibleCount, filteredAndSorted.length)}
              </span>
              {filteredAndSorted.length > visibleCount && (
                <span> of {filteredAndSorted.length}</span>
              )}{' '}
              {filteredAndSorted.length === 1 ? 'company' : 'companies'}
            </p>

            {/* View Mode Toggle: Cards vs 4-Column Table */}
            <div className="inline-flex rounded-sm border border-[#2B2E27] bg-[#181A16] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-sm px-2.5 py-1 font-mono text-xs font-bold transition-all ${
                  viewMode === 'cards'
                    ? 'bg-[#C7FF43] text-[#111310]'
                    : 'text-[#85877D] hover:text-[#F1F0E9]'
                }`}
                title="Cards View"
              >
                <LayoutGrid className="h-3.5 w-3.5 shrink-0" />
                <span>Cards</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-sm px-2.5 py-1 font-mono text-xs font-bold transition-all ${
                  viewMode === 'table'
                    ? 'bg-[#C7FF43] text-[#111310]'
                    : 'text-[#85877D] hover:text-[#F1F0E9]'
                }`}
                title="Table View"
              >
                <Table className="h-3.5 w-3.5 shrink-0" />
                <span>Table</span>
              </button>
            </div>
          </div>

          {activeChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => handleRemoveChip(chip.key)}
                  className="inline-flex items-center gap-1.5 rounded-sm border border-[#2B2E27] bg-[#181A16] px-2.5 py-1 font-mono text-xs text-[#B1B3A9] hover:border-[#C7FF43] hover:text-[#F1F0E9] transition-all cursor-pointer"
                >
                  <span>
                    {chip.label}: <strong className="text-[#F1F0E9]">{chip.value}</strong>
                  </span>
                  <X className="h-3 w-3 shrink-0 text-[#85877D]" />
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

        {/* Content: Empty State, Cards Grid (3-4 per line) or 4-Column Table */}
        {filteredAndSorted.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-sm border border-dashed border-[#2B2E27] bg-[#181A16] px-6 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-sm bg-[#111310] border border-[#2B2E27] text-[#C7FF43]">
              <Compass className="h-6 w-6 shrink-0" />
            </div>
            <h3 className="mt-4 font-display text-lg font-bold text-[#F1F0E9]">
              No Companies Match Your Search
            </h3>
            <p className="mt-2 max-w-md text-xs text-[#B1B3A9] leading-relaxed">
              No matching organization entries exist with your current filter selections. Try broadening your keywords or clearing selected filters.
            </p>
            <button
              type="button"
              onClick={handleClearFilters}
              className="mt-6 inline-flex items-center gap-2 rounded-sm bg-[#C7FF43] px-5 py-2.5 font-mono text-xs font-bold text-[#111310] hover:scale-[1.02] active:scale-95 transition-transform cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              <span>Reset Filters</span>
            </button>
          </div>
        ) : viewMode === 'table' ? (
          /* 4-COLUMN OFFICIAL DIRECTORY TABLE */
          <div className="overflow-x-auto rounded-sm border border-[#2B2E27] bg-[#181A16]">
            <table className="w-full text-left font-mono text-xs text-[#F1F0E9] border-collapse">
              <thead>
                <tr className="border-b border-[#2B2E27] bg-[#111310] text-[#85877D] text-[11px]">
                  <th scope="col" className="py-3.5 px-4 font-bold">Company Name</th>
                  <th scope="col" className="py-3.5 px-4 font-bold">Category</th>
                  <th scope="col" className="py-3.5 px-4 font-bold">Famous For</th>
                  <th scope="col" className="py-3.5 px-4 font-bold text-right">Official Career Page</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2B2E27]">
                {filteredAndSorted.slice(0, visibleCount).map((company) => (
                  <tr key={company.id} className="hover:bg-[#20231D]/60 transition-colors">
                    {/* 1. COMPANY NAME */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <CompanyBadge company={company.name} logoUrl={company.logoUrl} size="sm" />
                        <div>
                          <Link
                            to={`/companies/${company.id}`}
                            className="font-display font-bold text-sm text-[#F1F0E9] hover:text-[#C7FF43] hover:underline block"
                          >
                            {company.name}
                          </Link>
                          <span className="text-[10px] text-[#85877D] block">
                            {company.locations.slice(0, 2).join(' • ')}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* 2. CATEGORY */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="inline-block rounded-sm border border-[#2B2E27] bg-[#111310] px-2.5 py-1 text-[11px] font-bold text-[#C7FF43]">
                        {company.industry}
                      </span>
                    </td>

                    {/* 3. FAMOUS FOR */}
                    <td className="py-3.5 px-4 min-w-[200px] max-w-xs sm:max-w-md">
                      <p className="text-xs text-[#B1B3A9] font-sans leading-relaxed">
                        {company.famousFor || company.description}
                      </p>
                    </td>

                    {/* 4. OFFICIAL CAREER PAGE */}
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <a
                        href={company.careersUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-sm bg-[#C7FF43] px-3.5 py-1.5 font-mono text-xs font-bold text-[#111310] hover:scale-[1.02] active:scale-95 transition-transform"
                      >
                        <span>Explore Careers</span>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          /* COMPACT TAP-TO-DETAILS DIRECTORY GRID */
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-3.5">
            {filteredAndSorted.slice(0, visibleCount).map((company) => (
              <CompanyCard
                key={company.id}
                company={company}
                variant="compact"
              />
            ))}
          </div>
        )}

        {/* Pagination / Load More Controls for large 740+ dataset */}
        {filteredAndSorted.length > visibleCount && (
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3 border-t border-[#2B2E27] pt-6">
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => prev + PAGE_BATCH_SIZE)}
              className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-sm bg-[#C7FF43] px-6 py-2.5 font-mono text-xs font-bold text-[#111310] transition-transform hover:scale-[1.02] active:scale-95 cursor-pointer"
            >
              <span>
                Load {Math.min(PAGE_BATCH_SIZE, filteredAndSorted.length - visibleCount)} More
              </span>
              <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setVisibleCount(filteredAndSorted.length)}
              className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center rounded-sm border border-[#2B2E27] bg-[#181A16] px-5 py-2.5 font-mono text-xs font-bold text-[#F1F0E9] hover:border-[#85877D] hover:bg-[#20231D] transition-colors cursor-pointer"
            >
              Show All ({filteredAndSorted.length})
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
