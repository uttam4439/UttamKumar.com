import { Link } from 'react-router-dom';
import { ArrowUpRight, CheckCheck } from 'lucide-react';
import { ALL_COMPANIES } from '../data/companiesRepository';
import { sortCompanies } from '../utils/companyFilters';
import { getCompanyPath } from '../utils/companySlug';
import { formatDisplayDate, isValidHttpUrl } from '../utils/jobValidation';
import { CompanyBadge } from './CompanyBadge';

export function RecentlyAddedCompanies() {
  const recentCompanies = sortCompanies(ALL_COMPANIES, 'latest').slice(0, 4);

  return (
    <section className="border-b border-[#C9D0B6] bg-[#E5E8CE] py-16 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">

        {/* Editorial Section Header */}
        <div className="flex flex-col md:flex-row md:items-end md:justify-between border-b border-[#C9D0B6] pb-6">
          <div>
            <div className="flex items-center gap-2">
              <span className="editorial-tag text-[#435B41] normal-case tracking-normal font-semibold">
                Recently Verified Companies
              </span>
            </div>
            <h2 className="mt-3 font-display text-[clamp(1.65rem,4.8vw,3rem)] font-bold uppercase tracking-tight leading-[1.08] text-[#344B38] text-balance">
              Recently Added Companies
            </h2>
            <p className="mt-2.5 text-[13.5px] sm:text-sm text-[#585E53] max-w-[54ch] leading-relaxed text-pretty">
              Organizations recently verified with active official career portals.
            </p>
          </div>

          <div className="mt-4 md:mt-0">
            <Link
              to="/companies?sort=latest"
              className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#344B38] border-b border-[#789575] pb-0.5 hover:text-[#567254] hover:border-[#344B38] transition-colors"
            >
              <span>View Recently Checked</span>
              <ArrowUpRight className="h-4 w-4 shrink-0" />
            </Link>
          </div>
        </div>

        {/* Chronological Table / Ledger Layout */}
        <div className="mt-10 divide-y divide-[#C9D0B6] rounded-md border border-[#C9D0B6] bg-[#F7F7EF] shadow-xs overflow-hidden">
          {recentCompanies.map((company, idx) => {
            const hasValidUrl = isValidHttpUrl(company.careersUrl);

            return (
              <div
                key={company.id}
                className="group flex flex-col md:flex-row md:items-center md:justify-between py-5 sm:py-6 gap-4 transition-colors hover:bg-[#EEF1DF] px-4 sm:px-6"
              >
                {/* Left: Index number + Company info */}
                <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0">
                  <span className="font-mono text-xs font-bold text-[#585E53] w-6 shrink-0 mt-1 sm:mt-0">
                    0{idx + 1}
                  </span>
                  <CompanyBadge company={company.name} logoUrl={company.logoUrl} size="sm" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-base sm:text-lg font-bold text-[#344B38] group-hover:text-[#27392A] transition-colors truncate">
                        <Link to={getCompanyPath(company)} className="hover:underline">
                          {company.name}
                        </Link>
                      </h3>
                      <span className="hidden sm:inline-block font-mono text-[10px] text-[#585E53] border border-[#C9D0B6] bg-[#E5E8CE]/60 px-2 py-0.5 rounded-sm">
                        {company.industry}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {company.categories.slice(0, 3).map((cat) => (
                        <span key={cat} className="rounded-sm border border-[#DDE2CB] bg-[#EEF1DF] px-1.5 py-0.5 font-mono text-[10px] text-[#344B38]">
                          {cat}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right: Date & Action */}
                <div className="flex flex-wrap sm:flex-nowrap items-center justify-between md:justify-end gap-3 sm:gap-6 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-[#DDE2CB]">
                  <div className="font-mono text-xs text-[#585E53] flex items-center gap-1.5">
                    <CheckCheck className="h-3.5 w-3.5 shrink-0 text-[#567254]" />
                    <span className="truncate" suppressHydrationWarning>Checked {formatDisplayDate(company.lastVerified)}</span>
                  </div>

                  {hasValidUrl && (
                    <a
                      href={company.careersUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-sage-primary inline-flex min-h-[40px] sm:min-h-0 items-center justify-center gap-1.5 rounded-sm px-3.5 py-2 sm:py-1.5 font-mono text-xs font-bold shrink-0"
                    >
                      <span>Explore Careers</span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>

      </div>
    </section>
  );
}
