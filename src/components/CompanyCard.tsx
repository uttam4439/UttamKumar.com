import { Link } from 'react-router-dom';
import { ArrowUpRight, Briefcase, CheckCheck, MapPin, Sparkles } from 'lucide-react';
import type { Company } from '../types/company';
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

    return (
      <Link
        to={`/companies/${company.id}`}
        aria-label={`${company.name} — ${company.industry}. View company details`}
        className={`group relative flex h-full flex-col justify-between rounded-sm border border-[#2B2E27] bg-[#181A16] p-3 sm:p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#C7FF43]/75 hover:bg-[#20231D] shadow-sm ${className}`}
      >
        <div>
          {/* Top Row: Compact Logo Badge + Featured / Arrow Affordance */}
          <div className="flex items-start justify-between gap-2">
            <CompanyBadge company={company.name} logoUrl={company.logoUrl} size="sm" />
            <div className="flex items-center gap-1 shrink-0">
              {company.featured && (
                <span
                  title="Featured Employer"
                  className="inline-flex h-5 w-5 items-center justify-center rounded-xs border border-[#C7FF43]/40 bg-[#C7FF43]/15 text-[#C7FF43]"
                >
                  <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
                </span>
              )}
              <ArrowUpRight
                className="h-4 w-4 shrink-0 text-[#85877D] transition-transform duration-150 group-hover:text-[#C7FF43] group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                aria-hidden="true"
              />
            </div>
          </div>

          {/* Company Name & Sector */}
          <div className="mt-2.5 min-w-0">
            <h3 className="font-display text-[13px] sm:text-sm font-bold leading-snug text-[#F1F0E9] group-hover:text-[#C7FF43] transition-colors line-clamp-2 break-words">
              {company.name}
            </h3>
            <span className="mt-1 block font-mono text-[10px] font-semibold text-[#C7FF43]/90 truncate">
              {displayIndustry}
            </span>
          </div>
        </div>

        {/* Bottom Summary Row: Location & Verified Status */}
        <div className="mt-2.5 flex items-center justify-between gap-1.5 border-t border-[#2B2E27]/70 pt-2 font-mono text-[10px] text-[#85877D] min-w-0">
          <span className="inline-flex items-center gap-1 min-w-0">
            <MapPin className="h-3 w-3 shrink-0 text-[#C7FF43]" aria-hidden="true" />
            <span className="truncate">{primaryLocation}</span>
          </span>
          {isRemote ? (
            <span className="shrink-0 rounded-xs border border-[#2B2E27] bg-[#111310] px-1.5 py-0.5 text-[9px] text-[#B1B3A9]">
              Remote
            </span>
          ) : (
            <CheckCheck className="h-3.5 w-3.5 shrink-0 text-[#C7FF43]/80" aria-label="Verified" />
          )}
        </div>
      </Link>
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
      {/* 3D Top Specular Light Bar */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] rounded-t-md bg-gradient-to-r from-transparent via-[#C7FF43]/40 to-transparent transition-all duration-300 group-hover:via-[#C7FF43] group-hover:h-[2px]"
        aria-hidden="true"
      />

      {/* Cyber CAD 3D Corner Bracket Accents */}
      <div
        className="pointer-events-none absolute top-1.5 left-1.5 h-2 w-2 border-t-2 border-l-2 border-[#C7FF43]/20 transition-colors group-hover:border-[#C7FF43]/60"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute bottom-1.5 right-1.5 h-2 w-2 border-b-2 border-r-2 border-[#C7FF43]/20 transition-colors group-hover:border-[#C7FF43]/60"
        aria-hidden="true"
      />

      <div>
        {/* Row 1: Cyber Status Bar (Sector + 3D Badges) */}
        <div className="flex items-center justify-between gap-2 border-b border-[#2B2E27]/60 pb-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono text-[10px] font-bold tracking-wider text-[#C7FF43] uppercase truncate">
              {displayIndustry}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isWideCard && (
              <span className="hidden sm:inline-flex items-center rounded-xs border border-[#3A3F33] bg-[#111310] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#85877D] uppercase tracking-wider">
                3D WIDE
              </span>
            )}
            {company.featured && (
              <span className="inline-flex items-center gap-1 rounded-sm bg-[#C7FF43]/15 px-2 py-0.5 font-mono text-[10px] font-bold text-[#C7FF43] uppercase border border-[#C7FF43]/40 shadow-[0_0_10px_rgba(199,255,67,0.25)]">
                <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Featured</span>
              </span>
            )}
            {company.isSample && (
              <span className="rounded-sm border border-[#2B2E27] bg-[#111310] px-2 py-0.5 font-mono text-[10px] text-[#85877D]">
                Sample
              </span>
            )}
          </div>
        </div>

        {/* Row 2: 3D Hero Stage (3D Sculpted Logo Plate + Full Company Name) */}
        <div className="mt-3.5 flex items-start gap-3.5">
          <Link
            to={`/companies/${company.id}`}
            className="group/logo shrink-0 rounded-md p-1 bg-[#111310] border border-[#2B2E27] shadow-[inset_0_2px_4px_rgba(0,0,0,0.6),0_4px_10px_rgba(0,0,0,0.4)] transition-all duration-300 group-hover:border-[#C7FF43]/50 group-hover:shadow-[0_0_14px_rgba(199,255,67,0.2)]"
          >
            <div className="transform transition-transform duration-200 group-hover/logo:scale-105 group-hover/logo:-translate-y-0.5">
              <CompanyBadge company={company.name} logoUrl={company.logoUrl} size={isWideCard ? 'lg' : 'md'} />
            </div>
          </Link>

          {/* Company Name given 100% full width — No Truncation, Clean Wrapping */}
          <div className="min-w-0 flex-1">
            <h3
              className={`font-display font-black leading-snug text-[#F1F0E9] group-hover:text-[#C7FF43] transition-colors break-words ${titleSizeClass}`}
            >
              <Link to={`/companies/${company.id}`} className="hover:underline">
                {company.name}
              </Link>
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] text-[#85877D]">
              <span className="text-[#B1B3A9]">{company.locations[0]}</span>
              {company.locations.length > 1 && (
                <span className="text-[10px] text-[#6A6C63]">+{company.locations.length - 1} more locations</span>
              )}
            </div>
          </div>
        </div>

        {/* Row 3: Specialty Panel & Attributes (Adaptive Bento Layout for Wide Cards) */}
        <div className={isWideCard ? 'mt-4 grid grid-cols-1 md:grid-cols-2 gap-3.5' : 'mt-4 space-y-3'}>
          {/* Core Specialty Pod with Inset Shadow */}
          <div className="rounded-sm border border-[#2B2E27] bg-[#111310]/90 p-3 shadow-[inset_0_2px_4px_rgba(0,0,0,0.5)]">
            <div className="flex items-center justify-between">
              <span className="editorial-tag text-[9px] text-[#C7FF43] block normal-case tracking-normal font-semibold">
                Core specialty:
              </span>
              <span className="font-mono text-[9px] text-[#85877D]">
                {company.workModes.join(' • ')}
              </span>
            </div>
            <p className="mt-1 text-xs sm:text-sm font-medium leading-relaxed text-[#F1F0E9] line-clamp-2">
              {company.famousFor || company.description}
            </p>
          </div>

          {/* Key Tactical Chips & Tags */}
          <div className="flex flex-col justify-between gap-2.5 min-w-0">
            <div className="flex flex-wrap gap-1.5 text-xs font-mono min-w-0">
              <span className="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-sm border border-[#2B2E27] bg-[#111310] px-2.5 py-1 text-[#B1B3A9]">
                <MapPin className="h-3 w-3 shrink-0 text-[#C7FF43]" aria-hidden="true" />
                <span className="truncate">{company.locations.join(' • ')}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#2B2E27] bg-[#111310] px-2.5 py-1 text-[#85877D]">
                <Briefcase className="h-3 w-3 shrink-0 text-[#85877D]" aria-hidden="true" />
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
                  className="min-h-[30px] cursor-pointer rounded-xs border border-[#2B2E27] bg-[#1C1F1A] px-2 py-1 font-mono text-[10px] font-semibold text-[#B1B3A9] transition-all hover:border-[#C7FF43] hover:text-[#F1F0E9] hover:bg-[#20231D]"
                >
                  {cat}
                </button>
              ))}
              {company.categories.length > (isWideCard ? 5 : 3) && (
                <span className="inline-flex items-center rounded-xs border border-[#2B2E27] bg-[#111310] px-1.5 py-0.5 font-mono text-[9px] text-[#85877D]">
                  +{company.categories.length - (isWideCard ? 5 : 3)}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Row 4: 3D Bottom Dock & Tactile Action Button */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#2B2E27]/80 pt-3.5">
        <div className="flex flex-col font-mono text-[10px] text-[#85877D] min-w-0">
          <span className="flex items-center gap-1 text-[#C7FF43] font-semibold">
            <CheckCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Official Portal Verified</span>
          </span>
          <span className="text-[9px] text-[#6A6C63]">Checked {formatDisplayDate(company.lastVerified)}</span>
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
            className="min-h-[40px] sm:min-h-0 rounded-sm border border-[#2B2E27] bg-[#111310] px-4 py-2 font-mono text-xs font-bold text-[#85877D]"
          >
            Link Pending
          </button>
        )}
      </div>
    </article>
  );
}
