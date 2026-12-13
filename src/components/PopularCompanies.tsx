import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { ALL_COMPANIES } from '../data/companiesRepository';
import { sortCompanies } from '../utils/companyFilters';
import { CompanyCard } from './CompanyCard';

export function PopularCompanies() {
  const featuredCompanies = sortCompanies(ALL_COMPANIES, 'featured').slice(0, 4);

  return (
    <section className="border-b border-[#2B2E27] bg-[#111310] py-16 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        
        {/* Editorial Section Header */}
        <div className="flex flex-col md:flex-row md:items-end md:justify-between border-b border-[#2B2E27] pb-6">
          <div>
            <div className="flex items-center gap-2">
              <span className="editorial-tag text-[#85877D] normal-case tracking-normal font-semibold">
                Featured Employers
              </span>
            </div>
            <h2 className="mt-3 font-display text-[clamp(1.65rem,4.8vw,3rem)] font-black uppercase tracking-tight leading-[1.08] text-[#F1F0E9] text-balance">
              Popular Companies to Explore
            </h2>
            <p className="mt-2.5 text-[13.5px] sm:text-sm text-[#B1B3A9] max-w-[54ch] leading-relaxed text-pretty">
              Explore leading technology companies and enterprise employers with verified official career portals across India and globally.
            </p>
          </div>

          <div className="mt-4 md:mt-0">
            <Link
              to="/companies"
              className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#C7FF43] border-b border-[#C7FF43] pb-0.5 hover:text-[#D4FF6B] hover:border-[#D4FF6B] transition-colors"
            >
              <span>View All Companies</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Company Cards Grid */}
        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
          {featuredCompanies.map((company) => (
            <CompanyCard key={company.id} company={company} />
          ))}
        </div>

      </div>
    </section>
  );
}
