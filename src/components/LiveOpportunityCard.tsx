import {
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe,
  Instagram,
  Link2,
  Linkedin,
  MapPin,
  Send,
  ShieldAlert,
} from 'lucide-react';
import type {
  DiscoverySourcePlatform,
  DynamicOpportunityStatus,
  LiveOpportunity,
} from '../types/liveOpportunity';
import {
  formatCompensationDisplay,
  formatLiveDate,
  getVerificationCheckBadges,
} from '../utils/liveOpportunityEngine';
import { CompanyBadge } from './CompanyBadge';

interface LiveOpportunityCardProps {
  opportunity: LiveOpportunity;
  onSelect: (opportunity: LiveOpportunity) => void;
  isSelected?: boolean;
}

export function getStatusBadgeStyle(status: DynamicOpportunityStatus): string {
  switch (status) {
    case 'Open':
      return 'border-[#A9B99B] bg-[#EEF1DF] text-[#344B38]';
    case 'Closing Soon':
      return 'border-[#D8BE84] bg-[#FBF4E1] text-[#725210]';
    case 'Upcoming':
      return 'border-[#B5C7C4] bg-[#EDF3F2] text-[#2E5250]';
    case 'Closed':
      return 'border-[#D5D8CE] bg-[#EFEFE7] text-[#5E645A]';
    case 'Needs Review':
    default:
      return 'border-[#D6C29F] bg-[#FAF5EB] text-[#6D5526]';
  }
}

export function SourcePlatformIcon({
  platform,
  className = 'h-3.5 w-3.5',
}: {
  platform: DiscoverySourcePlatform;
  className?: string;
}) {
  switch (platform) {
    case 'Instagram':
      return <Instagram className={className} aria-hidden="true" />;
    case 'LinkedIn':
      return <Linkedin className={className} aria-hidden="true" />;
    case 'Telegram':
      return <Send className={className} aria-hidden="true" />;
    case 'Company Website':
      return <Globe className={className} aria-hidden="true" />;
    case 'Other':
    default:
      return <Link2 className={className} aria-hidden="true" />;
  }
}

export function LiveOpportunityCard({
  opportunity,
  onSelect,
  isSelected = false,
}: LiveOpportunityCardProps) {
  const compensation = formatCompensationDisplay(opportunity);
  const checkBadges = getVerificationCheckBadges(opportunity);
  const passedChecks = checkBadges.filter((c) => c.passed);

  const openDateLabel = formatLiveDate(
    opportunity.applicationStartDate,
    opportunity.deadlineTimezone,
    'Ongoing',
  );
  const closeDateLabel =
    opportunity.isDeadlineUnknown || !opportunity.applicationEndDate
      ? 'Not specified'
      : formatLiveDate(opportunity.applicationEndDate, opportunity.deadlineTimezone);

  const locationSummary =
    opportunity.workMode !== 'Not specified' &&
    !opportunity.location.toLowerCase().includes(opportunity.workMode.toLowerCase())
      ? `${opportunity.location} · ${opportunity.workMode}`
      : opportunity.location;

  const isClosed = opportunity.opportunityStatus === 'Closed';

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onSelect(opportunity)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(opportunity);
        }
      }}
      aria-label={`${opportunity.opportunityTitle} at ${opportunity.companyName} — ${opportunity.opportunityStatus}`}
      className={`group flex h-full flex-col justify-between rounded-md border bg-[#F7F7EF] p-5 text-left transition-all duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#344B38] ${
        isSelected
          ? 'border-[#344B38] shadow-sm ring-1 ring-[#344B38]'
          : 'border-[#C9D0B6] hover:-translate-y-0.5 hover:border-[#789575] hover:shadow-sm'
      } ${isClosed ? 'opacity-85' : ''}`}
    >
      <div>
        {/* A. Opportunity Identity */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <CompanyBadge company={opportunity.companyName} logoUrl={opportunity.companyLogo} size="md" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="font-mono text-xs font-bold text-[#344B38] truncate">
                  {opportunity.companyName}
                </span>
                <span aria-hidden="true" className="text-[#A9B99B]">·</span>
                <span className="font-mono text-[11px] font-medium text-[#585E53]">
                  {opportunity.opportunityType}
                </span>
              </div>
              <h3 className="mt-1 font-display text-base sm:text-[17px] font-bold leading-snug text-[#292D29] group-hover:text-[#344B38] line-clamp-2">
                {opportunity.opportunityTitle}
              </h3>
            </div>
          </div>

          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-sm border px-2 py-0.5 font-mono text-[10px] font-semibold ${getStatusBadgeStyle(
              opportunity.opportunityStatus,
            )}`}
          >
            <Clock className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
            <span>{opportunity.opportunityStatus}</span>
          </span>
        </div>

        {/* B. Essential 4-Field Grid */}
        <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-3 border-y border-[#DDE2CB] py-3.5 text-xs">
          <div className="min-w-0">
            <dt className="font-mono text-[10px] uppercase tracking-wider text-[#585E53]">
              Opens
            </dt>
            <dd className="mt-0.5 font-medium text-[#292D29] truncate">
              {openDateLabel}
            </dd>
          </div>

          <div className="min-w-0">
            <dt className="font-mono text-[10px] uppercase tracking-wider text-[#585E53]">
              Closes
            </dt>
            <dd className="mt-0.5 font-medium text-[#292D29] truncate">
              {closeDateLabel}
            </dd>
          </div>

          <div className="min-w-0">
            <dt className="font-mono text-[10px] uppercase tracking-wider text-[#585E53]">
              Location
            </dt>
            <dd className="mt-0.5 flex items-center gap-1 font-medium text-[#292D29] min-w-0">
              <MapPin className="h-3 w-3 shrink-0 text-[#567254]" aria-hidden="true" />
              <span className="truncate">{locationSummary}</span>
            </dd>
          </div>

          <div className="min-w-0">
            <dt className="font-mono text-[10px] uppercase tracking-wider text-[#585E53]">
              Approx. In-Hand
            </dt>
            <dd className="mt-0.5 min-w-0">
              <span className="block truncate font-semibold text-[#344B38]">
                {compensation.primaryText}
              </span>
              {compensation.hasDisclosedAmount && (
                <span className="block font-mono text-[10px] text-[#585E53] truncate">
                  {compensation.isConfirmed ? 'Confirmed' : 'Estimated'}
                </span>
              )}
            </dd>
          </div>
        </dl>
      </div>

      {/* C & D. Source Trail + Footer Interaction */}
      <div className="mt-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <a
            href={opportunity.originalSourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1.5 font-mono font-medium text-[#344B38] underline decoration-[#A9B99B] underline-offset-2 hover:text-[#27392A] hover:decoration-[#344B38] min-h-[28px]"
          >
            <SourcePlatformIcon platform={opportunity.originalSourcePlatform} />
            <span>{opportunity.originalSourceLabel || opportunity.originalSourcePlatform}</span>
            <ExternalLink className="h-2.5 w-2.5 shrink-0 text-[#567254]" aria-hidden="true" />
          </a>

          {passedChecks.length > 0 ? (
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-medium text-[#4B6649]">
              <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>
                {passedChecks.length === 3
                  ? 'Source & apply link checked'
                  : passedChecks[0].label}
              </span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#725210]">
              <ShieldAlert className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Pending full source check</span>
            </span>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#E6E9D7] pt-2.5 font-mono text-[11px]">
          <span className="text-[#585E53]">
            {opportunity.lastVerifiedAt
              ? `Checked ${formatLiveDate(opportunity.lastVerifiedAt, opportunity.deadlineTimezone)}`
              : 'Direct official portal'}
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-[#344B38] group-hover:translate-x-0.5 transition-transform">
            <span>Explore Details</span>
            <ArrowRight className="h-3 w-3 shrink-0" aria-hidden="true" />
          </span>
        </div>
      </div>
    </article>
  );
}
