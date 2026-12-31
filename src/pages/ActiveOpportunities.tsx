import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  BriefcaseBusiness,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { ActiveOpportunityCard } from '../components/ActiveOpportunityCard';
import { SelectDropdown } from '../components/SelectDropdown';
import { CardGridSkeleton, EmptyState } from '../components/ui/FeedbackStates';
import { PageContainer } from '../components/ui/PageContainer';
import { SectionHeader } from '../components/ui/SectionHeader';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useActiveOpportunities } from '../hooks/useActiveOpportunities';
import { usePageSeo } from '../hooks/usePageSeo';
import {
  ACTIVE_OPPORTUNITY_TYPES,
  type ActiveCompensationFilter,
  type ActiveDeadlineFilter,
  type ActiveOpportunitySortOption,
  type ActiveOpportunityTypeFilter,
} from '../types/activeOpportunity';
import { buildStaticPageSeoData } from '../utils/seoMetadata';

const PAGE_BATCH_SIZE = 20;

export function ActiveOpportunities() {
  const [searchParams] = useSearchParams();
  const [visibleCount, setVisibleCount] = useState(PAGE_BATCH_SIZE);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const hasQueryParams = searchParams.toString().length > 0;

  usePageSeo(
    buildStaticPageSeoData({
      path: '/active-opportunities',
      name: 'Active Opportunities',
      title: 'Active Opportunities — Verified Internships & Deadlines | Opportunity Finder',
      description:
        'Explore internships and jobs with verified announcement sources, clear Asia/Kolkata IST deadlines, and direct employer application links.',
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

  const activeFilterCount =
    (filters.opportunityType !== 'All' ? 1 : 0) +
    (filters.location !== 'All' ? 1 : 0) +
    (filters.compensationStatus !== 'All' ? 1 : 0) +
    ((filters.deadline ?? 'All') !== 'All' ? 1 : 0);

  const hasAnyFilterOrQuery = activeFilterCount > 0 || filters.query.trim().length > 0;
  const visibleItems = filteredOpportunities.slice(0, visibleCount);

  return (
    <PageContainer className="pt-8 pb-16 text-[#30372F]">
      {/* Page Header & Unified Search / Filter Bar */}
      <header className="border-b border-[#D4D9C4] pb-6">
        <SectionHeader
          eyebrow="Manually Verified Deadlines & Official Sources"
          eyebrowIcon={BriefcaseBusiness}
          title="Active Opportunities"
          headingLevel="h1"
          badge={
            !loading && !error ? (
              <StatusBadge tone="open">{allOpportunities.length} open</StatusBadge>
            ) : undefined
          }
          description="Explore internships, fellowships, and verified recruitment announcements with transparent deadlines and direct official application links."
          borderBottom={false}
        />

        {/* Compact Single-Row Horizontal Bar (Desktop) & Search + Filter Toggle (Mobile/Tablet) */}
        <div className="of-surface mt-6 p-3">
          <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
            {/* Search Box + Mobile Filters Button */}
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <div className="relative flex-1 min-w-0">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#585E53]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={filters.query}
                  onChange={(e) => {
                    setVisibleCount(PAGE_BATCH_SIZE);
                    setFilters((prev) => ({ ...prev, query: e.target.value }));
                  }}
                  placeholder="Search role, organization, or location..."
                  aria-label="Search active opportunities"
                  className="of-input h-11 lg:h-10 w-full pl-9 pr-9 text-sm placeholder:text-[#74796F]"
                />
                {filters.query && (
                  <button
                    type="button"
                    onClick={() => setFilters((prev) => ({ ...prev, query: '' }))}
                    aria-label="Clear search query"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-[#74796F] hover:text-[#354B3B] cursor-pointer"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setMobileFiltersOpen((prev) => !prev)}
                aria-expanded={mobileFiltersOpen}
                aria-controls="active-opportunities-filters"
                className={`lg:hidden inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg border px-3.5 text-xs font-semibold transition-colors cursor-pointer motion-reduce:transition-none ${
                  mobileFiltersOpen || activeFilterCount > 0
                    ? 'border-[#354B3B] bg-[#EEF0DF] text-[#354B3B]'
                    : 'border-[#D4D9C4] bg-[#FCFBF7] text-[#354B3B] hover:border-[#789575]'
                }`}
              >
                <SlidersHorizontal className="h-4 w-4 shrink-0 text-[#567254]" strokeWidth={1.75} aria-hidden="true" />
                <span>Filters</span>
                {activeFilterCount > 0 && (
                  <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#354B3B] px-1.5 text-[11px] font-semibold text-[#F8F8F0]">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            </div>

            {/* Horizontal Filter Controls */}
            <div
              id="active-opportunities-filters"
              className={`${
                mobileFiltersOpen ? 'grid' : 'hidden'
              } lg:flex grid-cols-1 sm:grid-cols-2 lg:flex-nowrap items-center gap-2 pt-2.5 border-t border-[#E4E7D4] lg:pt-0 lg:border-t-0 shrink-0`}
            >
              <SelectDropdown
                aria-label="Filter by opportunity type"
                value={filters.opportunityType}
                onChange={(e) => {
                  setVisibleCount(PAGE_BATCH_SIZE);
                  setFilters((prev) => ({
                    ...prev,
                    opportunityType: e.target.value as ActiveOpportunityTypeFilter,
                  }));
                }}
                wrapperClassName="w-full lg:w-[138px]"
                selectClassName="!h-11 lg:!h-10 bg-[#FCFBF7] text-xs font-medium"
              >
                <option value="All">All types</option>
                {ACTIVE_OPPORTUNITY_TYPES.map((typeOption) => (
                  <option key={typeOption} value={typeOption}>
                    {typeOption}
                  </option>
                ))}
              </SelectDropdown>

              <SelectDropdown
                aria-label="Filter by location"
                value={filters.location}
                onChange={(e) => {
                  setVisibleCount(PAGE_BATCH_SIZE);
                  setFilters((prev) => ({ ...prev, location: e.target.value }));
                }}
                wrapperClassName="w-full lg:w-[134px]"
                selectClassName="!h-11 lg:!h-10 bg-[#FCFBF7] text-xs font-medium"
              >
                <option value="All">All locations</option>
                {locationOptions.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </SelectDropdown>

              <SelectDropdown
                aria-label="Filter by compensation"
                value={filters.compensationStatus}
                onChange={(e) => {
                  setVisibleCount(PAGE_BATCH_SIZE);
                  setFilters((prev) => ({
                    ...prev,
                    compensationStatus: e.target.value as ActiveCompensationFilter,
                  }));
                }}
                wrapperClassName="w-full lg:w-[144px]"
                selectClassName="!h-11 lg:!h-10 bg-[#FCFBF7] text-xs font-medium"
              >
                <option value="All">Compensation</option>
                <option value="Disclosed">Disclosed only</option>
                <option value="Not disclosed">Not disclosed</option>
              </SelectDropdown>

              <SelectDropdown
                aria-label="Filter by application deadline"
                value={filters.deadline ?? 'All'}
                onChange={(e) => {
                  setVisibleCount(PAGE_BATCH_SIZE);
                  setFilters((prev) => ({
                    ...prev,
                    deadline: e.target.value as ActiveDeadlineFilter,
                  }));
                }}
                wrapperClassName="w-full lg:w-[146px]"
                selectClassName="!h-11 lg:!h-10 bg-[#FCFBF7] text-xs font-medium"
              >
                <option value="All">Any deadline</option>
                <option value="Within 7 days">Closes in 7 days</option>
                <option value="Within 30 days">Closes in 30 days</option>
              </SelectDropdown>

              <SelectDropdown
                aria-label="Sort active opportunities"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as ActiveOpportunitySortOption)}
                wrapperClassName="w-full sm:col-span-2 lg:col-span-1 lg:w-[152px]"
                selectClassName="!h-11 lg:!h-10 bg-[#FCFBF7] text-xs font-medium"
              >
                <option value="closing_soonest">Closing soonest</option>
                <option value="recently_approved">Recently approved</option>
                <option value="organization_az">Organization (A–Z)</option>
              </SelectDropdown>
            </div>
          </div>

          {hasAnyFilterOrQuery && (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E7D4] pt-2 text-xs text-[#585E53]">
              <span>
                Showing <strong className="font-semibold text-[#354B3B]">{filteredOpportunities.length}</strong> of{' '}
                {allOpportunities.length} open
              </span>
              <button
                type="button"
                onClick={() => {
                  setVisibleCount(PAGE_BATCH_SIZE);
                  resetFilters();
                }}
                className="btn-tertiary text-xs"
              >
                Clear filters
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <div className="mt-8">
        {loading ? (
          <CardGridSkeleton
            count={4}
            columnsClassName="grid-cols-1 md:grid-cols-2"
            heightClassName="h-[276px]"
            label="Loading active opportunities"
          />
        ) : error ? (
          <EmptyState
            icon={AlertCircle}
            title="Unable to load active opportunities"
            description={error}
            actions={
              <button
                type="button"
                onClick={reload}
                className="btn-sage-primary inline-flex min-h-[44px] items-center justify-center px-5 py-2.5 text-sm"
              >
                Try again
              </button>
            }
          />
        ) : filteredOpportunities.length === 0 ? (
          <EmptyState
            icon={Sparkles}
            title={
              hasAnyFilterOrQuery
                ? 'No matching active opportunities'
                : 'No active opportunities right now'
            }
            description={
              hasAnyFilterOrQuery
                ? 'Try adjusting your search keywords, location, or deadline filter to view more results.'
                : 'Reviewed opportunities appear here while their application deadline in Asia/Kolkata IST remains open.'
            }
            actions={
              <>
                {hasAnyFilterOrQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setVisibleCount(PAGE_BATCH_SIZE);
                      resetFilters();
                    }}
                    className="btn-sage-secondary inline-flex min-h-[44px] items-center justify-center px-5 py-2.5 text-sm"
                  >
                    Clear filters
                  </button>
                )}
                <Link
                  to="/contact"
                  state={{ type: 'active_opportunity' }}
                  className="btn-sage-primary inline-flex min-h-[44px] items-center justify-center px-5 py-2.5 text-sm"
                >
                  Submit an Opportunity
                </Link>
              </>
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
              {visibleItems.map((opp) => (
                <ActiveOpportunityCard key={opp.id} opportunity={opp} />
              ))}
            </div>

            {filteredOpportunities.length > visibleCount && (
              <div className="mt-10 flex justify-center border-t border-[#D4D9C4] pt-6">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_BATCH_SIZE)}
                  className="btn-sage-secondary inline-flex min-h-[44px] items-center justify-center px-6 py-2.5 text-sm"
                >
                  Show {Math.min(PAGE_BATCH_SIZE, filteredOpportunities.length - visibleCount)} more
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Editorial Source Verification & Lifecycle Guide */}
      <section
        aria-labelledby="active-opp-standards-heading"
        className="of-surface-soft mt-10 p-5 sm:p-6 text-[#30372F]"
      >
        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2 border-b border-[#D4D9C4] pb-3">
          <h2 id="active-opp-standards-heading" className="font-display text-base sm:text-lg font-bold text-[#354B3B]">
            Source Verification &amp; Expiry Standards
          </h2>
          <Link to="/companies" className="btn-tertiary text-xs shrink-0">
            Browse Permanent Company Directory
          </Link>
        </div>

        <dl className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs sm:text-[13px]">
          <div className="of-surface p-4">
            <dt className="font-display font-bold text-[#354B3B]">
              Manual Source Verification
            </dt>
            <dd className="mt-1.5 text-[#585E53] leading-relaxed">
              Every active listing is reviewed before publication and links both the original public announcement and the official application destination, without fabricating undisclosed stipends or start dates.
            </dd>
          </div>

          <div className="of-surface p-4">
            <dt className="font-display font-bold text-[#354B3B]">
              Closing Dates &amp; Automatic Expiry
            </dt>
            <dd className="mt-1.5 text-[#585E53] leading-relaxed">
              Application deadlines follow calendar closing dates in Asia/Kolkata (IST). Once a closing date passes, the opening automatically retires from public listings.
            </dd>
          </div>

          <div className="of-surface p-4">
            <dt className="font-display font-bold text-[#354B3B]">
              Openings vs Career Portals
            </dt>
            <dd className="mt-1.5 text-[#585E53] leading-relaxed">
              Active Opportunities highlight specific dated announcements. To check year-round hiring across 743 employers, visit the{' '}
              <Link to="/companies" className="font-semibold text-[#354B3B] underline underline-offset-4">
                Company Directory
              </Link>{' '}
              or validate a URL via{' '}
              <Link to="/career-guard" className="font-semibold text-[#354B3B] underline underline-offset-4">
                CareerGuard (Beta)
              </Link>.
            </dd>
          </div>
        </dl>
      </section>
    </PageContainer>
  );
}

export default ActiveOpportunities;
