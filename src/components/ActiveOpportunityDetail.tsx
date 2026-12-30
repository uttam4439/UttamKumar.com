import { Link } from 'react-router-dom';
import {
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileText,
  GraduationCap,
  IndianRupee,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import type { ActiveOpportunity } from '../types/activeOpportunity';
import {
  formatActiveCompensation,
  formatEditorialDate,
  inferSourcePresentation,
  isActiveOpportunityLive,
  isClosingSoonIst,
} from '../utils/activeOpportunityEngine';
import { buildContextualOpportunityLinks } from '../utils/activeOpportunityLinks';
import {
  OfficialSourceAction,
  PrimaryApplyButton,
  SupportingLinkList,
} from './ActiveOpportunityLinkActions';
import { CompanyBadge } from './CompanyBadge';
import { StatusBadge } from './ui/StatusBadge';

interface ActiveOpportunityDetailProps {
  opportunity: ActiveOpportunity;
  headingLevel?: 'h1' | 'h2';
}

/**
 * Editorial Active Opportunity detail layout combining a strong identity header,
 * scannable key-fact grid, clean prose sections without inline URL clutter,
 * and a deduplicated contextual link rail on desktop (stacking cleanly on mobile).
 */
export function ActiveOpportunityDetail({
  opportunity,
  headingLevel = 'h1',
}: ActiveOpportunityDetailProps) {
  const HeadingTag = headingLevel;
  const compensation = formatActiveCompensation(opportunity);
  const isLive = isActiveOpportunityLive(opportunity);
  const closingSoon = isClosingSoonIst(opportunity);
  const sourceMeta = inferSourcePresentation(
    opportunity.sourceName,
    opportunity.sourceUrl,
    opportunity.companyName,
  );
  const links = buildContextualOpportunityLinks(opportunity);

  const startDateLabel = formatEditorialDate(
    opportunity.applicationStart,
    'long',
    'Not specified in announcement',
  );
  const deadlineLabel = !isLive
    ? `Applications closed · ${formatEditorialDate(opportunity.applicationEnd, 'short')}`
    : closingSoon
      ? `Closing soon · ${formatEditorialDate(opportunity.applicationEnd, 'short')}`
      : `Closes ${formatEditorialDate(opportunity.applicationEnd, 'short')}`;

  const statusTone = !isLive ? 'closed' : closingSoon ? 'closing_soon' : 'open';
  const statusPillLabel = !isLive
    ? 'Applications closed'
    : closingSoon
      ? 'Closing soon'
      : 'Active';

  const keyFacts = [
    {
      label: opportunity.opportunityType === 'Internship' ? 'Stipend' : 'Compensation',
      value: compensation.disclosed ? compensation.summaryText : 'Not disclosed',
      subtext:
        compensation.disclosed && compensation.periodText
          ? `Paid ${compensation.periodText} (${opportunity.compensationCurrency})`
          : undefined,
      icon: IndianRupee,
      valueClassName: compensation.disclosed
        ? 'text-[#354B3B] font-semibold'
        : 'text-[#30372F] font-medium',
      iconColor: 'text-[#567254]',
    },
    {
      label: 'Application deadline',
      value: deadlineLabel,
      subtext: `${formatEditorialDate(opportunity.applicationEnd, 'long')} · IST`,
      icon: Clock3,
      valueClassName: !isLive
        ? 'text-[#585E53] font-medium'
        : closingSoon
          ? 'text-[#725210] font-semibold'
          : 'text-[#30372F] font-semibold',
      iconColor: closingSoon ? 'text-[#946818]' : 'text-[#789575]',
    },
    {
      label: 'Location',
      value: opportunity.location,
      icon: MapPin,
      valueClassName: 'text-[#30372F] font-medium',
      iconColor: 'text-[#567254]',
    },
    {
      label: 'Employment type',
      value: opportunity.opportunityType,
      icon: BriefcaseBusiness,
      valueClassName: 'text-[#30372F] font-medium',
      iconColor: 'text-[#567254]',
    },
    {
      label: 'Application start date',
      value: startDateLabel,
      icon: CalendarDays,
      valueClassName: 'text-[#30372F] font-medium',
      iconColor: 'text-[#789575]',
    },
  ];

  return (
    <div className="space-y-6 text-[#30372F]">
      {/* A. HERO IDENTITY HEADER & PRIMARY APPLY CTA */}
      <header className="of-surface p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="flex items-start gap-4 min-w-0 flex-1">
            <CompanyBadge
              company={opportunity.companyName}
              logoUrl={opportunity.companyLogo}
              size="lg"
              priority
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge tone={statusTone} icon={Clock3}>
                  {statusPillLabel}
                </StatusBadge>
                <StatusBadge tone="verified" icon={ShieldCheck}>
                  Manually verified source
                </StatusBadge>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm font-semibold text-[#354B3B]">
                <Building2 className="h-4 w-4 shrink-0 text-[#567254]" strokeWidth={1.8} aria-hidden="true" />
                <span>{opportunity.companyName}</span>
                {opportunity.companySlug && (
                  <Link
                    to={`/companies/${opportunity.companySlug}`}
                    className="text-xs font-medium text-[#585E53] underline decoration-[#D4D9C4] underline-offset-4 hover:text-[#354B3B]"
                  >
                    Company profile
                  </Link>
                )}
              </div>

              <HeadingTag className="mt-2 font-display text-2xl sm:text-[32px] font-bold tracking-tight text-[#354B3B] leading-[1.18] break-words">
                {opportunity.title}
              </HeadingTag>

              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs sm:text-[13px] text-[#585E53]">
                <span className="inline-flex items-center gap-1.5">
                  <BriefcaseBusiness className="h-3.5 w-3.5 text-[#789575]" strokeWidth={1.8} aria-hidden="true" />
                  <span>{opportunity.opportunityType}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[#789575]" strokeWidth={1.8} aria-hidden="true" />
                  <span>{opportunity.location}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2 shrink-0">
            {isLive && links.applyLink ? (
              <PrimaryApplyButton link={links.applyLink} />
            ) : (
              <div className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#D4D9C4] bg-[#EFEFE7] px-4 py-2 text-sm font-medium text-[#585E53]">
                Applications closed on {formatEditorialDate(opportunity.applicationEnd, 'long')}
              </div>
            )}
            <p className="text-[11.5px] text-[#585E53] lg:text-right">
              Direct employer portal · Zero fees
            </p>
          </div>
        </div>
      </header>

      {/* B. TWO-COLUMN EDITORIAL CONTENT & CONTEXTUAL VERIFICATION RAIL */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (8 Cols): Structured Facts, Clean Overview, Clean Eligibility */}
        <div className="lg:col-span-8 space-y-6 min-w-0">
          {/* Structured Key Facts Panel */}
          <section aria-label="Key opportunity information" className="of-surface p-5 sm:p-6">
            <h2 className="font-display text-base font-bold text-[#354B3B] mb-4">
              Key Opportunity Details
            </h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {keyFacts.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className="rounded-lg border border-[#E2E6CF] bg-[#EEF0DF]/55 p-3.5 min-w-0"
                  >
                    <dt className="flex items-center gap-1.5 text-xs font-medium text-[#585E53]">
                      <Icon className={`h-3.5 w-3.5 shrink-0 ${item.iconColor}`} strokeWidth={1.8} aria-hidden="true" />
                      <span>{item.label}</span>
                    </dt>
                    <dd className={`mt-1.5 text-sm leading-snug break-words ${item.valueClassName}`}>
                      {item.value}
                    </dd>
                    {item.subtext && (
                      <dd className="mt-1 text-[11.5px] text-[#585E53]">
                        {item.subtext}
                      </dd>
                    )}
                  </div>
                );
              })}
            </dl>
          </section>

          {/* Role Overview / Description + Programme Details Action (strictly deduplicated) */}
          <section
            aria-labelledby="active-opp-description-heading"
            className="of-surface p-6 sm:p-7"
          >
            <div className="flex items-center gap-2 border-b border-[#E4E7D4] pb-3.5">
              <FileText className="h-4 w-4 shrink-0 text-[#567254]" strokeWidth={1.8} aria-hidden="true" />
              <h2
                id="active-opp-description-heading"
                className="font-display text-lg font-bold text-[#354B3B]"
              >
                Role &amp; Programme Overview
              </h2>
            </div>

            <div className="mt-4 space-y-3.5 text-[15px] leading-[1.7] text-[#30372F] max-w-[65ch]">
              {links.cleanedDescriptionParagraphs.map((paragraph, index) => (
                <p key={index} className="whitespace-pre-line">
                  {paragraph}
                </p>
              ))}
            </div>

            {links.programmeDetailsLinks.length > 0 && (
              <div className="mt-5 border-t border-[#E4E7D4] pt-4">
                <SupportingLinkList
                  links={links.programmeDetailsLinks}
                  variant="pill"
                  ariaLabel="Programme details resources"
                />
              </div>
            )}
          </section>

          {/* Eligibility Criteria + Eligibility Link (omitted if redundant/unavailable) */}
          <section
            aria-labelledby="active-opp-eligibility-heading"
            className="of-surface p-6 sm:p-7"
          >
            <div className="flex items-center gap-2 border-b border-[#E4E7D4] pb-3.5">
              <GraduationCap className="h-4 w-4 shrink-0 text-[#567254]" strokeWidth={1.8} aria-hidden="true" />
              <h2
                id="active-opp-eligibility-heading"
                className="font-display text-lg font-bold text-[#354B3B]"
              >
                Eligibility &amp; Requirements
              </h2>
            </div>

            <ul className="mt-4 space-y-3 max-w-[65ch] text-[15px] leading-[1.65] text-[#30372F]">
              {links.cleanedEligibilityItems.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="mt-1 h-4 w-4 shrink-0 text-[#567254]"
                    strokeWidth={1.85}
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            {links.eligibilityLinks.length > 0 && (
              <div className="mt-5 border-t border-[#E4E7D4] pt-4">
                <SupportingLinkList
                  links={links.eligibilityLinks}
                  variant="pill"
                  ariaLabel="Eligibility criteria resources"
                />
              </div>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN (4 Cols): Sticky Source Provenance, Supporting Docs & Safety Rail */}
        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-20 min-w-0">
          {/* Verified Official Source Card */}
          <section
            aria-labelledby="active-opp-source-heading"
            className="of-surface border-[#A9B99B] p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7D4] pb-3">
              <h2
                id="active-opp-source-heading"
                className="font-display text-base font-bold text-[#354B3B]"
              >
                Official Source
              </h2>
              <StatusBadge tone="verified" icon={ShieldCheck}>
                Verified
              </StatusBadge>
            </div>

            <dl className="space-y-3 text-sm">
              <div className="min-w-0">
                <dt className="text-xs text-[#585E53]">Publisher</dt>
                <dd className="mt-0.5 font-semibold text-[#30372F] break-words">
                  {opportunity.sourceName}
                </dd>
              </div>

              <div className="min-w-0">
                <dt className="text-xs text-[#585E53]">Source platform</dt>
                <dd className="mt-0.5 font-medium text-[#30372F]">
                  {sourceMeta.platform}
                </dd>
              </div>
            </dl>

            {links.sourceLink ? (
              <div className="pt-1">
                <OfficialSourceAction link={links.sourceLink} fullWidth />
              </div>
            ) : (
              <p className="text-xs text-[#585E53] leading-relaxed">
                Announcement and application share the same verified official URL above.
              </p>
            )}

            {(links.documentLinks.length > 0 || links.organizationLink) && (
              <div className="border-t border-[#E4E7D4] pt-3.5 space-y-3">
                {links.documentLinks.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-[#585E53]">
                      Documents &amp; Notifications
                    </p>
                    <SupportingLinkList
                      links={links.documentLinks}
                      variant="subtle"
                      ariaLabel="Supporting documents"
                    />
                  </div>
                )}

                {links.organizationLink && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-[#585E53]">
                      Organization Portal
                    </p>
                    <SupportingLinkList
                      links={[links.organizationLink]}
                      variant="subtle"
                      ariaLabel="Official organization website"
                    />
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Application Deadlines & Link Safety Card */}
          <section
            aria-label="Application safety and verification"
            className="of-surface-soft p-5 sm:p-6 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#D4D9C4] pb-3">
              <span className="text-xs font-semibold text-[#567254]">Deadline &amp; Safety</span>
              <StatusBadge tone={statusTone}>{statusPillLabel}</StatusBadge>
            </div>

            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#30372F]">
                {isLive
                  ? `Closes ${formatEditorialDate(opportunity.applicationEnd, 'long')}`
                  : `Closed on ${formatEditorialDate(opportunity.applicationEnd, 'long')}`}
              </p>
              <p className="text-xs text-[#585E53]">
                Deadline timezone: Asia/Kolkata (IST)
              </p>
            </div>

            {isLive && (
              <Link
                to={`/career-guard?url=${encodeURIComponent(opportunity.applicationUrl)}`}
                className="btn-sage-secondary flex min-h-[40px] w-full items-center justify-center gap-1.5 px-3.5 py-2 text-xs"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[#567254]" aria-hidden="true" />
                <span>Inspect Link in CareerGuard (Beta)</span>
              </Link>
            )}

            <div className="border-t border-[#D4D9C4] pt-3 flex flex-col gap-2 text-xs text-[#585E53]">
              <p>Always review requirements via official channels. Zero application fees.</p>
              <Link
                to="/contact"
                state={{
                  type: 'report',
                  companyName: opportunity.companyName,
                  officialUrl: opportunity.applicationUrl,
                }}
                className="font-medium text-[#354B3B] underline decoration-[#A9B99B] underline-offset-4 hover:decoration-[#354B3B] w-fit"
              >
                Report expired or incorrect details
              </Link>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
