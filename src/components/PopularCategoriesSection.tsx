import { Link } from 'react-router-dom';
import { FEATURE_FLAGS } from '../config/features';
import { ALL_COMPANIES } from '../data/companiesRepository';
import { getPublishedCategoryPages } from '../data/categoryPages';

export function PopularCategoriesSection() {
  const categories = getPublishedCategoryPages(ALL_COMPANIES);

  return (
    <section
      aria-labelledby="categories-hub-heading"
      className="border-b border-[#C9D0B6] bg-[#F7F7EF] py-12 sm:py-16 lg:py-20 text-[#292D29]"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between border-b border-[#DDE2CB] pb-6">
          <div>
            <span className="text-xs font-semibold text-[#567254]">
              Curated Career Hubs
            </span>
            <h2
              id="categories-hub-heading"
              className="mt-2 font-display text-[clamp(1.65rem,4.5vw,2.75rem)] font-bold tracking-tight leading-[1.1] text-[#344B38] text-balance"
            >
              Browse by Career Category
            </h2>
            <p className="mt-2 text-sm text-[#585E53] max-w-[58ch] leading-relaxed text-pretty">
              Jump straight to verified company career portals grouped by discipline — from software and mobile engineering to animation, UI/UX design, startups, and internships.
            </p>
          </div>

          <div className="mt-4 md:mt-0 flex flex-wrap items-center gap-4 shrink-0">
            {FEATURE_FLAGS.PUBLIC_JOBS_PAGE && (
              <Link
                to="/jobs"
                className="text-sm font-medium text-[#344B38] underline decoration-[#A9B99B] underline-offset-4 hover:decoration-[#344B38] transition-colors"
              >
                Verified active openings
              </Link>
            )}
            <Link
              to="/categories"
              className="text-sm font-medium text-[#344B38] underline decoration-[#A9B99B] underline-offset-4 hover:decoration-[#344B38] transition-colors"
            >
              All {categories.length} career hubs
            </Link>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {categories.map((cat) => (
            <Link
              key={cat.slug}
              to={`/categories/${cat.slug}`}
              className="group flex flex-col justify-between rounded-md border border-[#C9D0B6] bg-[#FAFBF5] p-3.5 sm:p-4 transition-colors hover:border-[#789575] hover:bg-[#EEF1DF]"
            >
              <div>
                <h3 className="font-display text-sm sm:text-base font-bold text-[#344B38] group-hover:underline leading-snug">
                  {cat.name}
                </h3>
                <p className="mt-1 text-xs text-[#585E53] line-clamp-2 leading-snug">
                  {cat.tagline}
                </p>
              </div>
              <span className="mt-3 text-[11px] font-medium text-[#567254] block">
                {cat.companyCount} verified portals
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
