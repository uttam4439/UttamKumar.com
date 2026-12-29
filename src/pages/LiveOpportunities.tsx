import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowUpDown,
  ChevronDown,
  Compass,
  ExternalLink,
  MapPin,
  RotateCcw,
  Search,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import { LiveOpportunityCard } from '../components/LiveOpportunityCard';
import { LiveOpportunityDetail } from '../components/LiveOpportunityDetail';
import { SelectDropdown } from '../components/SelectDropdown';
import { useLiveOpportunities } from '../hooks/useLiveOpportunities';
import { hydrateLiveOpportunityDetails } from '../services/liveOpportunitiesService';
import { usePageSeo } from '../hooks/usePageSeo';
import type {
  LiveCompensationFilter,
  LiveOpportunity,
  LiveSortOption,
  LiveStatusFilter,
  LiveTypeFilter,
} from '../types/liveOpportunity';
import { buildStaticPageSeoData } from '../utils/seoMetadata';

const PAGE_BATCH_SIZE = 24;

const TYPE_TABS: Array<{ label: string; value: LiveTypeFilter }> = [
  { label: 'All Opportunities', value: 'All' },
  { label: 'Internships', value: 'Internship' },
  { label: 'Full-time', value: 'Full-time' },
  { label: 'Part-time', value: 'Part-time' },
  { label: 'Walk-in Drives', value: 'Walk-in Drive' },
  { label: 'Campus Drives', value: 'Campus Drive' },
  { label: 'Off-campus Drives', value: 'Off-campus Drive' },
];

export function LiveOpportunities() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [visibleCount, setVisibleCount] = useState(PAGE_BATCH_SIZE);

  const selectedSlug = (searchParams.get('opportunity') || '').trim();
  const hasQueryParams = searchParams.toString().length > 0;

  usePageSeo(
    buildStaticPageSeoData({
      path: '/live-opportunities',
      name: 'Live Opportunities',
      title: 'Live Opportunities — Verified Drives, Internships & Openings | Opportunity Finder',
      description:
        'Discover source-verified jobs, internships, walk-in drives, campus drives, and official openings with timeline clarity and transparent source trails.',
      robots: hasQueryParams ? 'noindex, follow' : 'index, follow',
    }),
  );

  const {
    allOpportunities,
    filteredOpportunities,
    locationOptions,
    loading,
    error,
    dataSource,
    liveTableCount,
    filters,
    sortBy,
    setFilters,
    setSortBy,
    resetFilters,
    reload,
  } = useLiveOpportunities();

  const [hydratedSelected, setHydratedSelected] = useState<LiveOpportunity | null>(null);

  const selectedOpportunity = useMemo(() => {
    if (!selectedSlug) return null;
    const base =
      allOpportunities.find((o) => o.slug.toLowerCase() === selectedSlug.toLowerCase()) ||
      allOpportunities.find((o) => o.opportunityId.toLowerCase() === selectedSlug.toLowerCase()) ||
      null;
    if (!base) return null;
    if (hydratedSelected && hydratedSelected.opportunityId === base.opportunityId) {
      return hydratedSelected;
    }
    return base;
  }, [allOpportunities, selectedSlug, hydratedSelected]);

  // Lazily hydrate full description/eligibility fields only when drawer opens
  useEffect(() => {
    if (!selectedOpportunity || selectedOpportunity.detailsLoaded) return;
    let cancelled = false;
    void hydrateLiveOpportunityDetails(selectedOpportunity).then((full) => {
      if (!cancelled) {
        setHydratedSelected(full);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [selectedOpportunity]);

  // Close desktop detail drawer on Escape
  useEffect(() => {
    if (!selectedOpportunity) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        const next = new URLSearchParams(searchParams);
        next.delete('opportunity');
        setSearchParams(next, { replace: true });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedOpportunity, searchParams, setSearchParams]);

  // Reset visible count cleanly when filters narrow results
  useEffect(() => {
    setVisibleCount(PAGE_BATCH_SIZE);
  }, [filters, sortBy]);

  const handleCardSelect = (opp: LiveOpportunity) => {
    const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 768;
    if (!isDesktop) {
      navigate(`/live-opportunities/${opp.slug}`);
      return;
    }
    const next = new URLSearchParams(searchParams);
    next.set('opportunity', opp.slug);
    setSearchParams(next, { replace: false });
  };

  const handleCloseDrawer = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('opportunity');
    setSearchParams(next, { replace: true });
  };

  const hasActiveFilters =
    filters.query.trim().length > 0 ||
    filters.type !== 'All' ||
    filters.location !== 'All' ||
    filters.workMode !== 'All' ||
    filters.compensation !== 'All' ||
    filters.status !== 'All';

  const typeCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of allOpportunities) {
      counts.set(item.opportunityType, (counts.get(item.opportunityType) ?? 0) + 1);
    }
    return counts;
  }, [allOpportunities]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 text-[#292D29]">
      {/* Editorial Section Header */}
      <header className="border-b border-[#C9D0B6] pb-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-[#567254]">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Live Opportunity Intelligence</span>
          </div>

          <Link
            to="/contact"
            state={{ type: 'submit' }}
            className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#344B38] underline underline-offset-2 hover:text-[#27392A]"
          >
            <span>Submit a Genuine Opportunity →</span>
          </Link>
        </div>

        <h1 className="mt-2.5 font-display text-[clamp(1.65rem,4.4vw,2.75rem)] font-bold tracking-tight text-[#344B38] leading-[1.1]">
          Live Opportunities
        </h1>

        <p className="mt-2 max-w-[70ch] text-sm sm:text-[15px] leading-relaxed text-[#585E53]">
          We discover opportunities. We verify their sources. Users apply directly through official company channels.
        </p>

        {/* Category / Employment Type Scrollable Tabs */}
        <nav
          aria-label="Opportunity Type Filters"
          className="mt-5 -mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto pb-1"
        >
          <div className="flex items-center gap-2 min-w-max">
            {TYPE_TABS.map((tab) => {
              const active = filters.type === tab.value;
              const count =
                tab.value === 'All' ? allOpportunities.length : (typeCounts.get(tab.value) ?? 0);
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setFilters((prev) => ({ ...prev, type: tab.value }))}
                  aria-pressed={active}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-sm px-3.5 py-1.5 font-mono text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#344B38] text-[#F7F7EF] shadow-xs'
                      : 'border border-[#C9D0B6] bg-[#F7F7EF] text-[#344B38] hover:border-[#789575] hover:bg-[#EEF1DF]'
                  }`}
                >
                  <span>{tab.label}</span>
                  {!loading && (
                    <span
                      className={`text-[10px] ${
                        active ? 'text-[#E5E8CE]' : 'text-[#585E53]'
                      }`}
                    >
                      ({count})
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Search & Compact Multi-Facet Filter Bar */}
        <div className="mt-4 space-y-2.5">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
            <div className="relative sm:col-span-8 lg:col-span-9 min-w-0">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#585E53]"
                aria-hidden="true"
              />
              <input
                id="live-opp-search"
                type="search"
                value={filters.query}
                onChange={(e) => setFilters((prev) => ({ ...prev, query: e.target.value }))}
                placeholder="Search company, role, skill..."
                aria-label="Search opportunities by company or title"
                className="h-11 sm:h-10 w-full rounded-sm border border-[#C9D0B6] bg-[#F7F7EF] pl-9 pr-3.5 font-mono text-xs text-[#292D29] placeholder:text-[#777D72] focus:border-[#344B38] focus:outline-none"
              />
            </div>

            <SelectDropdown
              id="live-sort-order"
              leftIcon={ArrowUpDown}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as LiveSortOption)}
              aria-label="Sort opportunities"
              wrapperClassName="sm:col-span-4 lg:col-span-3"
            >
              <option value="active_priority">Sort: Active First</option>
              <option value="closing_soonest">Closing Soonest</option>
              <option value="newest_discovered">Newest Listed</option>
              <option value="company_az">Company (A–Z)</option>
            </SelectDropdown>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <SelectDropdown
              id="live-filter-status"
              value={filters.status}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, status: e.target.value as LiveStatusFilter }))
              }
              aria-label="Filter by application status"
            >
              <option value="All">All Statuses</option>
              <option value="Open">Open Now</option>
              <option value="Closing Soon">Closing Soon</option>
              <option value="Upcoming">Upcoming</option>
              <option value="Closed">Closed</option>
            </SelectDropdown>

            <SelectDropdown
              id="live-filter-location"
              leftIcon={MapPin}
              value={filters.location}
              onChange={(e) => setFilters((prev) => ({ ...prev, location: e.target.value }))}
              aria-label="Filter by location"
            >
              <option value="All">All Locations</option>
              {locationOptions.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </SelectDropdown>

            <SelectDropdown
              id="live-filter-work-mode"
              value={filters.workMode}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  workMode: e.target.value as typeof filters.workMode,
                }))
              }
              aria-label="Filter by work mode"
            >
              <option value="All">All Work Modes</option>
              <option value="Remote">Remote</option>
              <option value="Hybrid">Hybrid</option>
              <option value="On-site">On-site</option>
            </SelectDropdown>

            <SelectDropdown
              id="live-filter-comp"
              leftIcon={Wallet}
              value={filters.compensation}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  compensation: e.target.value as LiveCompensationFilter,
                }))
              }
              aria-label="Filter by compensation disclosure"
            >
              <option value="All">All Pay</option>
              <option value="Disclosed Only">Pay Disclosed</option>
              <option value="Confirmed In-Hand">Confirmed Pay</option>
            </SelectDropdown>
          </div>
        </div>
      </header>

      {/* Status & Provenance Row */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#585E53]">
        <div className="flex flex-wrap items-center gap-2">
          <span>
            SHOWING <strong className="text-[#344B38]">{filteredOpportunities.length}</strong>{' '}
            {filteredOpportunities.length === 1 ? 'OPPORTUNITY' : 'OPPORTUNITIES'}
          </span>
          {!loading && dataSource === 'supabase' && (
            <span className="rounded-sm border border-[#DDE2CB] bg-[#F7F7EF] px-2 py-0.5 text-[10px] text-[#567254]">
              Live Database · {liveTableCount > 0 ? `${liveTableCount} curated + ATS verified` : 'Verified ATS feed'}
            </span>
          )}
          {!loading && dataSource === 'fallback' && (
            <span className="rounded-sm border border-[#D8BE84] bg-[#FBF4E1] px-2 py-0.5 text-[10px] text-[#725210]">
              Verified Snapshot (Database unreachable{error ? `: ${error}` : ''})
            </span>
          )}
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#344B38] underline hover:text-[#27392A] cursor-pointer"
          >
            <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>Reset Filters</span>
          </button>
        )}
      </div>

      {/* Main Content Area */}
      {loading ? (
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4" aria-busy="true">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-64 rounded-md border border-[#C9D0B6] bg-[#F7F7EF] animate-pulse"
            />
          ))}
        </div>
      ) : filteredOpportunities.length === 0 ? (
        <div className="mt-6 flex flex-col items-center justify-center rounded-md border border-dashed border-[#A9B99B] bg-[#F7F7EF] px-6 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-sm border border-[#A9B99B] bg-[#E5E8CE] text-[#344B38]">
            <Compass className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-lg font-bold text-[#344B38]">
            No Matching Live Opportunities
          </h2>
          <p className="mt-2 max-w-md text-xs sm:text-sm leading-relaxed text-[#585E53]">
            No verified openings currently match this filter combination. Try switching to All Opportunities or clearing location and pay filters.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="btn-sage-primary inline-flex min-h-[42px] items-center gap-2 rounded-sm px-5 py-2 font-mono text-xs font-bold cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear All Filters</span>
              </button>
            )}
            <button
              type="button"
              onClick={reload}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-4 py-2 font-mono text-xs font-semibold text-[#344B38] cursor-pointer"
            >
              <span>Refresh Database</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredOpportunities.slice(0, visibleCount).map((opp) => (
              <LiveOpportunityCard
                key={opp.opportunityId}
                opportunity={opp}
                isSelected={selectedOpportunity?.opportunityId === opp.opportunityId}
                onSelect={handleCardSelect}
              />
            ))}
          </div>

          {filteredOpportunities.length > visibleCount && (
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3 border-t border-[#C9D0B6] pt-6">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + PAGE_BATCH_SIZE)}
                className="btn-sage-primary inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-sm px-6 py-2.5 font-mono text-xs font-bold cursor-pointer"
              >
                <span>
                  Load {Math.min(PAGE_BATCH_SIZE, filteredOpportunities.length - visibleCount)} More
                </span>
                <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setVisibleCount(filteredOpportunities.length)}
                className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center rounded-sm border border-[#A9B99B] bg-[#F7F7EF] px-5 py-2.5 font-mono text-xs font-bold text-[#344B38] hover:border-[#344B38] hover:bg-[#EEF1DF] transition-colors cursor-pointer"
              >
                Show All ({filteredOpportunities.length})
              </button>
            </div>
          )}
        </>
      )}

      {/* Desktop Slide-Over Detail Panel preserving listing & filter context */}
      {selectedOpportunity && (
        <div
          className="fixed inset-0 z-50 hidden md:flex justify-end bg-[#292D29]/35"
          role="dialog"
          aria-modal="true"
          aria-label={`${selectedOpportunity.opportunityTitle} at ${selectedOpportunity.companyName}`}
          onClick={handleCloseDrawer}
        >
          <div
            className="flex h-full w-full max-w-[700px] flex-col border-l border-[#C9D0B6] bg-[#E5E8CE] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#C9D0B6] bg-[#F7F7EF] px-6 py-3.5 shrink-0">
              <div className="min-w-0">
                <span className="font-mono text-xs font-bold text-[#344B38] truncate block">
                  {selectedOpportunity.companyName} — {selectedOpportunity.opportunityType}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Link
                  to={`/live-opportunities/${selectedOpportunity.slug}`}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-3 py-1 font-mono text-[11px] font-semibold text-[#344B38] hover:border-[#789575]"
                >
                  <span>Full Page View</span>
                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={handleCloseDrawer}
                  aria-label="Close opportunity detail panel"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-[#C9D0B6] bg-[#F7F7EF] text-[#344B38] hover:border-[#789575] cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              <LiveOpportunityDetail opportunity={selectedOpportunity} headingLevel="h2" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default LiveOpportunities;
