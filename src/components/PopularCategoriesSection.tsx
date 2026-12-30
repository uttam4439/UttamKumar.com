import { Layers } from 'lucide-react';
import { Link } from 'react-router-dom';
import { FEATURE_FLAGS } from '../config/features';
import { ALL_COMPANIES } from '../data/companiesRepository';
import { getPublishedCategoryPages } from '../data/categoryPages';
import { PageContainer } from './ui/PageContainer';
import { SectionHeader } from './ui/SectionHeader';

export function PopularCategoriesSection() {
  const categories = getPublishedCategoryPages(ALL_COMPANIES);

  return (
    <section
      aria-labelledby="categories-hub-heading"
      className="border-b border-[#D4D9C4] bg-[#F8F8F0] py-12 sm:py-16 lg:py-20 text-[#30372F]"
    >
      <PageContainer>
        <SectionHeader
          id="categories-hub-heading"
          eyebrow="Curated Career Hubs"
          eyebrowIcon={Layers}
          title="Browse by Career Category"
          description="Jump straight to verified company career portals grouped by discipline — from software and mobile engineering to animation, UI/UX design, startups, and internships."
          action={
            <div className="flex flex-wrap items-center gap-4 shrink-0">
              {FEATURE_FLAGS.PUBLIC_JOBS_PAGE && (
                <Link to="/jobs" className="btn-tertiary text-sm">
                  Verified active openings
                </Link>
              )}
              <Link to="/categories" className="btn-tertiary text-sm">
                All {categories.length} career hubs
              </Link>
            </div>
          }
        />

        <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
          {categories.map((cat) => (
            <Link
              key={cat.slug}
              to={`/categories/${cat.slug}`}
              className="of-card-interactive group flex flex-col justify-between p-4 sm:p-5 bg-[#FCFBF7]"
            >
              <div>
                <h3 className="font-display text-sm sm:text-base font-bold text-[#354B3B] group-hover:underline underline-offset-4 leading-snug">
                  {cat.name}
                </h3>
                <p className="mt-1.5 text-xs text-[#585E53] line-clamp-2 leading-relaxed">
                  {cat.tagline}
                </p>
              </div>
              <span className="mt-3.5 inline-flex w-fit items-center rounded-full border border-[#D4D9C4] bg-[#EEF0DF] px-2.5 py-0.5 text-[11px] font-semibold text-[#354B3B]">
                {cat.companyCount} verified portals
              </span>
            </Link>
          ))}
        </div>
      </PageContainer>
    </section>
  );
}
