import { Link } from 'react-router-dom';
import { ArrowUpRight, Compass } from 'lucide-react';
import { FEATURE_FLAGS } from '../config/features';
import { ALL_COMPANIES } from '../data/companiesRepository';
import { getPublishedCategoryPages } from '../data/categoryPages';

export function PopularCategoriesSection() {
  const categories = getPublishedCategoryPages(ALL_COMPANIES);

  return (
    <section
      aria-labelledby="categories-hub-heading"
      className="border-b border-[#C9D0B6] bg-[#F7F7EF] py-14 lg:py-20 text-[#292D29]"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between border-b border-[#DDE2CB] pb-6">
          <div>
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-[#567254]" aria-hidden="true" />
              <span className="editorial-tag text-[#567254] normal-case tracking-normal font-semibold">
                Curated Career Hubs
              </span>
            </div>
            <h2
              id="categories-hub-heading"
              className="mt-3 font-display text-[clamp(1.65rem,4.8vw,2.75rem)] font-bold uppercase tracking-tight leading-[1.08] text-[#344B38] text-balance"
            >
              Browse by Career Category
            </h2>
            <p className="mt-2.5 text-[13.5px] sm:text-sm text-[#585E53] max-w-[58ch] leading-relaxed text-pretty">
              Jump straight to verified company career portals grouped by discipline—from software and mobile engineering to animation, UI/UX design, startups, and internships.
            </p>
          </div>

          <div className="mt-4 md:mt-0 flex flex-wrap items-center gap-4 shrink-0">
            {FEATURE_FLAGS.PUBLIC_JOBS_PAGE && (
              <Link
                to="/jobs"
                className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#344B38] border-b border-[#789575] pb-0.5 hover:text-[#567254] hover:border-[#344B38] transition-colors"
              >
                <span>Verified Active Openings</span>
                <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
            )}
            <Link
              to="/categories"
              className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#344B38] border-b border-[#789575] pb-0.5 hover:text-[#567254] hover:border-[#344B38] transition-colors"
            >
              <span>All {categories.length} Career Hubs</span>
              <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {categories.map((cat) => (
            <Link
              key={cat.slug}
              to={`/categories/${cat.slug}`}
              className="group flex flex-col justify-between rounded-md border border-[#C9D0B6] bg-[#FAFBF5] p-3.5 sm:p-4 transition-all duration-150 hover:-translate-y-0.5 hover:border-[#789575] hover:bg-[#EEF1DF] hover:shadow-xs"
            >
              <div>
                <span className="font-mono text-[10px] font-bold text-[#567254] block">
                  {cat.companyCount} Verified Portals
                </span>
                <h3 className="mt-1 font-display text-sm sm:text-base font-bold text-[#344B38] group-hover:underline leading-snug">
                  {cat.name}
                </h3>
                <p className="mt-1 text-[11.5px] text-[#585E53] line-clamp-2 leading-snug">
                  {cat.tagline}
                </p>
              </div>
              <div className="mt-3 pt-2 border-t border-[#DDE2CB] flex items-center justify-between font-mono text-[10px] font-bold text-[#344B38]">
                <span>Explore Portals</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#567254] group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
