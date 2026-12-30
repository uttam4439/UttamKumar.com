import { Link } from 'react-router-dom';
import type { ActiveOpportunity } from '../types/activeOpportunity';
import {
  formatActiveCompensation,
  formatCalendarDate,
  isClosingSoonIst,
} from '../utils/activeOpportunityEngine';
import { CompanyBadge } from './CompanyBadge';

interface ActiveOpportunityCardProps {
  opportunity: ActiveOpportunity;
}

/**
 * Reusable, human-centred Active Opportunity card matching Opportunity Finder's
 * Sage & Ivory editorial aesthetic without decorative icons or clutter.
 */
export function ActiveOpportunityCard({ opportunity }: ActiveOpportunityCardProps) {
  const compensation = formatActiveCompensation(opportunity);
  const closingSoon = isClosingSoonIst(opportunity);
  const compensationLabel =
    opportunity.opportunityType === 'Internship' ? 'Stipend' : 'Compensation';

  return (
    <Link
      to={`/active-opportunities/${opportunity.slug}`}
      aria-label={`${opportunity.title} at ${opportunity.companyName}`}
      className="group flex h-full flex-col justify-between rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 text-left transition-colors hover:border-[#789575] hover:bg-[#FCFBF7] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#344B38]"
    >
      <div>
        {/* Status & Type Row */}
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
              closingSoon
                ? 'border-[#D8BE84] bg-[#FBF4E1] text-[#725210]'
                : 'border-[#A9B99B] bg-[#EEF1DF] text-[#344B38]'
            }`}
          >
            {closingSoon ? 'Closing soon' : 'Active'}
          </span>
          <span className="text-xs font-medium text-[#585E53]">
            {opportunity.opportunityType}
          </span>
        </div>

        {/* Organization & Title */}
        <div className="mt-3.5 flex items-start gap-3">
          <CompanyBadge
            company={opportunity.companyName}
            logoUrl={opportunity.companyLogo}
            size="md"
          />
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-[#344B38] truncate">
              {opportunity.companyName}
            </p>
            <p className="text-xs text-[#585E53] truncate">
              {opportunity.location}
            </p>
          </div>
        </div>

        <h3 className="mt-3 font-display text-base sm:text-[17px] font-bold leading-snug text-[#292D29] group-hover:text-[#344B38] line-clamp-2">
          {opportunity.title}
        </h3>

        {/* Clean 2x2 Essential Details Grid */}
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-y border-[#DDE2CB] py-3.5 text-xs">
          <div className="min-w-0">
            <dt className="text-[11px] text-[#585E53]">Opportunity type</dt>
            <dd className="mt-0.5 font-semibold text-[#292D29] truncate">
              {opportunity.opportunityType}
            </dd>
          </div>

          <div className="min-w-0">
            <dt className="text-[11px] text-[#585E53]">{compensationLabel}</dt>
            <dd
              className={`mt-0.5 font-semibold truncate ${
                compensation.disclosed ? 'text-[#344B38]' : 'text-[#585E53]'
              }`}
            >
              {compensation.summaryText}
            </dd>
          </div>

          <div className="min-w-0">
            <dt className="text-[11px] text-[#585E53]">Application closes</dt>
            <dd className="mt-0.5 font-semibold text-[#292D29] truncate">
              {formatCalendarDate(opportunity.applicationEnd)}
            </dd>
          </div>

          <div className="min-w-0">
            <dt className="text-[11px] text-[#585E53]">Location</dt>
            <dd className="mt-0.5 font-semibold text-[#292D29] truncate">
              {opportunity.location}
            </dd>
          </div>
        </dl>
      </div>

      {/* Source Identity & Action Affordance */}
      <div className="mt-3.5 flex items-center justify-between gap-2 text-xs">
        <span className="text-[#585E53] truncate">
          Source: <strong className="font-medium text-[#292D29]">{opportunity.sourceName}</strong>
        </span>
        <span className="shrink-0 font-medium text-[#344B38] group-hover:underline">
          View details
        </span>
      </div>
    </Link>
  );
}
