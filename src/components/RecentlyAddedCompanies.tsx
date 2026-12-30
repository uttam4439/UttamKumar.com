import { Clock3, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ALL_COMPANIES } from '../data/companiesRepository';
import { sortCompanies } from '../utils/companyFilters';
import { getCompanyPath } from '../utils/companySlug';
import { formatDisplayDate, isValidHttpUrl } from '../utils/jobValidation';
import { CompanyBadge } from './CompanyBadge';
import { PageContainer } from './ui/PageContainer';
import { SectionHeader } from './ui/SectionHeader';

export function RecentlyAddedCompanies() {
  const recentCompanies = sortCompanies(ALL_COMPANIES, 'latest').slice(0, 4);

  return (
    <section className="border-b border-[#D4D9C4] bg-[#E5E8CE] py-12 sm:py-16 lg:py-20">
      <PageContainer>
        <SectionHeader
          eyebrow="Recently Verified Companies"
          eyebrowIcon={Clock3}
          title="Recently Added Companies"
          description="Organizations recently verified with active official career portals."
          action={
            <Link
              to="/companies?sort=latest"
              className="btn-tertiary inline-flex items-center text-sm"
            >
              View recently checked
            </Link>
          }
        />

        {/* Chronological Directory List */}
        <div className="of-surface mt-8 divide-y divide-[#D4D9C4] overflow-hidden">
          {recentCompanies.map((company, idx) => {
            const hasValidUrl = isValidHttpUrl(company.careersUrl);

            return (
              <div
                key={company.id}
                className="group flex flex-col md:flex-row md:items-center md:justify-between py-4 sm:py-5 gap-3 transition-colors hover:bg-[#EEF0DF]/70 px-4 sm:px-6"
              >
                {/* Left: Index badge + Company info */}
                <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0">
                  <span className="font-display text-xs font-bold text-[#789575] w-5 shrink-0 mt-1 sm:mt-0">
                    0{idx + 1}
                  </span>
                  <CompanyBadge company={company.name} logoUrl={company.logoUrl} size="sm" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <h3 className="font-display text-base font-bold text-[#354B3B] group-hover:text-[#27392A] transition-colors truncate">
                        <Link to={getCompanyPath(company)} className="hover:underline underline-offset-4">
                          {company.name}
                        </Link>
                      </h3>
                      <span className="text-xs font-medium text-[#567254]">
                        {company.industry}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#585E53] truncate">
                      {company.categories.slice(0, 3).join(' · ')}
                    </p>
                  </div>
                </div>

                {/* Right: Verified Date & Clean Careers Link */}
                <div className="flex items-center justify-between md:justify-end gap-4 sm:gap-6 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-[#E4E7D4]">
                  <span className="text-xs text-[#585E53] truncate" suppressHydrationWarning>
                    Checked {formatDisplayDate(company.lastVerified)}
                  </span>

                  {hasValidUrl && (
                    <a
                      href={company.careersUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Open ${company.name} official career page (opens in new tab)`}
                      className="btn-tertiary inline-flex min-h-[36px] items-center gap-1.5 text-xs sm:text-sm shrink-0"
                    >
                      <span>Careers</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </PageContainer>
    </section>
  );
}
