import { Link } from 'react-router-dom';
import { ArrowUpRight, Briefcase, CheckCheck, MapPin, Sparkles } from 'lucide-react';
import type { Company } from '../types/company';
import { formatDisplayDate, isValidHttpUrl } from '../utils/jobValidation';
import { CompanyBadge } from './CompanyBadge';

interface CompanyCardProps {
  company: Company;
  onSelectCategory?: (category: string) => void;
}

export function CompanyCard({ company, onSelectCategory }: CompanyCardProps) {
  const hasValidUrl = isValidHttpUrl(company.careersUrl);

  return (
    <article className="group relative flex h-full flex-col justify-between rounded-sm border border-[#2B2E27] bg-[#181A16] p-5 sm:p-6 lg:p-7 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-[#85877D]/60 hover:shadow-xl">
      <div>
        {/* Header: Logo, Name, Industry, Featured Badge */}
        <div className="flex items-start justify-between gap-3 sm:gap-4">
          <div className="flex items-start gap-3 sm:gap-3.5 min-w-0">
            <Link to={`/companies/${company.id}`} className="shrink-0">
              <CompanyBadge company={company.name} logoUrl={company.logoUrl} size="md" />
            </Link>
            <div className="min-w-0">
              <span className="font-mono text-[10px] font-bold tracking-widest text-[#C7FF43] uppercase block truncate">
                {company.industry}
              </span>
              <h3 className="mt-0.5 font-display text-base sm:text-lg font-bold leading-snug text-[#F1F0E9] group-hover:text-[#C7FF43] transition-colors truncate">
                <Link to={`/companies/${company.id}`} className="hover:underline">
                  {company.name}
                </Link>
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {company.featured && (
              <span className="inline-flex items-center gap-1 rounded-sm bg-[#C7FF43]/10 px-2 py-0.5 font-mono text-[10px] font-bold text-[#C7FF43] uppercase border border-[#C7FF43]/30">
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

        {/* Famous For / Core Specialty Banner */}
        <div className="mt-4 rounded-sm border border-[#2B2E27] bg-[#111310] p-3">
          <span className="editorial-tag text-[9px] text-[#C7FF43] block">
            FAMOUS FOR:
          </span>
          <p className="mt-1 text-xs sm:text-sm font-medium leading-relaxed text-[#F1F0E9] line-clamp-2">
            {company.famousFor || company.description}
          </p>
        </div>

        {/* Location & Work Modes */}
        <div className="mt-3.5 flex flex-wrap gap-2 text-xs font-mono">
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#2B2E27] bg-[#111310] px-2.5 py-1 text-[#B1B3A9]">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#C7FF43]" aria-hidden="true" />
            <span className="truncate max-w-[200px]">{company.locations.join(' • ')}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#2B2E27] bg-[#111310] px-2.5 py-1 text-[#85877D]">
            <Briefcase className="h-3.5 w-3.5 shrink-0 text-[#85877D]" aria-hidden="true" />
            <span>{company.workModes.join(' / ')}</span>
          </span>
        </div>

        {/* Career Categories */}
        <div className="mt-3.5 flex flex-wrap gap-1.5">
          {company.categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => onSelectCategory?.(cat)}
              className="cursor-pointer rounded-sm border border-[#2B2E27] bg-[#20231D] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#B1B3A9] transition-all hover:border-[#C7FF43] hover:text-[#F1F0E9]"
            >
              #{cat}
            </button>
          ))}
        </div>
      </div>

      {/* Footer Row */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#2B2E27] pt-4">
        <div className="flex flex-col font-mono text-[10px] text-[#85877D] min-w-0">
          <span className="flex items-center gap-1 text-[#C7FF43] font-semibold">
            <CheckCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="truncate">OFFICIAL PORTAL VERIFIED</span>
          </span>
          <span className="truncate">CHECKED: {formatDisplayDate(company.lastVerified)}</span>
        </div>

        {hasValidUrl ? (
          <a
            href={company.careersUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group/btn inline-flex items-center justify-center gap-1.5 rounded-sm bg-[#C7FF43] px-3.5 sm:px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-[#111310] transition-transform hover:scale-[1.02] active:scale-95 shrink-0"
          >
            <span>EXPLORE CAREERS</span>
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 transition-transform group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5" aria-hidden="true" />
          </a>
        ) : (
          <button
            type="button"
            disabled
            className="rounded-sm border border-[#2B2E27] bg-[#111310] px-4 py-2 font-mono text-xs font-bold text-[#85877D]"
          >
            LINK PENDING
          </button>
        )}
      </div>
    </article>
  );
}
