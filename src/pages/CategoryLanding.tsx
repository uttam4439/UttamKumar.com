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
import { ALL_COMPANIES } from '../data/companiesRepository';
import {
  findPublishedCategoryBySlug,
  getPublishedCategoryPages,
} from '../data/categoryPages';
import { sortCompanies } from '../utils/companyFilters';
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

  usePageSeo({
    title: categoryData
      ? categoryData.seoTitle
      : 'Category Not Found — Opportunity Finder',
    description: categoryData
      ? categoryData.seoDescription
      : 'The requested career category does not exist in our verified directory.',
    canonicalPath: categoryData ? `/categories/${categoryData.slug}` : '/categories',
    robots: categoryData ? 'index, follow' : 'noindex, follow',
  });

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

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 text-[#F1F0E9]">
      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-2 font-mono text-xs text-[#85877D]">
        <Link to="/" className="hover:text-[#C7FF43] transition-colors">
          Home
        </Link>
        <span aria-hidden="true">/</span>
        <Link to="/categories" className="hover:text-[#C7FF43] transition-colors">
          Categories
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-[#F1F0E9] font-semibold">{categoryData.name}</span>
      </nav>

      {/* Editorial Header */}
      <header className="border-b border-[#2B2E27] pb-8">
        <span className="editorial-tag text-[#C7FF43] normal-case tracking-normal font-semibold">
          {categoryData.tagline}
        </span>
        <h1 className="mt-2 font-display text-[clamp(1.5rem,4.5vw,3rem)] font-black tracking-tight text-[#F1F0E9] leading-[1.12] text-balance">
          {categoryData.h1}
        </h1>
        <p className="mt-3 text-[13.5px] sm:text-sm text-[#B1B3A9] max-w-[68ch] leading-relaxed text-pretty">
          {categoryData.intro}
        </p>

        {/* Key Highlights */}
        <div className="mt-5 flex flex-wrap gap-2">
          {categoryData.highlights.map((item) => (
            <span
              key={item}
              className="rounded-sm border border-[#2B2E27] bg-[#181A16] px-2.5 py-1 font-mono text-[11px] text-[#B1B3A9]"
            >
              {item}
            </span>
          ))}
        </div>

        {/* Category Snapshot Metrics */}
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-sm border border-[#2B2E27] bg-[#181A16] p-4">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#85877D] block">
              Verified Career Portals
            </span>
            <p className="mt-1 font-display text-xl font-bold text-[#C7FF43]">
              {sortedCompanies.length} Employers
            </p>
          </div>
          <div className="rounded-sm border border-[#2B2E27] bg-[#181A16] p-4">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#85877D] block">
              India Presence
            </span>
            <p className="mt-1 font-display text-xl font-bold text-[#F1F0E9]">
              {indiaCount} Portals
            </p>
          </div>
          <div className="rounded-sm border border-[#2B2E27] bg-[#181A16] p-4">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#85877D] block">
              Remote-Friendly Options
            </span>
            <p className="mt-1 font-display text-xl font-bold text-[#70C8FF]">
              {remoteCount} Portals
            </p>
          </div>
        </div>
      </header>

      {/* Guidance & Directory Transparency Callout */}
      <section className="mt-6 rounded-sm border border-[#2B2E27] bg-[#181A16] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <ShieldCheck className="h-5 w-5 shrink-0 text-[#C7FF43] mt-0.5" aria-hidden="true" />
          <div className="min-w-0 text-xs text-[#B1B3A9] leading-relaxed">
            <strong className="font-mono text-[#F1F0E9] block">
              Direct Application Tip &amp; Directory Charter
            </strong>
            <p className="mt-1">{categoryData.applicationTip}</p>
            <p className="mt-1 text-[11px] text-[#85877D]">
              Opportunity Finder is an independent discovery index, not a recruitment agency. Verify live role openings directly on each official corporate portal.
            </p>
          </div>
        </div>
        <Link
          to={`/companies${categoryData.directoryQuery}`}
          className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-sm border border-[#2B2E27] bg-[#111310] px-4 py-2 font-mono text-xs font-bold text-[#C7FF43] hover:border-[#C7FF43] transition-colors whitespace-nowrap"
        >
          <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Advanced Filters</span>
        </Link>
      </section>

      {/* Verified Employers Grid */}
      <section className="mt-8" aria-labelledby="category-directory-heading">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <h2 id="category-directory-heading" className="font-display text-lg sm:text-xl font-bold text-[#F1F0E9]">
            Verified {categoryData.name} Career Portals ({sortedCompanies.length})
          </h2>
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#85877D]">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#C7FF43]" aria-hidden="true" />
            <span>Tap any card for official URL &amp; verification date</span>
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-3.5">
          {sortedCompanies.slice(0, visibleCount).map((company) => (
            <CompanyCard key={company.id} company={company} variant="compact" />
          ))}
        </div>

        {sortedCompanies.length > visibleCount && (
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3 border-t border-[#2B2E27] pt-6">
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => prev + PAGE_BATCH_SIZE)}
              className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-sm bg-[#C7FF43] px-6 py-2.5 font-mono text-xs font-bold text-[#111310] transition-transform hover:scale-[1.02] active:scale-95 cursor-pointer"
            >
              <span>
                Load {Math.min(PAGE_BATCH_SIZE, sortedCompanies.length - visibleCount)} More
              </span>
              <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setVisibleCount(sortedCompanies.length)}
              className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center rounded-sm border border-[#2B2E27] bg-[#181A16] px-5 py-2.5 font-mono text-xs font-bold text-[#F1F0E9] hover:border-[#85877D] hover:bg-[#20231D] transition-colors cursor-pointer"
            >
              Show All ({sortedCompanies.length})
            </button>
          </div>
        )}
      </section>

      {/* Related Category Hubs */}
      {relatedCategories.length > 0 && (
        <section className="mt-12 border-t border-[#2B2E27] pt-8">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <span className="editorial-tag text-[#85877D] normal-case tracking-normal font-semibold">
                Explore Related Fields
              </span>
              <h2 className="mt-1 font-display text-lg sm:text-xl font-bold text-[#F1F0E9]">
                More Career Categories
              </h2>
            </div>
            <Link
              to="/categories"
              className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#C7FF43] hover:underline"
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
                className="group flex flex-col justify-between rounded-sm border border-[#2B2E27] bg-[#181A16] p-4 transition-all hover:border-[#C7FF43]/70 hover:-translate-y-0.5"
              >
                <div>
                  <div className="flex items-center justify-between font-mono text-[10px] text-[#C7FF43]">
                    <span className="inline-flex items-center gap-1">
                      <Globe className="h-3 w-3" aria-hidden="true" />
                      <span>{rel.companyCount} Portals</span>
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#85877D] group-hover:text-[#C7FF43]" aria-hidden="true" />
                  </div>
                  <h3 className="mt-2 font-display text-base font-bold text-[#F1F0E9] group-hover:text-[#C7FF43] transition-colors">
                    {rel.name}
                  </h3>
                  <p className="mt-1 text-xs text-[#B1B3A9] line-clamp-2 leading-relaxed">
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
