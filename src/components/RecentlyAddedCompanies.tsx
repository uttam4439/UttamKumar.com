import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { ALL_COMPANIES } from '../data/companiesRepository';
import { sortCompanies } from '../utils/companyFilters';
import { getCompanyPath } from '../utils/companySlug';
import { formatDisplayDate, isValidHttpUrl } from '../utils/jobValidation';
import { CompanyBadge } from './CompanyBadge';

export function RecentlyAddedCompanies() {
  const recentCompanies = sortCompanies(ALL_COMPANIES, 'latest').slice(0, 4);

  return (
    <section className="border-b border-[#C9D0B6] bg-[#E5E8CE] py-12 sm:py-16 lg:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">

        {/* Editorial Section Header */}
        <div className="flex flex-col md:flex-row md:items-end md:justify-between border-b border-[#C9D0B6] pb-6">
          <div>
            <span className="text-xs font-semibold text-[#435B41]">
              Recently Verified Companies
            </span>
            <h2 className="mt-2 font-display text-[clamp(1.65rem,4.5vw,2.75rem)] font-bold tracking-tight leading-[1.1] text-[#344B38] text-balance">
              Recently Added Companies
            </h2>
            <p className="mt-2 text-sm text-[#585E53] max-w-[54ch] leading-relaxed text-pretty">
              Organizations recently verified with active official career portals.
            </p>
          </div>

          <div className="mt-4 md:mt-0">
            <Link
              to="/companies?sort=latest"
              className="inline-flex items-center text-sm font-medium text-[#344B38] underline decoration-[#A9B99B] underline-offset-4 hover:decoration-[#344B38] transition-colors"
            >
              View recently checked
            </Link>
          </div>
        </div>

        {/* Chronological Directory List */}
        <div className="mt-8 divide-y divide-[#C9D0B6] rounded-md border border-[#C9D0B6] bg-[#F7F7EF] overflow-hidden">
          {recentCompanies.map((company, idx) => {
            const hasValidUrl = isValidHttpUrl(company.careersUrl);

            return (
              <div
                key={company.id}
                className="group flex flex-col md:flex-row md:items-center md:justify-between py-4 sm:py-5 gap-3 transition-colors hover:bg-[#EEF1DF] px-4 sm:px-6"
              >
                {/* Left: Index number + Company info */}
                <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0">
                  <span className="font-mono text-xs font-semibold text-[#585E53] w-5 shrink-0 mt-1 sm:mt-0">
                    0{idx + 1}
                  </span>
                  <CompanyBadge company={company.name} logoUrl={company.logoUrl} size="sm" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <h3 className="font-display text-base font-bold text-[#344B38] group-hover:text-[#27392A] transition-colors truncate">
                        <Link to={getCompanyPath(company)} className="hover:underline">
                          {company.name}
                        </Link>
                      </h3>
                      <span className="text-xs text-[#567254]">
                        {company.industry}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#585E53] truncate">
                      {company.categories.slice(0, 3).join(' · ')}
                    </p>
                  </div>
                </div>

                {/* Right: Verified Date & Clean Careers Link */}
                <div className="flex items-center justify-between md:justify-end gap-4 sm:gap-6 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-[#DDE2CB]">
                  <span className="text-xs text-[#585E53] truncate" suppressHydrationWarning>
                    Checked {formatDisplayDate(company.lastVerified)}
                  </span>

                  {hasValidUrl && (
                    <a
                      href={company.careersUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Open ${company.name} official career page (opens in new tab)`}
                      className="inline-flex min-h-[36px] items-center gap-1.5 text-xs sm:text-sm font-medium text-[#344B38] underline decoration-[#A9B99B] underline-offset-4 hover:decoration-[#344B38] shrink-0"
                    >
                      <span>Careers</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-75" aria-hidden="true" />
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
