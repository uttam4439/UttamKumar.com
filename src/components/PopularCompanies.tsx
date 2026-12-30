import { Link } from 'react-router-dom';
import { ALL_COMPANIES } from '../data/companiesRepository';
import { sortCompanies } from '../utils/companyFilters';
import { CompanyCard } from './CompanyCard';

export function PopularCompanies() {
  const featuredCompanies = sortCompanies(ALL_COMPANIES, 'featured').slice(0, 4);

  return (
    <section className="border-b border-[#C9D0B6] bg-[#F7F7EF] py-12 sm:py-16 lg:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">

        {/* Editorial Section Header */}
        <div className="flex flex-col md:flex-row md:items-end md:justify-between border-b border-[#DDE2CB] pb-6">
          <div>
            <span className="text-xs font-semibold text-[#567254]">
              Featured Employers
            </span>
            <h2 className="mt-2 font-display text-[clamp(1.65rem,4.5vw,2.75rem)] font-bold tracking-tight leading-[1.1] text-[#344B38] text-balance">
              Popular Companies to Explore
            </h2>
            <p className="mt-2 text-sm text-[#585E53] max-w-[54ch] leading-relaxed text-pretty">
              Explore leading technology companies and enterprise employers with verified official career portals across India and globally.
            </p>
          </div>

          <div className="mt-4 md:mt-0">
            <Link
              to="/companies"
              className="inline-flex items-center text-sm font-medium text-[#344B38] underline decoration-[#A9B99B] underline-offset-4 hover:text-[#27392A] hover:decoration-[#344B38] transition-colors"
            >
              View all companies
            </Link>
          </div>
        </div>

        {/* Company Cards Grid */}
        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
          {featuredCompanies.map((company) => (
            <CompanyCard key={company.id} company={company} />
          ))}
        </div>

      </div>
    </section>
  );
}
