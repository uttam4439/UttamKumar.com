import { Link } from 'react-router-dom';
import { ArrowUpRight, Briefcase, CheckCheck, ExternalLink, MapPin } from 'lucide-react';
import type { Company } from '../types/company';
import { getCompanyPath } from '../utils/companySlug';
import { formatDisplayDate, isValidHttpUrl } from '../utils/jobValidation';
import { CompanyBadge } from './CompanyBadge';

export interface CompanyCardProps {
  company: Company;
  onSelectCategory?: (category: string) => void;
  isWide?: boolean;
  variant?: 'full' | 'compact';
  className?: string;
}

/**
 * Analyzes company name and profile characteristics to dynamically
 * size cards in the directory grid (long names get expanded 2-column footprint).
 */
export function isCompanyWide(company: Company): boolean {
  const len = company.name.length;
  // If name is 18+ characters, or featured entity with 14+ characters,
  // or has long uninterrupted enterprise words (>10 letters)
  const hasLongWord = company.name.split(/\s+/).some((word) => word.length >= 11);
  return len >= 18 || (Boolean(company.featured) && len >= 14) || hasLongWord;
}

/**
 * Formats sector name so on narrow 1-column cards it never gets truncated
 */
function getDisplayIndustry(industry: string, isWide: boolean): string {
  if (isWide) return industry;
  switch (industry) {
    case 'IT Services & Consulting':
      return 'IT & Consulting';
    case 'Indian Product & Startup':
      return 'Indian Product';
    case 'Finance & Other Industries':
      return 'Finance & Banking';
    default:
      return industry;
  }
}

export function CompanyCard({
  company,
  onSelectCategory,
  isWide,
  variant = 'full',
  className = '',
}: CompanyCardProps) {
  const hasValidUrl = isValidHttpUrl(company.careersUrl);
  const isWideCard = isWide ?? isCompanyWide(company);
  const nameLen = company.name.length;
  const displayIndustry = getDisplayIndustry(company.industry, variant === 'full' ? isWideCard : false);

  if (variant === 'compact') {
    const primaryLocation = company.locations[0] ?? (company.workModes.includes('Remote') ? 'Remote' : 'Global');
    const isRemote = company.workModes.includes('Remote');
    const primaryWorkMode = isRemote ? 'Remote' : (company.workModes[0] ?? 'On-site');

    return (
      <article
        className={`group relative flex h-full flex-col justify-between rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-2.5 sm:p-3 transition-all duration-150 hover:-translate-y-0.5 hover:border-[#789575] hover:bg-[#FCFBF7] hover:shadow-sm focus-within:ring-2 focus-within:ring-[#344B38] ${className}`}
      >
        <div className="min-w-0">
          {/* Top Row: Company Logo + Featured Indicator */}
          <div className="flex items-start justify-between gap-2">
            <CompanyBadge company={company.name} logoUrl={company.logoUrl} size="sm" />
            {company.featured && (
              <span
                title="Featured Employer"
                className="inline-flex shrink-0 items-center justify-center rounded-xs border border-[#A9B99B] bg-[#E5E8CE] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[#344B38]"
              >
                Featured
              </span>
            )}
          </div>

          {/* Primary Content: Company Name (Most Prominent) & Sector */}
          <div className="mt-2 min-w-0">
            <h3 className="font-display text-[13.5px] sm:text-[14.5px] font-bold leading-snug text-[#344B38] group-hover:text-[#27392A] transition-colors line-clamp-2 break-words">
              <Link
                to={getCompanyPath(company)}
                aria-label={`${company.name} — ${displayIndustry}. View company profile`}
                className="after:absolute after:inset-0 after:z-0 focus:outline-none"
              >
                {company.name}
              </Link>
            </h3>
            <p className="mt-0.5 font-mono text-[10px] font-semibold text-[#567254] truncate">
              {displayIndustry}
            </p>
          </div>

          {/* Compact Location & Work Mode Metadata */}
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1 font-mono text-[10px] text-[#585E53] min-w-0">
            <span className="inline-flex items-center gap-1 min-w-0 max-w-full">
              <MapPin className="h-3 w-3 shrink-0 text-[#789575]" aria-hidden="true" />
              <span className="truncate">{primaryLocation}</span>
            </span>
            <span className="inline-flex shrink-0 items-center rounded-xs border border-[#DDE2CB] bg-[#EEF1DF] px-1.5 py-0.5 text-[9px] font-medium text-[#344B38]">
              {primaryWorkMode}
            </span>
          </div>
        </div>

        {/* Bottom Official Career Page Action (Clickable independently above card link) */}
        <div className="mt-2.5 border-t border-[#DDE2CB] pt-2">
          {hasValidUrl ? (
            <a
              href={company.careersUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open ${company.name} official career page (opens in new tab)`}
              title={`Official Career Page — ${company.name}`}
              className="group/career relative z-10 inline-flex min-h-[34px] sm:min-h-[30px] w-full items-center justify-between gap-1 rounded-xs border border-[#C9D0B6] bg-[#EEF1DF] px-2.5 py-1 font-mono text-[10.5px] font-semibold text-[#344B38] transition-colors hover:border-[#344B38] hover:bg-[#344B38] hover:text-[#F7F7EF] focus:outline-none focus:ring-2 focus:ring-[#344B38]"
            >
              <span className="inline-flex items-center gap-1 min-w-0">
                <CheckCheck className="h-3 w-3 shrink-0 text-[#567254] group-hover/career:text-[#E5E8CE]" aria-hidden="true" />
                <span className="truncate">Careers</span>
              </span>
              <ExternalLink className="h-3 w-3 shrink-0 opacity-75" aria-hidden="true" />
            </a>
          ) : (
            <span className="inline-flex min-h-[34px] sm:min-h-[30px] w-full items-center justify-center rounded-xs border border-[#DDE2CB] bg-[#EEF1DF]/60 px-2 py-1 font-mono text-[10px] text-[#585E53]">
              Link Pending
            </span>
          )}
        </div>
      </article>
    );
  }

  // Responsive font sizing based on length analysis to prevent any clipping
  const titleSizeClass =
    nameLen > 28
      ? 'text-sm sm:text-base'
      : nameLen > 18
      ? 'text-base sm:text-lg'
      : 'text-lg sm:text-xl';

  return (
    <article
      className={`company-3d-card group flex h-full flex-col justify-between p-4 sm:p-5 ${
        isWideCard ? 'sm:p-6' : ''
      } ${className}`}
    >
      <div>
        {/* Row 1: Editorial Status Bar */}
        <div className="flex items-center justify-between gap-2 border-b border-[#DDE2CB] pb-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono text-[10px] font-bold tracking-wider text-[#567254] uppercase truncate">
              {displayIndustry}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {company.featured && (
              <span className="inline-flex items-center rounded-sm bg-[#E5E8CE] px-2 py-0.5 font-mono text-[10px] font-bold text-[#344B38] uppercase border border-[#A9B99B]">
                <span>Featured</span>
              </span>
            )}
            {company.isSample && (
              <span className="rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-2 py-0.5 font-mono text-[10px] text-[#585E53]">
                Sample
              </span>
            )}
          </div>
        </div>

        {/* Row 2: Logo + Full Company Name */}
        <div className="mt-3.5 flex items-start gap-3.5">
          <Link
            to={getCompanyPath(company)}
            className="group/logo shrink-0 rounded-sm p-1 bg-[#EEF1DF] border border-[#C9D0B6] transition-all duration-200 group-hover:border-[#789575]"
          >
            <div className="transform transition-transform duration-200 group-hover/logo:scale-105">
              <CompanyBadge company={company.name} logoUrl={company.logoUrl} size={isWideCard ? 'lg' : 'md'} />
            </div>
          </Link>

          <div className="min-w-0 flex-1">
            <h3
              className={`font-display font-bold leading-snug text-[#344B38] group-hover:text-[#27392A] transition-colors break-words ${titleSizeClass}`}
            >
              <Link to={getCompanyPath(company)} className="hover:underline">
                {company.name}
              </Link>
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] text-[#585E53]">
              <span className="text-[#292D29] font-medium">{company.locations[0]}</span>
              {company.locations.length > 1 && (
                <span className="text-[10px] text-[#585E53]">+{company.locations.length - 1} more locations</span>
              )}
            </div>
          </div>
        </div>

        {/* Row 3: Specialty Panel & Attributes */}
        <div className={isWideCard ? 'mt-4 grid grid-cols-1 md:grid-cols-2 gap-3.5' : 'mt-4 space-y-3'}>
          <div className="rounded-sm border border-[#DDE2CB] bg-[#EEF1DF]/75 p-3">
            <div className="flex items-center justify-between">
              <span className="editorial-tag text-[9px] text-[#567254] block normal-case tracking-normal font-semibold">
                Core specialty:
              </span>
              <span className="font-mono text-[9px] text-[#585E53]">
                {company.workModes.join(' • ')}
              </span>
            </div>
            <p className="mt-1 text-xs sm:text-sm font-medium leading-relaxed text-[#292D29] line-clamp-2">
              {company.famousFor || company.description}
            </p>
          </div>

          {/* Key Chips & Tags */}
          <div className="flex flex-col justify-between gap-2.5 min-w-0">
            <div className="flex flex-wrap gap-1.5 text-xs font-mono min-w-0">
              <span className="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-2.5 py-1 text-[#292D29]">
                <MapPin className="h-3 w-3 shrink-0 text-[#567254]" aria-hidden="true" />
                <span className="truncate">{company.locations.join(' • ')}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-2.5 py-1 text-[#585E53]">
                <Briefcase className="h-3 w-3 shrink-0 text-[#585E53]" aria-hidden="true" />
                <span>{company.workModes.join(' / ')}</span>
              </span>
            </div>

            {/* Career Categories */}
            <div className="flex flex-wrap gap-1.5">
              {company.categories.slice(0, isWideCard ? 5 : 3).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onSelectCategory?.(cat)}
                  className="min-h-[30px] cursor-pointer rounded-xs border border-[#C9D0B6] bg-[#F7F7EF] px-2 py-1 font-mono text-[10px] font-semibold text-[#344B38] transition-colors hover:border-[#789575] hover:bg-[#E5E8CE]"
                >
                  {cat}
                </button>
              ))}
              {company.categories.length > (isWideCard ? 5 : 3) && (
                <span className="inline-flex items-center rounded-xs border border-[#C9D0B6] bg-[#EEF1DF] px-1.5 py-0.5 font-mono text-[9px] text-[#585E53]">
                  +{company.categories.length - (isWideCard ? 5 : 3)}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Row 4: Bottom Dock & CTA */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#DDE2CB] pt-3.5">
        <div className="flex flex-col font-mono text-[10px] text-[#585E53] min-w-0">
          <span className="flex items-center gap-1 text-[#344B38] font-semibold">
            <CheckCheck className="h-3.5 w-3.5 shrink-0 text-[#567254]" aria-hidden="true" />
            <span>Official Portal Verified</span>
          </span>
          <span className="text-[9px] text-[#585E53]" suppressHydrationWarning>Checked {formatDisplayDate(company.lastVerified)}</span>
        </div>

        {hasValidUrl ? (
          <a
            href={company.careersUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-3d-tactile group/btn relative z-10 inline-flex min-h-[40px] sm:min-h-0 items-center justify-center gap-1.5 rounded-sm px-4 py-2 font-mono text-xs font-bold shrink-0 cursor-pointer"
          >
            <span>Explore Careers</span>
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 transition-transform duration-150 group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5" aria-hidden="true" />
          </a>
        ) : (
          <button
            type="button"
            disabled
            className="min-h-[40px] sm:min-h-0 rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-4 py-2 font-mono text-xs font-bold text-[#585E53]"
          >
            Link Pending
          </button>
        )}
      </div>
    </article>
  );
}
