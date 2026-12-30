import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { CompanyBadge } from './CompanyBadge';
import { StatusBadge } from './ui/StatusBadge';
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
      className="of-card-interactive flex min-w-0 flex-col p-4 sm:p-5"
      data-company-id={company.id}
    >
      {/* Company Header */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex min-w-0 items-start gap-3">
          <Link
            to={companyProfileUrl}
            aria-label={`View ${company.name} profile`}
            className="shrink-0"
          >
            <CompanyBadge company={company.name} logoUrl={company.logoUrl} size="sm" />
          </Link>
          <div className="min-w-0">
            <h3 className="font-display text-[15px] font-bold leading-snug text-[#354B3B]">
              <Link
                to={companyProfileUrl}
                className="break-words hover:underline underline-offset-4 focus-visible:underline"
              >
                {company.name}
              </Link>
            </h3>
            <p className="truncate text-xs font-medium text-[#567254]">
              {company.industry}
            </p>
          </div>
        </div>

        <StatusBadge
          tone="verified"
          className="text-[11px]"
        >
          {companyRelevanceScore}% match
        </StatusBadge>
      </div>

      {/* Company Specialty & Match Note */}
      <p className="mt-2.5 line-clamp-2 text-[13px] leading-relaxed text-[#30372F]">
        {company.famousFor || company.description}
      </p>
      {companyMatchReason && !companyMatchReason.endsWith('official career portal') && (
        <p className="mt-1 truncate text-[11px] font-semibold text-[#567254]">
          {companyMatchReason}
        </p>
      )}

      {/* Location & Work Mode Metadata */}
      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[#585E53]">
        <span className="inline-flex min-w-0 items-center gap-1">
          <MapPin className="h-3 w-3 shrink-0 text-[#789575]" aria-hidden="true" />
          <span className="truncate">{primaryLocations}</span>
        </span>
        {workModesSummary && (
          <span className="text-[11px] text-[#585E53]">
            {workModesSummary}
          </span>
        )}
      </div>

      {/* Verified Matching Opportunities OR Honest Career Page Status */}
      {hasMatchingOpportunities ? (
        <div className="mt-3.5 rounded-lg border border-[#D4D9C4] bg-[#EEF0DF]/70 p-3">
          <div className="flex items-center justify-between gap-2 pb-2">
            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#354B3B]">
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
                  className="rounded-lg border border-[#DDE2CB] bg-[#F8F8F0] p-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h4 className="break-words text-[12.5px] font-semibold leading-snug text-[#30372F]">
                        {opp.title}
                      </h4>
                      <p className="mt-0.5 text-[11px] text-[#585E53]">
                        {[
                          locText,
                          opp.workMode,
                          opp.opportunityType || opp.experienceLevel,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                      {opp.compensationRaw && (
                        <p className="mt-0.5 text-[11px] font-semibold text-[#354B3B]">
                          {opp.compensationRaw}
                        </p>
                      )}
                    </div>

                    <span className="shrink-0 rounded-full bg-[#E5E8CE] px-2 py-0.5 text-[10.5px] font-semibold text-[#354B3B]">
                      {scored.relevanceScore}% match
                    </span>
                  </div>

                  <p className="mt-1.5 text-[11px] leading-snug text-[#585E53]">
                    {scored.whyMatches}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E7D4] pt-2">
                    <span className="text-[11px] text-[#585E53]">
                      {scored.verificationNotice}
                    </span>

                    {applyHref && (
                      <a
                        href={applyHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-sage-primary inline-flex min-h-[30px] items-center gap-1.5 px-2.5 py-1 text-[11.5px]"
                      >
                        <span>Apply</span>
                        <ExternalLink className="h-3 w-3 shrink-0 opacity-85" aria-hidden="true" />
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
              className="btn-sage-secondary mt-2 flex w-full items-center justify-center gap-1 px-2.5 py-1.5 text-xs"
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
        <div className="mt-3.5 rounded-lg border border-[#E2E6CF] bg-[#EEF0DF]/60 px-3 py-2">
          <p className="text-[11.5px] leading-snug text-[#585E53]">
            {vacancyStatusLabel}
          </p>
        </div>
      )}

      {/* Card Footer Actions */}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3.5 border-t border-[#E4E7D4]">
        <Link
          to={companyProfileUrl}
          className="text-xs font-medium text-[#585E53] underline-offset-4 transition-colors hover:text-[#354B3B] hover:underline"
        >
          Company profile
        </Link>

        {hasValidCareersUrl && (
          <a
            href={company.careersUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${company.name} official career page (opens in new tab)`}
            className="btn-tertiary inline-flex min-h-[32px] items-center gap-1.5 text-xs"
          >
            <span>Careers</span>
            <ExternalLink className="h-3 w-3 shrink-0 opacity-80" aria-hidden="true" />
          </a>
        )}
      </div>
    </article>
  );
}
