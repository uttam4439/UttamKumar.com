import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowUpDown,
  ArrowUpRight,
  ChevronDown,
  Compass,
  History,
  LayoutGrid,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Table,
  X,
} from 'lucide-react';
import { FEATURE_FLAGS } from '../config/features';
import { AiSearchResultsPanel } from '../components/AiSearchResultsPanel';
import { CompanyCard } from '../components/CompanyCard';
import { CompanyBadge } from '../components/CompanyBadge';
import { SelectDropdown } from '../components/SelectDropdown';
import { ALL_COMPANIES } from '../data/companiesRepository';
import { getCompanyPath } from '../utils/companySlug';
import { buildCompaniesDirectorySeoData } from '../utils/seoMetadata';
import {
  AI_SEARCH_SUGGESTIONS,
  clearAiSearchHistory,
  executeAiHybridSearch,
  loadAiSearchHistory,
  saveAiSearchHistory,
  type AiSearchResponse,
} from '../services/aiSearchService';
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
  const [advancedFiltersOpen, setAdvancedFiltersOpen] = useState(() =>
    Boolean(searchParams.get('state') || searchParams.get('industry'))
  );
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [visibleCount, setVisibleCount] = useState(PAGE_BATCH_SIZE);

  const searchMode: 'keyword' | 'ai' =
    FEATURE_FLAGS.AI_SEARCH &&
    (searchParams.get('mode') === 'ai' || searchParams.get('ai') === '1')
      ? 'ai'
      : 'keyword';

  // Ensure legacy or manual ?mode=ai / ?ai=1 URLs resolve cleanly to standard keyword mode when AI Search is hidden
  useEffect(() => {
    if (FEATURE_FLAGS.AI_SEARCH) return;
    if (searchParams.has('mode') || searchParams.has('ai')) {
      const next = new URLSearchParams(searchParams);
      next.delete('mode');
      next.delete('ai');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);
  const [aiDraftQuery, setAiDraftQuery] = useState<string>(() => searchParams.get('q') ?? '');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResponse, setAiResponse] = useState<AiSearchResponse | null>(null);
  const [aiHistory, setAiHistory] = useState<string[]>(() => loadAiSearchHistory());
  const lastAiKeyRef = useRef<string>('');

  const hasQueryParams = searchParams.toString().length > 0;

  const companiesSeo = useMemo(
    () => buildCompaniesDirectorySeoData(ALL_COMPANIES, hasQueryParams),
    [hasQueryParams],
  );

  usePageSeo(companiesSeo);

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

  const updateUrlParams = (
    nextFilters: CompanyFilterState,
    nextSort: CompanySortOption = sortBy,
    nextMode: 'keyword' | 'ai' = searchMode,
  ) => {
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
    if (FEATURE_FLAGS.AI_SEARCH && nextMode === 'ai') params.set('mode', 'ai');
    setSearchParams(params, { replace: true });
  };

  const runAiSearch = useCallback(
    async (queryToRun: string, explicitFilters = filters) => {
      if (!FEATURE_FLAGS.AI_SEARCH) return;
      const clean = queryToRun.trim();
      const hasAnyExplicit =
        explicitFilters.category !== 'All' ||
        (explicitFilters.country && explicitFilters.country !== 'All') ||
        (explicitFilters.state && explicitFilters.state !== 'All') ||
        explicitFilters.industry !== 'All' ||
        explicitFilters.workMode !== 'All';

      if (!clean && !hasAnyExplicit) {
        setAiResponse(null);
        setAiError(null);
        return;
      }

      const runKey = JSON.stringify({
        q: clean.toLowerCase(),
        c: explicitFilters.country ?? 'All',
        s: explicitFilters.state ?? 'All',
        i: explicitFilters.industry,
        cat: explicitFilters.category,
        w: explicitFilters.workMode,
      });
      lastAiKeyRef.current = runKey;

      setAiLoading(true);
      setAiError(null);

      if (clean) {
        setAiHistory(saveAiSearchHistory(clean));
      }

      const { data, error } = await executeAiHybridSearch({
        query: clean,
        filters: {
          country: explicitFilters.country,
          state: explicitFilters.state,
          industry: explicitFilters.industry,
          category: explicitFilters.category,
          workMode: explicitFilters.workMode,
        },
        limit: 24,
      });

      setAiLoading(false);
      if (error || !data) {
        setAiError(error || 'Unable to execute AI search right now.');
        setAiResponse(null);
        return;
      }
      setAiResponse(data);
    },
    [filters],
  );

  useEffect(() => {
    if (searchMode !== 'ai') return;
    const urlQuery = (searchParams.get('q') ?? '').trim();
    if (urlQuery && urlQuery !== aiDraftQuery.trim() && !aiResponse) {
      setAiDraftQuery(urlQuery);
    }
    const currentKey = JSON.stringify({
      q: urlQuery.toLowerCase(),
      c: filters.country ?? 'All',
      s: filters.state ?? 'All',
      i: filters.industry,
      cat: filters.category,
      w: filters.workMode,
    });
    const hasFilter =
      filters.category !== 'All' ||
      (filters.country && filters.country !== 'All') ||
      (filters.state && filters.state !== 'All') ||
      filters.industry !== 'All' ||
      filters.workMode !== 'All';

    if ((urlQuery || (aiResponse && hasFilter)) && currentKey !== lastAiKeyRef.current) {
      void runAiSearch(urlQuery, filters);
    }
  }, [searchMode, searchParams, filters, aiResponse, aiDraftQuery, runAiSearch]);

  const handleAiSubmit = (e?: React.FormEvent, overrideQuery?: string) => {
    if (e) e.preventDefault();
    if (!FEATURE_FLAGS.AI_SEARCH) return;
    const targetQuery = overrideQuery !== undefined ? overrideQuery : aiDraftQuery;
    setAiDraftQuery(targetQuery);
    updateUrlParams({ ...filters, query: targetQuery }, sortBy, 'ai');
    void runAiSearch(targetQuery, { ...filters, query: targetQuery });
  };

  const handleModeSwitch = (nextMode: 'keyword' | 'ai') => {
    setAiError(null);
    if (nextMode === 'ai' && FEATURE_FLAGS.AI_SEARCH) {
      const carryQuery = (aiDraftQuery || filters.query).trim();
      setAiDraftQuery(carryQuery);
      updateUrlParams({ ...filters, query: carryQuery }, sortBy, 'ai');
      if (carryQuery) {
        void runAiSearch(carryQuery, filters);
      }
    } else {
      updateUrlParams(filters, sortBy, 'keyword');
    }
  };

  const handleClearAiSearch = () => {
    setAiDraftQuery('');
    setAiResponse(null);
    setAiError(null);
    lastAiKeyRef.current = '';
    updateUrlParams({ ...filters, query: '' }, sortBy, searchMode);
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
    setAiDraftQuery('');
    setAiResponse(null);
    setAiError(null);
    lastAiKeyRef.current = '';
    updateUrlParams({ ...DEFAULT_COMPANY_FILTER_STATE, query: '' }, sortBy, searchMode);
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
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-4 pb-10 sm:pt-5 sm:pb-12 text-[#292D29]">

      {/* Compact Company-First Header & Navigation Controls */}
      <div className="border-b border-[#C9D0B6] pb-3.5">
        {contextualMeta ? (
          <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-2xl font-bold tracking-tight text-[#344B38] leading-tight break-words">
                {contextualMeta.tagline}
              </h1>
              <p className="mt-0.5 text-xs sm:text-[13px] text-[#585E53] line-clamp-1">
                {contextualMeta.description}
              </p>
            </div>
            <span className="shrink-0 font-mono text-[11px] font-semibold text-[#567254]">
              {filters.category}
            </span>
          </div>
        ) : (
          <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
            <h1 className="font-display text-lg sm:text-2xl font-bold tracking-tight text-[#344B38] leading-tight">
              Company Directory
            </h1>
            <p className="text-xs sm:text-[13px] text-[#585E53]">
              Explore companies. Discover opportunities. Apply directly.
            </p>
          </div>
        )}

        {/* Compact Scrollable Category Chips */}
        <div
          className="mt-2.5 -mx-4 px-4 sm:mx-0 sm:px-0 flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none"
          aria-label="Company categories"
        >
          <button
            type="button"
            onClick={() => selectCategory('All')}
            className={`inline-flex h-8 shrink-0 cursor-pointer items-center rounded-sm px-2.5 font-mono text-[11px] font-semibold transition-colors ${
              filters.category === 'All'
                ? 'border border-[#344B38] bg-[#344B38] text-[#F7F7EF]'
                : 'border border-[#C9D0B6] bg-[#F7F7EF] text-[#344B38] hover:border-[#789575] hover:bg-[#EEF1DF]'
            }`}
          >
            All Categories
          </button>
          {CAREER_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => selectCategory(cat)}
              className={`inline-flex h-8 shrink-0 cursor-pointer items-center rounded-sm px-2.5 font-mono text-[11px] font-semibold transition-colors ${
                filters.category === cat
                  ? 'border border-[#344B38] bg-[#344B38] text-[#F7F7EF]'
                  : 'border border-[#C9D0B6] bg-[#F7F7EF] text-[#344B38] hover:border-[#789575] hover:bg-[#EEF1DF]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Unified Compact Search, Quick Filters & Collapsible Advanced Tray */}
        <div className="mt-2.5 rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-2 sm:p-2.5 shadow-xs space-y-2">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
            {/* Search Input + Optional Mode Switcher */}
            <div className="flex flex-1 min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
              {FEATURE_FLAGS.AI_SEARCH && (
                <div
                  role="tablist"
                  aria-label="Search Mode"
                  className="grid grid-cols-2 w-full sm:inline-flex sm:w-auto h-10 shrink-0 items-center rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] p-0.5"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={searchMode === 'keyword'}
                    onClick={() => handleModeSwitch('keyword')}
                    className={`inline-flex h-[34px] justify-center items-center gap-1.5 rounded-xs px-2.5 font-mono text-[11px] font-bold transition-colors cursor-pointer ${
                      searchMode === 'keyword'
                        ? 'bg-[#344B38] text-[#F7F7EF]'
                        : 'text-[#585E53] hover:text-[#344B38]'
                    }`}
                  >
                    <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Keyword</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={searchMode === 'ai'}
                    onClick={() => handleModeSwitch('ai')}
                    className={`inline-flex h-[34px] justify-center items-center gap-1.5 rounded-xs px-2.5 font-mono text-[11px] font-bold transition-colors cursor-pointer ${
                      searchMode === 'ai'
                        ? 'bg-[#344B38] text-[#F7F7EF]'
                        : 'text-[#585E53] hover:text-[#344B38]'
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${searchMode === 'ai' ? 'bg-[#E5E8CE]' : 'bg-[#789575]'}`} aria-hidden="true" />
                    <span>AI Search</span>
                  </button>
                </div>
              )}

              {FEATURE_FLAGS.AI_SEARCH && searchMode === 'ai' ? (
                <form onSubmit={(e) => handleAiSubmit(e)} className="flex-1 min-w-0 flex gap-1.5">
                  <div className="relative flex-1 min-w-0">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#567254] shrink-0"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={aiDraftQuery}
                      onChange={(e) => setAiDraftQuery(e.target.value)}
                      placeholder="Ask naturally, e.g. 'iOS startups in India'..."
                      aria-label="Ask AI Hybrid Search in natural language"
                      className={`h-10 w-full rounded-sm border border-[#A9B99B] bg-[#FAFBF5] pl-9 ${aiDraftQuery ? 'pr-9' : 'pr-3'} text-[13px] text-[#292D29] placeholder:text-[#777D72] focus:border-[#344B38] focus:outline-none text-ellipsis`}
                    />
                    {aiDraftQuery && (
                      <button
                        type="button"
                        onClick={handleClearAiSearch}
                        aria-label="Clear AI search query"
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-sm p-1 text-[#777D72] hover:text-[#344B38] transition-colors cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={aiLoading}
                    className="btn-sage-primary inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-sm px-3.5 font-mono text-[11px] font-bold disabled:opacity-60 cursor-pointer"
                  >
                    <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="hidden sm:inline">{aiLoading ? 'Searching...' : 'Ask AI'}</span>
                    <span className="sm:hidden">{aiLoading ? '...' : 'Go'}</span>
                  </button>
                </form>
              ) : (
                <div className="relative flex-1 min-w-0">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777D72] shrink-0"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={filters.query}
                    onChange={(e) => updateUrlParams({ ...filters, query: e.target.value })}
                    placeholder="Search 743 companies, skills, or roles..."
                    aria-label="Search companies by name, category, famous for, or technology"
                    className={`h-10 w-full rounded-sm border border-[#A9B99B] bg-[#FAFBF5] pl-9 ${filters.query ? 'pr-9' : 'pr-3'} text-[13px] text-[#292D29] placeholder:text-[#777D72] focus:border-[#344B38] focus:outline-none text-ellipsis`}
                  />
                  {filters.query && (
                    <button
                      type="button"
                      onClick={() => updateUrlParams({ ...filters, query: '' })}
                      aria-label="Clear search query"
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-sm p-1 text-[#777D72] hover:text-[#344B38] transition-colors cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Common Compact Dropdowns + Collapsible Filters Toggle */}
            <div className="grid grid-cols-2 gap-2 w-full sm:w-auto sm:flex sm:flex-nowrap sm:items-center sm:gap-1.5 shrink-0">
              <SelectDropdown
                value={filters.country ?? 'All'}
                onChange={(e) => handleCountryChange(e.target.value)}
                aria-label="Quick filter by country"
                wrapperClassName="hidden sm:block sm:w-[132px]"
                selectClassName="!h-10 !min-h-[40px] bg-[#FAFBF5] text-[11px] font-semibold !pl-2.5 !pr-8"
                chevronClassName="!right-2.5 h-3.5 w-3.5"
              >
                <option value="All">All Countries</option>
                {filterOptions.countries.map((country) => (
                  <option key={country} value={country}>
                    {country}
                  </option>
                ))}
              </SelectDropdown>

              <SelectDropdown
                value={filters.workMode}
                onChange={(e) => updateUrlParams({ ...filters, workMode: e.target.value })}
                aria-label="Quick filter by work mode"
                wrapperClassName="hidden xl:block xl:w-[130px]"
                selectClassName="!h-10 !min-h-[40px] bg-[#FAFBF5] text-[11px] font-semibold !pl-2.5 !pr-8"
                chevronClassName="!right-2.5 h-3.5 w-3.5"
              >
                <option value="All">All Modes</option>
                {filterOptions.workModes.map((wm) => (
                  <option key={wm} value={wm}>
                    {wm}
                  </option>
                ))}
              </SelectDropdown>

              {searchMode === 'keyword' && (
                <SelectDropdown
                  leftIcon={ArrowUpDown}
                  value={sortBy}
                  onChange={(e) => updateUrlParams(filters, e.target.value as CompanySortOption)}
                  aria-label="Sort companies"
                  wrapperClassName="w-full sm:w-[164px] min-w-0"
                  selectClassName="!h-10 !min-h-[40px] bg-[#FAFBF5] font-bold text-[11px] !pl-9 !pr-9"
                  chevronClassName="!right-2.5 h-3.5 w-3.5"
                >
                  <option value="featured">Featured</option>
                  <option value="latest">Latest</option>
                  <option value="name">Name (A–Z)</option>
                </SelectDropdown>
              )}

              <button
                type="button"
                onClick={() => setAdvancedFiltersOpen((prev) => !prev)}
                aria-expanded={advancedFiltersOpen}
                aria-controls="advanced-directory-filters"
                className={`inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-sm border px-3 font-mono text-[11px] font-bold transition-colors ${
                  searchMode === 'ai' ? 'col-span-2 sm:col-span-1 w-full sm:w-auto' : 'w-full sm:w-auto'
                } ${
                  advancedFiltersOpen || activeChips.length > 0
                    ? 'border-[#344B38] bg-[#EEF1DF] text-[#344B38]'
                    : 'border-[#C9D0B6] bg-[#FAFBF5] text-[#344B38] hover:border-[#789575]'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-[#567254]" aria-hidden="true" />
                <span>Filters</span>
                {activeChips.length > 0 && (
                  <span className="rounded-xs bg-[#344B38] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#F7F7EF] leading-none">
                    {activeChips.length}
                  </span>
                )}
                <ChevronDown
                  className={`h-3.5 w-3.5 shrink-0 text-[#585E53] transition-transform duration-150 ${
                    advancedFiltersOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          {FEATURE_FLAGS.AI_SEARCH && searchMode === 'ai' ? (
            <div className="space-y-1.5 pt-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#585E53] mr-0.5">
                  Try:
                </span>
                {AI_SEARCH_SUGGESTIONS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => handleAiSubmit(undefined, item.query)}
                    className="inline-flex min-h-[26px] items-center rounded-sm border border-[#C9D0B6] bg-[#FAFBF5] px-2 py-0.5 font-mono text-[10px] text-[#344B38] hover:border-[#789575] hover:bg-[#EEF1DF] transition-colors cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {aiHistory.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#585E53] mr-0.5">
                    <History className="h-3 w-3 shrink-0" aria-hidden="true" />
                    Recent:
                  </span>
                  {aiHistory.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => handleAiSubmit(undefined, item)}
                      className="inline-flex min-h-[26px] max-w-full sm:max-w-[240px] truncate items-center rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-2 py-0.5 font-mono text-[10px] text-[#344B38] hover:border-[#789575] hover:bg-[#F7F7EF] transition-colors cursor-pointer"
                      title={item}
                    >
                      {item}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setAiHistory(clearAiSearchHistory())}
                    className="font-mono text-[10px] text-[#585E53] hover:text-[#344B38] underline ml-1 cursor-pointer"
                  >
                    Clear history
                  </button>
                </div>
              )}
            </div>
          ) : FEATURE_FLAGS.AI_SEARCH && filters.query.trim().split(/\s+/).length >= 3 ? (
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#585E53]">
              <span>Searching natural language?</span>
              <button
                type="button"
                onClick={() => handleAiSubmit(undefined, filters.query)}
                className="inline-flex items-center gap-1 font-bold text-[#344B38] hover:underline cursor-pointer"
              >
                <span>Run with AI Hybrid Search</span>
              </button>
            </div>
          ) : null}

          {/* Collapsible Advanced Filters Tray */}
          {advancedFiltersOpen && (
            <div
              id="advanced-directory-filters"
              className="border-t border-[#DDE2CB] pt-2.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-2.5">
                {/* 1. Career Category */}
                <div className="min-w-0">
                  <label htmlFor="filter-cat-select" className="mb-1 block font-mono text-[10px] font-semibold text-[#585E53]">
                    Career Category
                  </label>
                  <SelectDropdown
                    id="filter-cat-select"
                    value={filters.category}
                    onChange={(e) => updateUrlParams({ ...filters, category: e.target.value })}
                    selectClassName="!h-9 !min-h-[36px] bg-[#FAFBF5] text-[11px] !pl-2.5 !pr-8"
                    chevronClassName="!right-2.5 h-3.5 w-3.5"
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
                  <label htmlFor="filter-ind-select" className="mb-1 block font-mono text-[10px] font-semibold text-[#585E53]">
                    Company Sector
                  </label>
                  <SelectDropdown
                    id="filter-ind-select"
                    value={filters.industry}
                    onChange={(e) => updateUrlParams({ ...filters, industry: e.target.value })}
                    selectClassName="!h-9 !min-h-[36px] bg-[#FAFBF5] text-[11px] !pl-2.5 !pr-8"
                    chevronClassName="!right-2.5 h-3.5 w-3.5"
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
                  <label htmlFor="filter-country-select" className="mb-1 block font-mono text-[10px] font-semibold text-[#585E53]">
                    Country
                  </label>
                  <SelectDropdown
                    id="filter-country-select"
                    value={filters.country ?? 'All'}
                    onChange={(e) => handleCountryChange(e.target.value)}
                    selectClassName="!h-9 !min-h-[36px] bg-[#FAFBF5] text-[11px] !pl-2.5 !pr-8"
                    chevronClassName="!right-2.5 h-3.5 w-3.5"
                  >
                    <option value="All">All Countries</option>
                    {filterOptions.countries.map((country) => (
                      <option key={country} value={country}>
                        {country}
                      </option>
                    ))}
                  </SelectDropdown>
                </div>

                {/* 4. State */}
                <div className="min-w-0">
                  <label htmlFor="filter-state-select" className="mb-1 block font-mono text-[10px] font-semibold text-[#585E53]">
                    State / Region
                  </label>
                  <SelectDropdown
                    id="filter-state-select"
                    value={filters.state ?? 'All'}
                    disabled={availableStates.length === 0}
                    onChange={(e) => handleStateChange(e.target.value)}
                    selectClassName="!h-9 !min-h-[36px] bg-[#FAFBF5] text-[11px] !pl-2.5 !pr-8"
                    chevronClassName="!right-2.5 h-3.5 w-3.5"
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
                  <label htmlFor="filter-wm-select" className="mb-1 block font-mono text-[10px] font-semibold text-[#585E53]">
                    Work Mode
                  </label>
                  <SelectDropdown
                    id="filter-wm-select"
                    value={filters.workMode}
                    onChange={(e) => updateUrlParams({ ...filters, workMode: e.target.value })}
                    selectClassName="!h-9 !min-h-[36px] bg-[#FAFBF5] text-[11px] !pl-2.5 !pr-8"
                    chevronClassName="!right-2.5 h-3.5 w-3.5"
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

              {activeChips.length > 0 && (
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#344B38] hover:underline cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>Reset all filters</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Company Directory Listings Area — Main Visual Focus */}
      <div className="mt-3.5">
        <h2 className="sr-only">Verified Company Career Portals Directory</h2>

        {FEATURE_FLAGS.AI_SEARCH && searchMode === 'ai' && (aiLoading || aiError || aiResponse) ? (
          <AiSearchResultsPanel
            loading={aiLoading}
            error={aiError}
            response={aiResponse}
            onRetry={() => void runAiSearch(aiDraftQuery || filters.query, filters)}
            onSwitchToKeyword={() => handleModeSwitch('keyword')}
            onClearAiSearch={handleClearAiSearch}
          />
        ) : (
        <>
        {/* Slim Status, Active Filter Chips & View Switcher */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <p className="font-mono text-xs text-[#585E53]">
              Showing{' '}
              <span className="font-bold text-[#344B38]">
                {Math.min(visibleCount, filteredAndSorted.length)}
              </span>
              {filteredAndSorted.length > visibleCount && (
                <span> of {filteredAndSorted.length}</span>
              )}{' '}
              {filteredAndSorted.length === 1 ? 'company' : 'companies'}
            </p>

            {activeChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-1">
                {activeChips.map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => handleRemoveChip(chip.key)}
                    className="inline-flex items-center gap-1 rounded-sm border border-[#C9D0B6] bg-[#F7F7EF] px-2 py-0.5 font-mono text-[11px] text-[#585E53] hover:border-[#789575] hover:text-[#344B38] transition-colors cursor-pointer"
                  >
                    <span>
                      {chip.label}: <strong className="text-[#344B38]">{chip.value}</strong>
                    </span>
                    <X className="h-3 w-3 shrink-0 text-[#777D72]" />
                  </button>
                ))}

                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="ml-1 font-mono text-[11px] font-bold text-[#344B38] underline hover:text-[#567254] cursor-pointer"
                >
                  Clear all
                </button>
              </div>
            )}
          </div>

          {/* View Mode Toggle: Cards vs 4-Column Table */}
          <div className="inline-flex rounded-sm border border-[#C9D0B6] bg-[#F7F7EF] p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`inline-flex min-h-[30px] items-center gap-1 rounded-xs px-2.5 py-1 font-mono text-[11px] font-bold transition-colors cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-[#344B38] text-[#F7F7EF]'
                  : 'text-[#585E53] hover:text-[#344B38]'
              }`}
              title="Cards View"
            >
              <LayoutGrid className="h-3.5 w-3.5 shrink-0" />
              <span>Cards</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex min-h-[30px] items-center gap-1 rounded-xs px-2.5 py-1 font-mono text-[11px] font-bold transition-colors cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-[#344B38] text-[#F7F7EF]'
                  : 'text-[#585E53] hover:text-[#344B38]'
              }`}
              title="Table View"
            >
              <Table className="h-3.5 w-3.5 shrink-0" />
              <span>Table</span>
            </button>
          </div>
        </div>

        {/* Content: Empty State, Cards Grid (3-4 per line) or 4-Column Table */}
        {filteredAndSorted.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-[#A9B99B] bg-[#F7F7EF] px-6 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-sm bg-[#E5E8CE] border border-[#A9B99B] text-[#567254]">
              <Compass className="h-6 w-6 shrink-0" />
            </div>
            <h3 className="mt-4 font-display text-lg font-bold text-[#344B38]">
              No Companies Match Your Search
            </h3>
            <p className="mt-2 max-w-md text-xs text-[#585E53] leading-relaxed">
              No matching organization entries exist with your current filter selections. Try broadening your keywords or clearing selected filters.
            </p>
            <button
              type="button"
              onClick={handleClearFilters}
              className="btn-sage-primary mt-6 inline-flex items-center gap-2 rounded-sm px-5 py-2.5 font-mono text-xs font-bold cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              <span>Reset Filters</span>
            </button>
          </div>
        ) : viewMode === 'table' ? (
          /* 4-COLUMN OFFICIAL DIRECTORY TABLE */
          <div className="overflow-x-auto rounded-md border border-[#C9D0B6] bg-[#F7F7EF] shadow-xs">
            <table className="w-full text-left font-mono text-xs text-[#292D29] border-collapse">
              <thead>
                <tr className="border-b border-[#C9D0B6] bg-[#EEF1DF] text-[#585E53] text-[11px]">
                  <th scope="col" className="py-3.5 px-4 font-bold">Company Name</th>
                  <th scope="col" className="py-3.5 px-4 font-bold">Category</th>
                  <th scope="col" className="py-3.5 px-4 font-bold">Famous For</th>
                  <th scope="col" className="py-3.5 px-4 font-bold text-right">Official Career Page</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE2CB]">
                {filteredAndSorted.slice(0, visibleCount).map((company) => (
                  <tr key={company.id} className="hover:bg-[#EEF1DF]/70 transition-colors">
                    {/* 1. COMPANY NAME */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <CompanyBadge company={company.name} logoUrl={company.logoUrl} size="sm" />
                        <div>
                          <Link
                            to={getCompanyPath(company)}
                            className="font-display font-bold text-sm text-[#344B38] hover:underline block"
                          >
                            {company.name}
                          </Link>
                          <span className="text-[10px] text-[#585E53] block">
                            {company.locations.slice(0, 2).join(' • ')}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* 2. CATEGORY */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="inline-block rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-2.5 py-1 text-[11px] font-bold text-[#344B38]">
                        {company.industry}
                      </span>
                    </td>

                    {/* 3. FAMOUS FOR */}
                    <td className="py-3.5 px-4 min-w-[200px] max-w-xs sm:max-w-md">
                      <p className="text-xs text-[#585E53] font-sans leading-relaxed">
                        {company.famousFor || company.description}
                      </p>
                    </td>

                    {/* 4. OFFICIAL CAREER PAGE */}
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <a
                        href={company.careersUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-sage-primary inline-flex items-center gap-1.5 rounded-sm px-3.5 py-1.5 font-mono text-xs font-bold"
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
          /* COMPANY-FIRST DIRECTORY GRID (5-6 Desktop, 3-4 Tablet, 2 Mobile) */
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5 sm:gap-3">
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
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3 border-t border-[#C9D0B6] pt-6">
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => prev + PAGE_BATCH_SIZE)}
              className="btn-sage-primary inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-sm px-6 py-2.5 font-mono text-xs font-bold cursor-pointer"
            >
              <span>
                Load {Math.min(PAGE_BATCH_SIZE, filteredAndSorted.length - visibleCount)} More
              </span>
              <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setVisibleCount(filteredAndSorted.length)}
              className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center rounded-sm border border-[#A9B99B] bg-[#F7F7EF] px-5 py-2.5 font-mono text-xs font-bold text-[#344B38] hover:border-[#344B38] hover:bg-[#EEF1DF] transition-colors cursor-pointer"
            >
              Show All ({filteredAndSorted.length})
            </button>
          </div>
        )}
        </>
        )}
      </div>
    </div>
  );
}
