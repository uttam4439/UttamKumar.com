import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { CompanyBadge } from './CompanyBadge';
import { getCompanyPath } from '../utils/companySlug';
import { isValidHttpUrl } from '../utils/jobValidation';
import type { UnifiedCompanyDiscoveryItem } from '../utils/jobMatchingEngine';

export interface UnifiedCompanyResultCardProps {
  item: UnifiedCompanyDiscoveryItem;
}

const COLLAPSED_OPENING_LIMIT = 2;

export function UnifiedCompanyResultCard({ item }: UnifiedCompanyResultCardProps) {
  const [expanded, setExpanded] = useState(false);
  const {
    company,
    companyRelevanceScore,
    companyMatchReason,
    matchingOpportunities,
    hasMatchingOpportunities,
    vacancyStatusLabel,
  } = item;

  const hasValidCareersUrl = isValidHttpUrl(company.careersUrl);
  const companyProfileUrl = getCompanyPath(company);
  const primaryLocations = company.locations.slice(0, 2).join(' · ') || 'Global';
  const workModesSummary =
    company.workModes && company.workModes.length > 0 ? company.workModes.join(' / ') : '';

  const visibleOpportunities = expanded
    ? matchingOpportunities
    : matchingOpportunities.slice(0, COLLAPSED_OPENING_LIMIT);
  const hiddenCount = Math.max(0, matchingOpportunities.length - COLLAPSED_OPENING_LIMIT);

  return (
    <article
      className="flex min-w-0 flex-col rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-3.5 transition-all hover:border-[#789575] hover:shadow-[0_2px_10px_rgba(52,75,56,0.06)] sm:p-4"
      data-company-id={company.id}
    >
      {/* Company Header */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex min-w-0 items-start gap-2.5">
          <Link
            to={companyProfileUrl}
            aria-label={`View ${company.name} profile`}
            className="shrink-0"
          >
            <CompanyBadge company={company.name} logoUrl={company.logoUrl} size="sm" />
          </Link>
          <div className="min-w-0">
            <h3 className="font-display text-[15px] font-semibold leading-snug text-[#344B38]">
              <Link
                to={companyProfileUrl}
                className="break-words hover:underline focus-visible:underline"
              >
                {company.name}
              </Link>
            </h3>
            <p className="truncate font-mono text-[11px] text-[#585E53]">
              {company.industry}
            </p>
          </div>
        </div>

        <span
          className="shrink-0 rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-2 py-0.5 font-mono text-[10.5px] font-medium text-[#344B38]"
          title="Relevance score based on company domain, skills, and location attributes"
        >
          {companyRelevanceScore}% fit
        </span>
      </div>

      {/* Company Specialty & Match Note */}
      <p className="mt-2 line-clamp-2 text-[12.5px] leading-relaxed text-[#292D29]">
        {company.famousFor || company.description}
      </p>
      {companyMatchReason && !companyMatchReason.endsWith('official career portal') && (
        <p className="mt-1 truncate font-mono text-[10.5px] text-[#567254]">
          {companyMatchReason}
        </p>
      )}

      {/* Location & Work Mode Metadata */}
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#585E53]">
        <span className="inline-flex min-w-0 items-center gap-1">
          <MapPin className="h-3 w-3 shrink-0 text-[#567254]" aria-hidden="true" />
          <span className="truncate">{primaryLocations}</span>
        </span>
        {workModesSummary && (
          <span className="font-mono text-[10.5px] text-[#585E53]">
            {workModesSummary}
          </span>
        )}
      </div>

      {/* Verified Matching Opportunities OR Honest Career Page Status */}
      {hasMatchingOpportunities ? (
        <div className="mt-3 rounded-sm border border-[#C9D0B6] bg-[#EEF1DF]/70 p-2.5">
          <div className="flex items-center justify-between gap-2 pb-2">
            <span className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[#344B38]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#567254]" aria-hidden="true" />
              <span>{vacancyStatusLabel}</span>
            </span>
          </div>

          <ul className="space-y-2">
            {visibleOpportunities.map((scored) => {
              const opp = scored.opportunity;
              const applyHref = isValidHttpUrl(opp.officialApplicationUrl)
                ? opp.officialApplicationUrl
                : hasValidCareersUrl
                  ? company.careersUrl
                  : '';
              const locText =
                opp.locationRaw ||
                [opp.city, opp.country].filter(Boolean).join(', ') ||
                'Location listed on portal';

              return (
                <li
                  key={opp.id}
                  className="rounded-sm border border-[#DCE1C4] bg-[#F7F7EF] p-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h4 className="break-words text-[12.5px] font-semibold leading-snug text-[#292D29]">
                        {opp.title}
                      </h4>
                      <p className="mt-0.5 font-mono text-[10.5px] text-[#585E53]">
                        {[
                          locText,
                          opp.workMode,
                          opp.opportunityType || opp.experienceLevel,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                      {opp.compensationRaw && (
                        <p className="mt-0.5 font-mono text-[10.5px] font-medium text-[#344B38]">
                          {opp.compensationRaw}
                        </p>
                      )}
                    </div>

                    <span className="shrink-0 rounded-sm bg-[#E5E8CE] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#344B38]">
                      {scored.relevanceScore}% match
                    </span>
                  </div>

                  <p className="mt-1.5 text-[11px] leading-snug text-[#585E53]">
                    {scored.whyMatches}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#ECEFD9] pt-2">
                    <span className="font-mono text-[10px] text-[#585E53]">
                      {scored.verificationNotice}
                    </span>

                    {applyHref && (
                      <a
                        href={applyHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[28px] items-center gap-1 rounded-sm bg-[#567254] px-2.5 py-1 font-mono text-[11px] font-medium text-[#F7F7EF] transition-colors hover:bg-[#344B38]"
                      >
                        <span>Apply</span>
                        <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          {hiddenCount > 0 && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="mt-2 flex w-full items-center justify-center gap-1 rounded-sm border border-[#C9D0B6] bg-[#F7F7EF] px-2.5 py-1.5 font-mono text-[11px] font-medium text-[#344B38] transition-colors hover:bg-[#E5E8CE]"
            >
              {expanded ? (
                <>
                  <span>Show fewer openings</span>
                  <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </>
              ) : (
                <>
                  <span>Show all {matchingOpportunities.length} matching openings</span>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </>
              )}
            </button>
          )}
        </div>
      ) : (
        <div className="mt-3 rounded-sm border border-dashed border-[#C9D0B6] bg-[#EEF1DF]/55 px-2.5 py-2">
          <p className="text-[11.5px] leading-snug text-[#585E53]">
            {vacancyStatusLabel}
          </p>
        </div>
      )}

      {/* Card Footer Actions */}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
        <Link
          to={companyProfileUrl}
          className="font-mono text-[11px] font-medium text-[#585E53] underline-offset-2 transition-colors hover:text-[#344B38] hover:underline"
        >
          Company profile
        </Link>

        {hasValidCareersUrl && (
          <a
            href={company.careersUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex min-h-[34px] items-center gap-1 rounded-sm px-2.5 py-1.5 font-mono text-[11.5px] font-medium transition-colors ${
              hasMatchingOpportunities
                ? 'border border-[#A9B99B] bg-[#EEF1DF] text-[#344B38] hover:border-[#344B38] hover:bg-[#E5E8CE]'
                : 'bg-[#567254] text-[#F7F7EF] hover:bg-[#344B38]'
            }`}
          >
            <span>Explore Official Careers</span>
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </a>
        )}
      </div>
    </article>
  );
}
