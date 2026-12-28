import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Compass,
  Globe,
  ShieldCheck,
} from 'lucide-react';
import { CompanyCard } from '../components/CompanyCard';
import { FEATURE_FLAGS } from '../config/features';
import { ALL_COMPANIES } from '../data/companiesRepository';
import {
  findPublishedCategoryBySlug,
  getPublishedCategoryPages,
} from '../data/categoryPages';
import {
  filterVerifiedOpportunitiesForCategory,
  getVerifiedOpportunityPath,
  VERIFIED_OPPORTUNITIES,
} from '../data/verifiedOpportunitiesRepository';
import { sortCompanies } from '../utils/companyFilters';
import { buildCategoryLandingSeoData } from '../utils/seoMetadata';
import { usePageSeo } from '../hooks/usePageSeo';
import { NotFound } from './NotFound';

const PAGE_BATCH_SIZE = 40;

export function CategoryLanding() {
  const { slug } = useParams<{ slug: string }>();
  const [visibleCount, setVisibleCount] = useState(PAGE_BATCH_SIZE);

  const categoryData = useMemo(
    () => findPublishedCategoryBySlug(ALL_COMPANIES, slug),
    [slug]
  );

  const allPublishedCategories = useMemo(
    () => getPublishedCategoryPages(ALL_COMPANIES),
    []
  );

  useEffect(() => {
    setVisibleCount(PAGE_BATCH_SIZE);
    window.scrollTo(0, 0);
  }, [slug]);

  const categorySeo = useMemo(() => {
    if (!categoryData) {
      return {
        title: 'Category Not Found | Opportunity Finder',
        description: 'The requested career category does not exist in our verified directory.',
        canonicalPath: '/categories',
        robots: 'noindex, follow',
      };
    }
    return buildCategoryLandingSeoData(categoryData, categoryData.companies);
  }, [categoryData]);

  usePageSeo(categorySeo);

  if (!categoryData) {
    return <NotFound />;
  }

  const sortedCompanies = useMemo(
    () => sortCompanies(categoryData.companies, 'featured'),
    [categoryData.companies]
  );

  const remoteCount = useMemo(
    () =>
      categoryData.companies.filter((c) => c.workModes.includes('Remote')).length,
    [categoryData.companies]
  );

  const indiaCount = useMemo(
    () =>
      categoryData.companies.filter((c) =>
        c.locations.some((loc) => loc.toLowerCase().includes('india'))
      ).length,
    [categoryData.companies]
  );

  const relatedCategories = useMemo(
    () =>
      categoryData.relatedSlugs
        .map((relSlug) =>
          allPublishedCategories.find((item) => item.slug === relSlug)
        )
        .filter((item): item is NonNullable<typeof item> => Boolean(item)),
    [categoryData.relatedSlugs, allPublishedCategories]
  );

  const matchingOpportunities = useMemo(
    () => filterVerifiedOpportunitiesForCategory(VERIFIED_OPPORTUNITIES, categoryData),
    [categoryData]
  );

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 text-[#292D29]">
      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-2 font-mono text-xs text-[#585E53]">
        <Link to="/" className="hover:text-[#344B38] transition-colors">
          Home
        </Link>
        <span aria-hidden="true">/</span>
        <Link to="/categories" className="hover:text-[#344B38] transition-colors">
          Categories
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-[#344B38] font-semibold">{categoryData.name}</span>
      </nav>

      {/* Editorial Header */}
      <header className="border-b border-[#C9D0B6] pb-8">
        <span className="editorial-tag text-[#567254] normal-case tracking-normal font-semibold">
          {categoryData.tagline}
        </span>
        <h1 className="mt-2 font-display text-[clamp(1.5rem,4.5vw,3rem)] font-bold tracking-tight text-[#344B38] leading-[1.12] text-balance">
          {categoryData.h1}
        </h1>
        <p className="mt-3 text-[13.5px] sm:text-sm text-[#585E53] max-w-[68ch] leading-relaxed text-pretty">
          {categoryData.intro}
        </p>

        {/* Key Highlights */}
        <div className="mt-5 flex flex-wrap gap-2">
          {categoryData.highlights.map((item) => (
            <span
              key={item}
              className="rounded-sm border border-[#C9D0B6] bg-[#F7F7EF] px-2.5 py-1 font-mono text-[11px] text-[#344B38]"
            >
              {item}
            </span>
          ))}
        </div>

        {/* Category Snapshot Metrics */}
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-4 shadow-xs">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#585E53] block">
              Verified Career Portals
            </span>
            <p className="mt-1 font-display text-xl font-bold text-[#344B38]">
              {sortedCompanies.length} Employers
            </p>
          </div>
          <div className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-4 shadow-xs">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#585E53] block">
              India Presence
            </span>
            <p className="mt-1 font-display text-xl font-bold text-[#344B38]">
              {indiaCount} Portals
            </p>
          </div>
          <div className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-4 shadow-xs">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#585E53] block">
              Remote-Friendly Options
            </span>
            <p className="mt-1 font-display text-xl font-bold text-[#567254]">
              {remoteCount} Portals
            </p>
          </div>
        </div>
      </header>

      {/* Guidance & Directory Transparency Callout */}
      <section className="mt-6 rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-start gap-3 min-w-0">
          <ShieldCheck className="h-5 w-5 shrink-0 text-[#567254] mt-0.5" aria-hidden="true" />
          <div className="min-w-0 text-xs text-[#292D29] leading-relaxed">
            <strong className="font-mono text-[#344B38] block">
              Direct Application Tip &amp; Directory Charter
            </strong>
            <p className="mt-1">{categoryData.applicationTip}</p>
            <p className="mt-1 text-[11px] text-[#585E53]">
              Opportunity Finder is an independent discovery index, not a recruitment agency. Verify live role openings directly on each official corporate portal.
            </p>
          </div>
        </div>
        <Link
          to={`/companies${categoryData.directoryQuery}`}
          className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-sm border border-[#A9B99B] bg-[#E5E8CE] px-4 py-2 font-mono text-xs font-bold text-[#344B38] hover:border-[#344B38] transition-colors whitespace-nowrap"
        >
          <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Advanced Filters</span>
        </Link>
      </section>

      {/* Verified Active Openings in this Domain (only when real listings match) */}
      {matchingOpportunities.length > 0 && (
        <section className="mt-8" aria-labelledby="category-openings-heading">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
            <h2 id="category-openings-heading" className="font-display text-lg sm:text-xl font-bold text-[#344B38]">
              Verified Active Openings in {categoryData.name} ({matchingOpportunities.length})
            </h2>
            {FEATURE_FLAGS.PUBLIC_JOBS_PAGE && (
              <Link
                to="/jobs"
                className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#567254] hover:text-[#344B38] hover:underline"
              >
                <span>Browse all active jobs</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {matchingOpportunities.slice(0, 6).map((opp) => (
              <Link
                key={opp.id}
                to={getVerifiedOpportunityPath(opp)}
                className="group flex flex-col justify-between gap-2.5 rounded-sm border border-[#C9D0B6] bg-[#F7F7EF] p-4 shadow-xs hover:border-[#789575] transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold text-[#567254] truncate">
                      {opp.companyName}
                    </span>
                    <span className="shrink-0 rounded-sm bg-[#EEF1DF] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#344B38]">
                      Verified
                    </span>
                  </div>
                  <h3 className="mt-1 font-display text-sm sm:text-[15px] font-bold text-[#344B38] group-hover:underline leading-snug line-clamp-2">
                    {opp.title}
                  </h3>
                </div>
                <p className="font-mono text-[11px] text-[#585E53] truncate">
                  {[
                    opp.locationRaw || [opp.city, opp.country].filter(Boolean).join(', ') || 'Official Portal',
                    opp.workMode,
                    opp.experienceLevel,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Verified Employers Grid */}
      <section className="mt-8" aria-labelledby="category-directory-heading">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <h2 id="category-directory-heading" className="font-display text-lg sm:text-xl font-bold text-[#344B38]">
            Verified {categoryData.name} Career Portals ({sortedCompanies.length})
          </h2>
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#585E53]">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#567254]" aria-hidden="true" />
            <span>Tap any card for official URL &amp; verification date</span>
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5 sm:gap-3">
          {sortedCompanies.slice(0, visibleCount).map((company) => (
            <CompanyCard key={company.id} company={company} variant="compact" />
          ))}
        </div>

        {sortedCompanies.length > visibleCount && (
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3 border-t border-[#C9D0B6] pt-6">
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => prev + PAGE_BATCH_SIZE)}
              className="btn-sage-primary inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-sm px-6 py-2.5 font-mono text-xs font-bold cursor-pointer"
            >
              <span>
                Load {Math.min(PAGE_BATCH_SIZE, sortedCompanies.length - visibleCount)} More
              </span>
              <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setVisibleCount(sortedCompanies.length)}
              className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center rounded-sm border border-[#A9B99B] bg-[#F7F7EF] px-5 py-2.5 font-mono text-xs font-bold text-[#344B38] hover:border-[#344B38] hover:bg-[#EEF1DF] transition-colors cursor-pointer"
            >
              Show All ({sortedCompanies.length})
            </button>
          </div>
        )}
      </section>

      {/* Related Category Hubs */}
      {relatedCategories.length > 0 && (
        <section className="mt-12 border-t border-[#C9D0B6] pt-8">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <span className="editorial-tag text-[#567254] normal-case tracking-normal font-semibold">
                Explore Related Fields
              </span>
              <h2 className="mt-1 font-display text-lg sm:text-xl font-bold text-[#344B38]">
                More Career Categories
              </h2>
            </div>
            <Link
              to="/categories"
              className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#344B38] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>All Categories</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {relatedCategories.map((rel) => (
              <Link
                key={rel.slug}
                to={`/categories/${rel.slug}`}
                className="editorial-hover-card group flex flex-col justify-between rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-4 hover:border-[#789575]"
              >
                <div>
                  <div className="flex items-center justify-between font-mono text-[10px] text-[#567254]">
                    <span className="inline-flex items-center gap-1">
                      <Globe className="h-3 w-3" aria-hidden="true" />
                      <span>{rel.companyCount} Portals</span>
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#777D72] group-hover:text-[#344B38]" aria-hidden="true" />
                  </div>
                  <h3 className="mt-2 font-display text-base font-bold text-[#344B38] group-hover:text-[#27392A] transition-colors">
                    {rel.name}
                  </h3>
                  <p className="mt-1 text-xs text-[#585E53] line-clamp-2 leading-relaxed">
                    {rel.tagline}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default CategoryLanding;
