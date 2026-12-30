import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import type { ActiveOpportunity } from '../types/activeOpportunity';
import {
  formatActiveCompensation,
  formatCalendarDate,
  isActiveOpportunityLive,
  isClosingSoonIst,
} from '../utils/activeOpportunityEngine';
import { extractPortalHostInfo } from '../utils/seoMetadata';
import { CompanyBadge } from './CompanyBadge';

interface ActiveOpportunityDetailProps {
  opportunity: ActiveOpportunity;
  headingLevel?: 'h1' | 'h2';
}

const URL_IN_TEXT_REGEX = /(https?:\/\/[^\s<>"')\]]+)/g;

function renderTextWithLinks(text: string) {
  const parts = text.split(URL_IN_TEXT_REGEX);
  return parts.map((part, idx) => {
    if (/^https?:\/\//i.test(part)) {
      return (
        <a
          key={`${idx}-${part}`}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="inline text-[#344B38] underline decoration-[#A9B99B] underline-offset-4 hover:decoration-[#344B38] [overflow-wrap:anywhere]"
        >
          {part}
        </a>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

/**
 * Full Active Opportunity detail view displaying all 12 curated metadata fields
 * and strictly separating View Original Announcement vs Apply on Official Website.
 */
export function ActiveOpportunityDetail({
  opportunity,
  headingLevel = 'h1',
}: ActiveOpportunityDetailProps) {
  const HeadingTag = headingLevel;
  const compensation = formatActiveCompensation(opportunity);
  const isLive = isActiveOpportunityLive(opportunity);
  const closingSoon = isClosingSoonIst(opportunity);

  const openDateLabel = formatCalendarDate(
    opportunity.applicationStart,
    'Not specified in announcement',
  );
  const closeDateLabel = formatCalendarDate(opportunity.applicationEnd);
  const sourceHost = extractPortalHostInfo(opportunity.sourceUrl).hostname;
  const applyHost = extractPortalHostInfo(opportunity.applicationUrl).hostname;

  return (
    <div className="space-y-6 text-[#292D29]">
      {/* 1. Primary Header Card */}
      <section className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                !isLive
                  ? 'border-[#D5D8CE] bg-[#EFEFE7] text-[#585E53]'
                  : closingSoon
                    ? 'border-[#D8BE84] bg-[#FBF4E1] text-[#725210]'
                    : 'border-[#A9B99B] bg-[#EEF1DF] text-[#344B38]'
              }`}
            >
              {!isLive ? 'Expired' : closingSoon ? 'Active · Closing Soon' : 'Active'}
            </span>
            <span className="text-xs font-medium text-[#585E53]">
              {opportunity.opportunityType}
            </span>
          </div>

          {opportunity.companySlug && (
            <Link
              to={`/companies/${opportunity.companySlug}`}
              className="text-xs font-medium text-[#344B38] underline decoration-[#A9B99B] underline-offset-4 hover:decoration-[#344B38]"
            >
              View Company Profile
            </Link>
          )}
        </div>

        <div className="mt-4 flex items-start gap-3.5">
          <CompanyBadge
            company={opportunity.companyName}
            logoUrl={opportunity.companyLogo}
            size="lg"
            priority
          />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#344B38]">
              {opportunity.companyName}
            </p>
            <HeadingTag className="mt-1 font-display text-xl sm:text-2xl lg:text-[28px] font-bold tracking-tight text-[#292D29] leading-snug break-words">
              {opportunity.title}
            </HeadingTag>
          </div>
        </div>

        {/* Key Structured Metadata */}
        <dl className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 border-t border-[#DDE2CB] pt-5 text-sm">
          <div className="min-w-0">
            <dt className="text-xs text-[#585E53]">Opportunity type</dt>
            <dd className="mt-1 font-semibold text-[#292D29]">
              {opportunity.opportunityType}
            </dd>
          </div>

          <div className="min-w-0">
            <dt className="text-xs text-[#585E53]">Location</dt>
            <dd className="mt-1 font-semibold text-[#292D29] break-words">
              {opportunity.location}
            </dd>
          </div>

          <div className="min-w-0">
            <dt className="text-xs text-[#585E53]">Compensation</dt>
            <dd className="mt-1 font-semibold text-[#344B38]">
              {compensation.disclosed ? compensation.summaryText : 'Not disclosed'}
            </dd>
            {compensation.disclosed && compensation.periodText && (
              <dd className="text-xs text-[#585E53]">
                Paid {compensation.periodText} ({opportunity.compensationCurrency})
              </dd>
            )}
          </div>

          <div className="min-w-0">
            <dt className="text-xs text-[#585E53]">Application opening date</dt>
            <dd className="mt-1 font-medium text-[#292D29]">{openDateLabel}</dd>
          </div>

          <div className="min-w-0">
            <dt className="text-xs text-[#585E53]">Application closing date</dt>
            <dd className="mt-1 font-semibold text-[#292D29]">
              {closeDateLabel}
              <span className="block text-[11px] font-normal text-[#585E53]">
                Closes at end of day (Asia/Kolkata IST)
              </span>
            </dd>
          </div>

          <div className="min-w-0">
            <dt className="text-xs text-[#585E53]">Source publisher</dt>
            <dd className="mt-1 font-medium text-[#292D29] break-words">
              {opportunity.sourceName}
            </dd>
          </div>
        </dl>

        {/* Primary & Separate Source Actions */}
        <div className="mt-6 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 border-t border-[#DDE2CB] pt-5">
          {isLive ? (
            <a
              href={opportunity.applicationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-sage-primary inline-flex min-h-[44px] items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium"
            >
              <span>Apply on Official Website</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-85" aria-hidden="true" />
            </a>
          ) : (
            <div className="rounded-md border border-[#D5D8CE] bg-[#EFEFE7] px-4 py-2.5 text-xs font-medium text-[#585E53]">
              Applications closed on {closeDateLabel}. Direct apply link archived.
            </div>
          )}

          <a
            href={opportunity.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-sage-secondary inline-flex min-h-[44px] items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium"
          >
            <span>View Original Announcement</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#567254]" aria-hidden="true" />
          </a>
        </div>

        <p className="mt-3 text-xs text-[#585E53] leading-relaxed">
          Separate links verified manually: original announcement on{' '}
          <span className="font-medium text-[#292D29]">{sourceHost || opportunity.sourceUrl}</span>{' '}
          and official application destination on{' '}
          <span className="font-medium text-[#292D29]">{applyHost || opportunity.applicationUrl}</span>.
        </p>
      </section>

      {/* 2. Description & Eligibility */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg:col-span-7 rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-6">
          <h2 className="font-display text-lg font-bold text-[#344B38]">
            Description
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#292D29] whitespace-pre-line break-words">
            {renderTextWithLinks(opportunity.description)}
          </p>
        </section>

        <section className="lg:col-span-5 rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-6">
          <h2 className="font-display text-lg font-bold text-[#344B38]">
            Eligibility
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#292D29] whitespace-pre-line break-words">
            {renderTextWithLinks(opportunity.eligibility)}
          </p>

          <div className="mt-6 border-t border-[#DDE2CB] pt-4">
            <Link
              to="/contact"
              state={{
                type: 'report',
                companyName: opportunity.companyName,
                officialUrl: opportunity.applicationUrl,
              }}
              className="text-xs font-medium text-[#585E53] underline decoration-[#C9D0B6] underline-offset-4 hover:text-[#344B38]"
            >
              Report expired window or broken link
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
