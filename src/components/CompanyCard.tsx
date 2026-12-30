import { Link } from 'react-router-dom';
import { ExternalLink, MapPin } from 'lucide-react';
import type { Company } from '../types/company';
import { getCompanyPath } from '../utils/companySlug';
import { formatDisplayDate, isValidHttpUrl } from '../utils/jobValidation';
import { CompanyBadge } from './CompanyBadge';
import { StatusBadge } from './ui/StatusBadge';

export interface CompanyCardProps {
  company: Company;
  onSelectCategory?: (category: string) => void;
  isWide?: boolean;
  variant?: 'full' | 'compact';
  className?: string;
}

/**
 * Analyzes company name and profile characteristics to dynamically
 * size cards in the directory grid.
 */
export function isCompanyWide(company: Company): boolean {
  const len = company.name.length;
  const hasLongWord = company.name.split(/\s+/).some((word) => word.length >= 11);
  return len >= 18 || (Boolean(company.featured) && len >= 14) || hasLongWord;
}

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
  const displayIndustry = getDisplayIndustry(
    company.industry,
    variant === 'full' ? isWideCard : false,
  );

  if (variant === 'compact') {
    const primaryLocation =
      company.locations[0] ?? (company.workModes.includes('Remote') ? 'Remote' : 'Global');
    const isRemote = company.workModes.includes('Remote');
    const primaryWorkMode = isRemote ? 'Remote' : company.workModes[0];
    const compactMeta = [primaryLocation, primaryWorkMode].filter(Boolean).join(' · ');

    return (
      <article
        className={`of-card-interactive group relative flex h-full flex-col justify-between p-3.5 focus-within:ring-2 focus-within:ring-[#354B3B] ${className}`}
      >
        <div className="min-w-0">
          {/* Top Row: Company Logo + Subtle Featured Label */}
          <div className="flex items-start justify-between gap-2">
            <CompanyBadge company={company.name} logoUrl={company.logoUrl} size="sm" />
            {company.featured && (
              <span
                title="Featured Employer"
                className="shrink-0 rounded-full border border-[#D4D9C4] bg-[#EEF0DF] px-2 py-0.5 text-[10px] font-semibold text-[#354B3B]"
              >
                Featured
              </span>
            )}
          </div>

          {/* Primary Content: Company Name & Industry */}
          <div className="mt-3 min-w-0">
            <h3 className="font-display text-[14.5px] sm:text-[15px] font-bold leading-snug text-[#354B3B] group-hover:text-[#27392A] transition-colors line-clamp-2 break-words">
              <Link
                to={getCompanyPath(company)}
                aria-label={`${company.name} — ${displayIndustry}. View company profile`}
                className="after:absolute after:inset-0 after:z-0 focus:outline-none"
              >
                {company.name}
              </Link>
            </h3>
            <p className="mt-0.5 text-xs font-medium text-[#567254] truncate">
              {displayIndustry}
            </p>
          </div>

          {/* Concise Secondary Metadata */}
          {compactMeta && (
            <p className="mt-2 inline-flex max-w-full items-center gap-1 text-[11.5px] text-[#585E53]">
              <MapPin className="h-3 w-3 shrink-0 text-[#789575]" aria-hidden="true" />
              <span className="truncate">{compactMeta}</span>
            </p>
          )}
        </div>

        {/* Clean Careers Text Link */}
        <div className="mt-3 border-t border-[#E4E7D4] pt-2">
          {hasValidUrl ? (
            <a
              href={company.careersUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open ${company.name} official career page (opens in new tab)`}
              title={`Official Career Page — ${company.name}`}
              className="btn-tertiary relative z-10 inline-flex min-h-[32px] items-center gap-1.5 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#354B3B]"
            >
              <span>Careers</span>
              <ExternalLink className="h-3 w-3 shrink-0 opacity-80" aria-hidden="true" />
            </a>
          ) : (
            <span className="inline-flex min-h-[32px] items-center text-[11.5px] text-[#585E53]">
              Link pending
            </span>
          )}
        </div>
      </article>
    );
  }

  const titleSizeClass =
    nameLen > 28
      ? 'text-base sm:text-lg'
      : 'text-lg sm:text-xl';

  const fullSummary = company.famousFor || company.description;
  const locationText =
    company.locations.length > 0
      ? `${company.locations[0]}${company.locations.length > 1 ? ` +${company.locations.length - 1} more` : ''}`
      : 'Global';

  return (
    <article
      className={`of-card-interactive group flex h-full flex-col justify-between p-5 sm:p-6 ${className}`}
    >
      <div>
        {/* Top Metadata */}
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E4E7D4]">
          <span className="text-xs font-semibold text-[#567254] truncate">
            {displayIndustry}
          </span>

          <div className="flex items-center gap-2 shrink-0">
            {company.featured && (
              <StatusBadge tone="verified">Featured</StatusBadge>
            )}
            {company.isSample && (
              <StatusBadge tone="neutral">Sample</StatusBadge>
            )}
          </div>
        </div>

        {/* Logo + Company Name */}
        <div className="mt-4 flex items-start gap-3.5">
          <Link to={getCompanyPath(company)} className="shrink-0">
            <CompanyBadge company={company.name} logoUrl={company.logoUrl} size={isWideCard ? 'lg' : 'md'} />
          </Link>

          <div className="min-w-0 flex-1">
            <h3
              className={`font-display font-bold leading-snug text-[#354B3B] group-hover:text-[#27392A] transition-colors break-words ${titleSizeClass}`}
            >
              <Link to={getCompanyPath(company)} className="hover:underline underline-offset-4">
                {company.name}
              </Link>
            </h3>
            <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-[#585E53]">
              <MapPin className="h-3 w-3 shrink-0 text-[#789575]" aria-hidden="true" />
              <span>
                {locationText}{company.workModes.length > 0 ? ` · ${company.workModes.join(' / ')}` : ''}
              </span>
            </p>
          </div>
        </div>

        {/* Concise Description */}
        {fullSummary && (
          <p className="mt-3.5 text-xs sm:text-sm leading-relaxed text-[#585E53] line-clamp-2">
            {fullSummary}
          </p>
        )}

        {/* Career Categories */}
        {company.categories.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {company.categories.slice(0, isWideCard ? 4 : 3).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => onSelectCategory?.(cat)}
                className="of-chip px-2.5 py-0.5 text-[11px] cursor-pointer"
              >
                {cat}
              </button>
            ))}
            {company.categories.length > (isWideCard ? 4 : 3) && (
              <span className="inline-flex items-center px-1.5 py-0.5 text-[11px] text-[#585E53]">
                +{company.categories.length - (isWideCard ? 4 : 3)} more
              </span>
            )}
          </div>
        )}
      </div>

      {/* Bottom Footer */}
      <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#E4E7D4] pt-3.5">
        <span className="text-xs text-[#585E53] truncate" suppressHydrationWarning>
          Checked {formatDisplayDate(company.lastVerified)}
        </span>

        {hasValidUrl ? (
          <a
            href={company.careersUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${company.name} official career page (opens in new tab)`}
            className="btn-sage-secondary relative z-10 inline-flex min-h-[36px] items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs shrink-0"
          >
            <span>Careers</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />
          </a>
        ) : (
          <span className="text-xs font-medium text-[#585E53]">
            Link pending
          </span>
        )}
      </div>
    </article>
  );
}
