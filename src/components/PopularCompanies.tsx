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
              <span className="h-2 w-2 rounded-full bg-[#C7FF43]" />
              <span className="editorial-tag text-[#85877D]">
                SELECTED EMPLOYERS // DIRECT HUBS
              </span>
            </div>
            <h2 className="mt-3 font-display text-3xl sm:text-5xl font-black uppercase tracking-tight text-[#F1F0E9]">
              COMPANIES WORTH EXPLORING.
            </h2>
            <p className="mt-2 text-sm text-[#B1B3A9] max-w-xl">
              Authentic corporate career destinations across mobile, cloud, AI, and enterprise tech. We verify where to apply.
            </p>
          </div>

          <div className="mt-4 md:mt-0">
            <Link
              to="/companies"
              className="inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-wider text-[#C7FF43] border-b border-[#C7FF43] pb-0.5 hover:text-[#D4FF6B] hover:border-[#D4FF6B] transition-colors"
            >
              <span>VIEW FULL COMPANY LEDGER</span>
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
