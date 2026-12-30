import { Link } from 'react-router-dom';
import {
  BriefcaseBusiness,
  Clock3,
  IndianRupee,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import type { ActiveOpportunity } from '../types/activeOpportunity';
import {
  formatActiveCompensation,
  formatEditorialDate,
  inferSourcePresentation,
  isClosingSoonIst,
} from '../utils/activeOpportunityEngine';
import { sanitizeOpportunityParagraphs } from '../utils/activeOpportunityLinks';
import { CompanyBadge } from './CompanyBadge';
import { StatusBadge } from './ui/StatusBadge';

interface ActiveOpportunityCardProps {
  opportunity: ActiveOpportunity;
}

/**
 * Editorial Active Opportunity card featuring clear organization branding,
 * structured key facts, verified source provenance, and calm hover feedback.
 */
export function ActiveOpportunityCard({ opportunity }: ActiveOpportunityCardProps) {
  const compensation = formatActiveCompensation(opportunity);
  const closingSoon = isClosingSoonIst(opportunity);
  const sourceMeta = inferSourcePresentation(
    opportunity.sourceName,
    opportunity.sourceUrl,
    opportunity.companyName,
  );
  const cleanSummary = sanitizeOpportunityParagraphs(opportunity.description).join(' ');
  const compensationLabel =
    opportunity.opportunityType === 'Internship' ? 'Stipend' : 'Compensation';
  const closingLabel = closingSoon
    ? `Closing soon · ${formatEditorialDate(opportunity.applicationEnd, 'short')}`
    : `Closes ${formatEditorialDate(opportunity.applicationEnd, 'short')}`;

  return (
    <Link
      to={`/active-opportunities/${opportunity.slug}`}
      aria-label={`${opportunity.title} at ${opportunity.companyName}`}
      className="of-card-interactive group flex h-full flex-col justify-between p-5 sm:p-6 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#354B3B]"
    >
      <div className="flex-1">
        {/* Top Row: Organization Identity & Status / Type Pills */}
        <div className="flex flex-col-reverse sm:flex-row sm:items-start justify-between gap-2.5 sm:gap-3 pb-4 border-b border-[#E4E7D4]">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <CompanyBadge
              company={opportunity.companyName}
              logoUrl={opportunity.companyLogo}
              size="md"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold leading-snug text-[#354B3B]">
                {opportunity.companyName}
              </p>
              <p className="mt-0.5 text-xs text-[#585E53]">
                {opportunity.location}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0 self-start">
            <StatusBadge
              tone={closingSoon ? 'closing_soon' : 'open'}
              icon={Clock3}
            >
              {closingSoon ? 'Closing soon' : 'Active'}
            </StatusBadge>
            <StatusBadge tone="verified" icon={BriefcaseBusiness}>
              {opportunity.opportunityType}
            </StatusBadge>
          </div>
        </div>

        {/* Title & Concise Role Summary */}
        <div className="mt-4">
          <h3 className="font-display text-[17px] sm:text-lg font-bold leading-snug tracking-tight text-[#30372F] group-hover:text-[#354B3B] transition-colors line-clamp-2">
            {opportunity.title}
          </h3>

          <p className="mt-2 text-[13.5px] leading-relaxed text-[#585E53] line-clamp-2">
            {cleanSummary}
          </p>

          {/* Compact Scannable Key Info Strip */}
          <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-lg border border-[#E2E6CF] bg-[#EEF0DF]/55 p-3 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#567254]" strokeWidth={1.8} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <dt className="sr-only">Location</dt>
                <dd className="font-medium text-[#30372F] truncate">{opportunity.location}</dd>
              </div>
            </div>

            <div className="flex items-center gap-2 min-w-0">
              <IndianRupee className="h-3.5 w-3.5 shrink-0 text-[#567254]" strokeWidth={1.8} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <dt className="sr-only">{compensationLabel}</dt>
                <dd
                  className={`truncate ${
                    compensation.disclosed
                      ? 'font-semibold text-[#354B3B]'
                      : 'font-medium text-[#585E53]'
                  }`}
                >
                  {compensationLabel}: {compensation.summaryText}
                </dd>
              </div>
            </div>
          </dl>
        </div>
      </div>

      {/* Footer: Deadline, Verified Source & Action Cue */}
      <div className="mt-5 border-t border-[#E4E7D4] pt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 min-w-0">
          <span
            className={`inline-flex items-center gap-1.5 font-medium ${
              closingSoon ? 'text-[#725210]' : 'text-[#30372F]'
            }`}
          >
            <Clock3
              className={`h-3.5 w-3.5 shrink-0 ${
                closingSoon ? 'text-[#946818]' : 'text-[#789575]'
              }`}
              strokeWidth={1.8}
              aria-hidden="true"
            />
            <span>{closingLabel}</span>
          </span>

          <span className="inline-flex items-center gap-1.5 text-[#585E53] min-w-0">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#567254]" strokeWidth={1.8} aria-hidden="true" />
            <span className="truncate">Source: {sourceMeta.compactCardLabel}</span>
          </span>
        </div>

        <span className="shrink-0 font-semibold text-[#354B3B] group-hover:underline underline-offset-4">
          View details
        </span>
      </div>
    </Link>
  );
}
