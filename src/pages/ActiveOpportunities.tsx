import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { ActiveOpportunityCard } from '../components/ActiveOpportunityCard';
import { SelectDropdown } from '../components/SelectDropdown';
import { useActiveOpportunities } from '../hooks/useActiveOpportunities';
import { usePageSeo } from '../hooks/usePageSeo';
import {
  ACTIVE_OPPORTUNITY_TYPES,
  type ActiveCompensationFilter,
  type ActiveOpportunitySortOption,
  type ActiveOpportunityTypeFilter,
} from '../types/activeOpportunity';
import { buildStaticPageSeoData } from '../utils/seoMetadata';

const PAGE_BATCH_SIZE = 24;

export function ActiveOpportunities() {
  const [searchParams] = useSearchParams();
  const [visibleCount, setVisibleCount] = useState(PAGE_BATCH_SIZE);
  const hasQueryParams = searchParams.toString().length > 0;

  usePageSeo(
    buildStaticPageSeoData({
      path: '/active-opportunities',
      name: 'Active Opportunities',
      title: 'Active Opportunities — Curated Internships & Official Openings | Opportunity Finder',
      description:
        'Browse manually verified internships and job openings with source announcement links, transparent dates, and direct official application links.',
      robots: hasQueryParams ? 'noindex, follow' : 'index, follow',
    }),
  );

  const {
    allOpportunities,
    filteredOpportunities,
    locationOptions,
    loading,
    error,
    filters,
    sortBy,
    setFilters,
    setSortBy,
    resetFilters,
    reload,
  } = useActiveOpportunities();

  const hasActiveFilters =
    filters.query.trim().length > 0 ||
    filters.opportunityType !== 'All' ||
    filters.location !== 'All' ||
    filters.compensationStatus !== 'All';

  const typeCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of allOpportunities) {
      counts.set(item.opportunityType, (counts.get(item.opportunityType) || 0) + 1);
    }
    return counts;
  }, [allOpportunities]);

  const visibleItems = filteredOpportunities.slice(0, visibleCount);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-6 pb-14 text-[#292D29]">
      {/* Compact Header */}
      <div className="border-b border-[#C9D0B6] pb-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium text-[#567254]">
              Curated &amp; Manually Reviewed · Expires After Closing Date (IST)
            </p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#344B38] leading-tight">
              Active Opportunities
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-[#585E53] max-w-[62ch] leading-relaxed">
              Verified job and internship announcements with original sources and direct application links.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              to="/companies"
              className="btn-sage-secondary inline-flex min-h-[40px] items-center justify-center px-3.5 py-2 text-xs font-medium"
            >
              Company Directory
            </Link>
            <Link
              to="/contact"
              state={{ type: 'submit' }}
              className="btn-sage-primary inline-flex min-h-[40px] items-center justify-center px-4 py-2 text-xs font-medium"
            >
              Submit Opportunity
            </Link>
          </div>
        </div>

        {/* Search & Compact Filters */}
        <div className="mt-5 space-y-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
            <div className="relative sm:col-span-6 lg:col-span-7 min-w-0">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#585E53]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={filters.query}
                onChange={(e) => {
                  setVisibleCount(PAGE_BATCH_SIZE);
                  setFilters((prev) => ({ ...prev, query: e.target.value }));
                }}
                placeholder="Search organization, title, location, or eligibility..."
                aria-label="Search active opportunities"
                className="h-11 sm:h-10 w-full rounded-md border border-[#C9D0B6] bg-[#F7F7EF] pl-9 pr-9 text-[13px] text-[#292D29] placeholder:text-[#777D72] focus:border-[#344B38] focus:outline-none"
              />
              {filters.query && (
                <button
                  type="button"
                  onClick={() => setFilters((prev) => ({ ...prev, query: '' }))}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#777D72] hover:text-[#344B38] cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <SelectDropdown
              aria-label="Filter by location"
              value={filters.location}
              onChange={(e) => {
                setVisibleCount(PAGE_BATCH_SIZE);
                setFilters((prev) => ({ ...prev, location: e.target.value }));
              }}
              wrapperClassName="sm:col-span-3 lg:col-span-2"
              selectClassName="!h-11 sm:!h-10 bg-[#F7F7EF] text-xs"
            >
              <option value="All">All Locations</option>
              {locationOptions.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </SelectDropdown>

            <SelectDropdown
              aria-label="Filter by compensation disclosure"
              value={filters.compensationStatus}
              onChange={(e) => {
                setVisibleCount(PAGE_BATCH_SIZE);
                setFilters((prev) => ({
                  ...prev,
                  compensationStatus: e.target.value as ActiveCompensationFilter,
                }));
              }}
              wrapperClassName="sm:col-span-3 lg:col-span-3"
              selectClassName="!h-11 sm:!h-10 bg-[#F7F7EF] text-xs"
            >
              <option value="All">All Compensation</option>
              <option value="Disclosed">Disclosed Only</option>
              <option value="Not disclosed">Not Disclosed</option>
            </SelectDropdown>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            {/* Opportunity Type Filter Chips */}
            <div
              className="-mx-4 px-4 sm:mx-0 sm:px-0 flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none"
              aria-label="Opportunity type filters"
            >
              <button
                type="button"
                onClick={() => {
                  setVisibleCount(PAGE_BATCH_SIZE);
                  setFilters((prev) => ({ ...prev, opportunityType: 'All' }));
                }}
                className={`inline-flex h-8 shrink-0 items-center rounded-full px-3 text-xs font-medium transition-colors cursor-pointer ${
                  filters.opportunityType === 'All'
                    ? 'bg-[#344B38] text-[#F7F7EF]'
                    : 'border border-[#D4DAC2] bg-[#F7F7EF] text-[#344B38] hover:border-[#789575]'
                }`}
              >
                All Types ({allOpportunities.length})
              </button>

              {ACTIVE_OPPORTUNITY_TYPES.filter(
                (t) =>
                  t === 'Internship' ||
                  t === 'Full-time' ||
                  t === 'Part-time' ||
                  (typeCounts.get(t) || 0) > 0,
              ).map((typeOption) => (
                <button
                  key={typeOption}
                  type="button"
                  onClick={() => {
                    setVisibleCount(PAGE_BATCH_SIZE);
                    setFilters((prev) => ({
                      ...prev,
                      opportunityType: typeOption as ActiveOpportunityTypeFilter,
                    }));
                  }}
                  className={`inline-flex h-8 shrink-0 items-center rounded-full px-3 text-xs font-medium transition-colors cursor-pointer ${
                    filters.opportunityType === typeOption
                      ? 'bg-[#344B38] text-[#F7F7EF]'
                      : 'border border-[#D4DAC2] bg-[#F7F7EF] text-[#344B38] hover:border-[#789575]'
                  }`}
                >
                  {typeOption}
                  {(typeCounts.get(typeOption) || 0) > 0 && ` (${typeCounts.get(typeOption)})`}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <SelectDropdown
                aria-label="Sort active opportunities"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as ActiveOpportunitySortOption)}
                wrapperClassName="w-full sm:w-44"
                selectClassName="!h-9 !min-h-[36px] bg-[#F7F7EF] text-xs"
              >
                <option value="closing_soonest">Closing Soonest</option>
                <option value="recently_approved">Recently Approved</option>
                <option value="organization_az">Organization (A–Z)</option>
              </SelectDropdown>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setVisibleCount(PAGE_BATCH_SIZE);
                    resetFilters();
                  }}
                  className="text-xs font-medium text-[#344B38] underline underline-offset-4 hover:text-[#27392A] shrink-0 cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Results Area */}
      <div className="mt-6">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" aria-busy="true">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <div
                key={idx}
                className="h-60 rounded-md border border-[#C9D0B6] bg-[#F7F7EF] animate-pulse"
              />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-8 text-center space-y-3">
            <p className="font-display text-lg font-bold text-[#344B38]">
              Unable to load Active Opportunities
            </p>
            <p className="text-xs sm:text-sm text-[#585E53] max-w-md mx-auto">
              {error}
            </p>
            <button
              type="button"
              onClick={reload}
              className="btn-sage-primary inline-flex min-h-[40px] items-center justify-center px-5 py-2 text-xs font-medium"
            >
              Retry
            </button>
          </div>
        ) : filteredOpportunities.length === 0 ? (
          <div className="rounded-md border border-dashed border-[#A9B99B] bg-[#F7F7EF] px-6 py-14 text-center">
            <h2 className="font-display text-xl font-bold text-[#344B38]">
              {hasActiveFilters
                ? 'No Active Opportunities Match Your Filters'
                : 'No Active Opportunities Currently Open'}
            </h2>
            <p className="mt-2 mx-auto max-w-md text-xs sm:text-sm text-[#585E53] leading-relaxed">
              {hasActiveFilters
                ? 'Try clearing your search or selecting different filters.'
                : 'Approved listings remain visible here until their closing date passes in Asia/Kolkata IST.'}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="btn-sage-secondary inline-flex min-h-[40px] items-center justify-center px-4 py-2 text-xs font-medium"
                >
                  Clear Filters
                </button>
              )}
              <Link
                to="/contact"
                state={{ type: 'submit' }}
                className="btn-sage-primary inline-flex min-h-[40px] items-center justify-center px-5 py-2 text-xs font-medium"
              >
                Submit an Opportunity
              </Link>
            </div>
          </div>
        ) : (
          <>
            <p className="mb-4 text-xs text-[#585E53]">
              Showing{' '}
              <strong className="font-semibold text-[#344B38]">
                {visibleItems.length}
              </strong>
              {filteredOpportunities.length > visibleItems.length &&
                ` of ${filteredOpportunities.length}`}{' '}
              {filteredOpportunities.length === 1 ? 'active opportunity' : 'active opportunities'}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {visibleItems.map((opp) => (
                <ActiveOpportunityCard key={opp.id} opportunity={opp} />
              ))}
            </div>

            {filteredOpportunities.length > visibleCount && (
              <div className="mt-8 flex justify-center border-t border-[#C9D0B6] pt-6">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_BATCH_SIZE)}
                  className="btn-sage-secondary inline-flex min-h-[42px] items-center justify-center px-6 py-2 text-xs sm:text-sm font-medium"
                >
                  Load {Math.min(PAGE_BATCH_SIZE, filteredOpportunities.length - visibleCount)} More
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default ActiveOpportunities;
