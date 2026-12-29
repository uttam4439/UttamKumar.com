import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flag,
  MapPin,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import type { CheckStageStatus, LiveOpportunity } from '../types/liveOpportunity';
import {
  formatCompensationDisplay,
  formatLiveDate,
  getDeadlineCountdownNote,
  isApplicationAllowed,
} from '../utils/liveOpportunityEngine';
import { extractPortalHostInfo } from '../utils/seoMetadata';
import { CompanyBadge } from './CompanyBadge';
import { SourcePlatformIcon, getStatusBadgeStyle } from './LiveOpportunityCard';

interface LiveOpportunityDetailProps {
  opportunity: LiveOpportunity;
  headingLevel?: 'h1' | 'h2';
}

function VerificationStageLabel(status: CheckStageStatus): {
  text: string;
  passed: boolean;
  toneClass: string;
} {
  if (status === 'verified') {
    return { text: 'Checked & Verified', passed: true, toneClass: 'text-[#344B38] bg-[#EEF1DF] border-[#A9B99B]' };
  }
  if (status === 'checked') {
    return { text: 'Checked', passed: true, toneClass: 'text-[#344B38] bg-[#EEF1DF] border-[#C9D0B6]' };
  }
  if (status === 'flagged') {
    return { text: 'Flagged for Review', passed: false, toneClass: 'text-[#725210] bg-[#FBF4E1] border-[#D8BE84]' };
  }
  return { text: 'Pending Check', passed: false, toneClass: 'text-[#585E53] bg-[#F7F7EF] border-[#D5D8CE]' };
}

export function LiveOpportunityDetail({
  opportunity,
  headingLevel = 'h2',
}: LiveOpportunityDetailProps) {
  const HeadingTag = headingLevel;
  const compensation = formatCompensationDisplay(opportunity);
  const canApply = isApplicationAllowed(opportunity.opportunityStatus);
  const countdownNote = getDeadlineCountdownNote(opportunity);

  const openDate = formatLiveDate(
    opportunity.applicationStartDate,
    opportunity.deadlineTimezone,
    'Ongoing / Immediate',
  );
  const closeDate =
    opportunity.isDeadlineUnknown || !opportunity.applicationEndDate
      ? 'Not specified by employer'
      : formatLiveDate(opportunity.applicationEndDate, opportunity.deadlineTimezone);

  const sourceStage = VerificationStageLabel(opportunity.sourceVerificationStatus);
  const companyStage = VerificationStageLabel(opportunity.companyVerificationStatus);
  const destStage = VerificationStageLabel(opportunity.destinationVerificationStatus);

  const sourceHost = extractPortalHostInfo(opportunity.originalSourceUrl).hostname;
  const destHost = extractPortalHostInfo(opportunity.applicationUrl).hostname;
  const companyHost = opportunity.officialCompanyUrl
    ? extractPortalHostInfo(opportunity.officialCompanyUrl).hostname
    : '';

  const hasTimelineVenue = Boolean(
    opportunity.interviewDate || opportunity.reportingTime || opportunity.walkInVenue,
  );

  const eligibilityFields = [
    opportunity.eligibleDegrees.length > 0
      ? { label: 'Eligible Degrees', value: opportunity.eligibleDegrees.join(', ') }
      : null,
    opportunity.graduationBatches.length > 0
      ? { label: 'Graduation Batches', value: opportunity.graduationBatches.join(', ') }
      : null,
    opportunity.experienceRequirements
      ? { label: 'Experience', value: opportunity.experienceRequirements }
      : null,
    opportunity.internshipDuration
      ? { label: 'Duration', value: opportunity.internshipDuration }
      : null,
    opportunity.ageRequirements
      ? { label: 'Age Requirement', value: opportunity.ageRequirements }
      : null,
    opportunity.requiredDocuments.length > 0
      ? { label: 'Required Documents', value: opportunity.requiredDocuments.join(', ') }
      : null,
  ].filter(Boolean) as Array<{ label: string; value: string }>;

  const isSocialSource =
    opportunity.originalSourcePlatform === 'Instagram' ||
    opportunity.originalSourcePlatform === 'LinkedIn' ||
    opportunity.originalSourcePlatform === 'Telegram';

  return (
    <div className="space-y-6 text-[#292D29]">
      {/* Section A: Opportunity Overview */}
      <section aria-labelledby="section-overview" className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3.5 min-w-0">
            <CompanyBadge company={opportunity.companyName} logoUrl={opportunity.companyLogo} size="lg" priority />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs">
                {opportunity.companySlug ? (
                  <Link
                    to={`/companies/${opportunity.companySlug}`}
                    className="font-bold text-[#344B38] hover:underline"
                  >
                    {opportunity.companyName}
                  </Link>
                ) : (
                  <span className="font-bold text-[#344B38]">{opportunity.companyName}</span>
                )}
                <span aria-hidden="true" className="text-[#A9B99B]">·</span>
                <span className="font-medium text-[#567254]">{opportunity.opportunityType}</span>
              </div>

              <HeadingTag
                id="section-overview"
                className="mt-1 font-display text-xl sm:text-2xl font-bold tracking-tight text-[#292D29] leading-snug break-words"
              >
                {opportunity.opportunityTitle}
              </HeadingTag>
            </div>
          </div>

          <span
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-sm border px-2.5 py-1 font-mono text-xs font-semibold ${getStatusBadgeStyle(
              opportunity.opportunityStatus,
            )}`}
          >
            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{opportunity.opportunityStatus}</span>
          </span>
        </div>

        <dl className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-[#DDE2CB] pt-4 text-xs">
          <div className="min-w-0">
            <dt className="font-mono text-[10px] uppercase tracking-wider text-[#585E53]">
              Location
            </dt>
            <dd className="mt-0.5 flex items-center gap-1.5 font-medium text-[#292D29]">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#567254]" aria-hidden="true" />
              <span className="break-words">{opportunity.location}</span>
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="font-mono text-[10px] uppercase tracking-wider text-[#585E53]">
              Work Mode
            </dt>
            <dd className="mt-0.5 font-medium text-[#292D29]">
              {opportunity.workMode}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="font-mono text-[10px] uppercase tracking-wider text-[#585E53]">
              Experience Level
            </dt>
            <dd className="mt-0.5 font-medium text-[#292D29]">
              {opportunity.experienceRequirements || 'See role description'}
            </dd>
          </div>
        </dl>
      </section>

      {/* Section B: Visual Application Timeline */}
      <section aria-labelledby="section-timeline" className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 id="section-timeline" className="flex items-center gap-2 font-display text-base font-bold text-[#344B38]">
            <Calendar className="h-4 w-4 text-[#567254]" aria-hidden="true" />
            <span>Application Timeline</span>
          </h3>
          <span className="font-mono text-xs font-semibold text-[#567254]">
            {countdownNote}
          </span>
        </div>

        {/* Visual 3-Node Track */}
        <div className="relative grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-sm border border-[#DDE2CB] bg-[#FAFBF5] p-3.5">
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-[#585E53]">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  opportunity.opportunityStatus === 'Upcoming' ? 'bg-[#A9B99B]' : 'bg-[#344B38]'
                }`}
                aria-hidden="true"
              />
              <span>1. Application Opens</span>
            </div>
            <p className="mt-1.5 font-display text-sm font-bold text-[#292D29]">{openDate}</p>
          </div>

          <div
            className={`rounded-sm border p-3.5 ${
              opportunity.opportunityStatus === 'Closed'
                ? 'border-[#D5D8CE] bg-[#EFEFE7]'
                : opportunity.opportunityStatus === 'Closing Soon'
                  ? 'border-[#D8BE84] bg-[#FBF4E1]'
                  : 'border-[#A9B99B] bg-[#EEF1DF]'
            }`}
          >
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-[#585E53]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#344B38]" aria-hidden="true" />
              <span>2. Current Status</span>
            </div>
            <p className="mt-1.5 font-display text-sm font-bold text-[#344B38]">
              {opportunity.opportunityStatus}
            </p>
            <p className="mt-0.5 font-mono text-[10px] text-[#585E53]">
              TZ: {opportunity.deadlineTimezone}
            </p>
          </div>

          <div className="rounded-sm border border-[#DDE2CB] bg-[#FAFBF5] p-3.5">
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-[#585E53]">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  opportunity.opportunityStatus === 'Closed' ? 'bg-[#777D72]' : 'bg-[#789575]'
                }`}
                aria-hidden="true"
              />
              <span>3. Application Closes</span>
            </div>
            <p className="mt-1.5 font-display text-sm font-bold text-[#292D29]">{closeDate}</p>
          </div>
        </div>

        {hasTimelineVenue && (
          <dl className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-sm border border-[#DDE2CB] bg-[#EEF1DF]/60 p-3.5 text-xs">
            {opportunity.interviewDate && (
              <div>
                <dt className="font-mono text-[10px] uppercase text-[#585E53]">Drive / Interview Date</dt>
                <dd className="mt-0.5 font-semibold text-[#344B38]">
                  {formatLiveDate(opportunity.interviewDate, opportunity.deadlineTimezone)}
                </dd>
              </div>
            )}
            {opportunity.reportingTime && (
              <div>
                <dt className="font-mono text-[10px] uppercase text-[#585E53]">Reporting Time</dt>
                <dd className="mt-0.5 font-semibold text-[#292D29]">{opportunity.reportingTime}</dd>
              </div>
            )}
            {opportunity.walkInVenue && (
              <div>
                <dt className="font-mono text-[10px] uppercase text-[#585E53]">Venue</dt>
                <dd className="mt-0.5 font-medium text-[#292D29] break-words">{opportunity.walkInVenue}</dd>
              </div>
            )}
          </dl>
        )}
      </section>

      {/* Section C: Compensation */}
      <section aria-labelledby="section-comp" className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="section-comp" className="flex items-center gap-2 font-display text-base font-bold text-[#344B38]">
            <Wallet className="h-4 w-4 text-[#567254]" aria-hidden="true" />
            <span>Compensation &amp; In-Hand Estimate</span>
          </h3>
          <span className="rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#344B38]">
            {compensation.qualifierText}
          </span>
        </div>

        <p className="mt-3 font-display text-lg sm:text-xl font-bold text-[#292D29]">
          {compensation.primaryText}
        </p>

        {compensation.hasDisclosedAmount && (
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 font-mono text-xs text-[#585E53]">
            {opportunity.compensationCurrency && (
              <span>Currency: <strong className="text-[#292D29]">{opportunity.compensationCurrency}</strong></span>
            )}
            {opportunity.compensationPeriod && opportunity.compensationPeriod !== 'unknown' && (
              <span>Period: <strong className="text-[#292D29] capitalize">{opportunity.compensationPeriod.replace('_', ' ')}</strong></span>
            )}
          </div>
        )}

        <p className="mt-2.5 text-xs leading-relaxed text-[#585E53]">
          Opportunity Finder separates confirmed in-hand compensation from estimates and never derives in-hand salary from headline CTC without supporting employer details.
        </p>
      </section>

      {/* Section D: Eligibility & Requirements (omits missing fields cleanly) */}
      {(eligibilityFields.length > 0 || opportunity.requiredSkills.length > 0) && (
        <section aria-labelledby="section-eligibility" className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-6 space-y-4">
          <h3 id="section-eligibility" className="font-display text-base font-bold text-[#344B38]">
            Eligibility &amp; Requirements
          </h3>

          {eligibilityFields.length > 0 && (
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              {eligibilityFields.map((item) => (
                <div key={item.label} className="min-w-0">
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-[#585E53]">
                    {item.label}
                  </dt>
                  <dd className="mt-0.5 font-medium text-[#292D29] break-words leading-relaxed">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}

          {opportunity.requiredSkills.length > 0 && (
            <div>
              <span className="block font-mono text-[10px] uppercase tracking-wider text-[#585E53] mb-2">
                Required Skills
              </span>
              <div className="flex flex-wrap gap-1.5">
                {opportunity.requiredSkills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-sm border border-[#DDE2CB] bg-[#FAFBF5] px-2.5 py-1 font-mono text-[11px] font-medium text-[#344B38]"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Section E: Signature Source & Verification History */}
      <section aria-labelledby="section-source-trail" className="rounded-md border border-[#A9B99B] bg-[#EEF1DF]/75 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#C9D0B6] pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#344B38]" aria-hidden="true" />
            <h3 id="section-source-trail" className="font-display text-base font-bold text-[#344B38]">
              Source Trail &amp; Verification History
            </h3>
          </div>
          {opportunity.lastVerifiedAt && (
            <span className="font-mono text-[11px] text-[#585E53]">
              Last verified {formatLiveDate(opportunity.lastVerifiedAt, opportunity.deadlineTimezone)}
            </span>
          )}
        </div>

        <ol className="space-y-3">
          {/* 1. Original Discovery Source */}
          <li className="rounded-sm border border-[#C9D0B6] bg-[#F7F7EF] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-mono text-xs font-bold text-[#344B38]">
                <SourcePlatformIcon platform={opportunity.originalSourcePlatform} />
                <span>
                  1. Original Discovery Source — {opportunity.originalSourceLabel || opportunity.originalSourcePlatform}
                </span>
              </span>
              <span className={`rounded-sm border px-2 py-0.5 font-mono text-[10px] font-semibold ${sourceStage.toneClass}`}>
                Source found · {sourceStage.text}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              <a
                href={opportunity.originalSourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-mono text-[#344B38] underline underline-offset-2 hover:text-[#27392A] break-all"
              >
                <span>{sourceHost || opportunity.originalSourceUrl}</span>
                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
              </a>
              {opportunity.discoveryDate && (
                <span className="font-mono text-[11px] text-[#585E53]">
                  Discovered {formatLiveDate(opportunity.discoveryDate, opportunity.deadlineTimezone)}
                </span>
              )}
            </div>
          </li>

          {/* 2. Company Reference */}
          <li className="rounded-sm border border-[#C9D0B6] bg-[#F7F7EF] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-mono text-xs font-bold text-[#344B38]">
                <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>2. Company Reference — {opportunity.companyName}</span>
              </span>
              <span className={`rounded-sm border px-2 py-0.5 font-mono text-[10px] font-semibold ${companyStage.toneClass}`}>
                {companyStage.passed ? 'Company identity checked' : 'Identity check pending'}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              {opportunity.officialCompanyUrl && (
                <a
                  href={opportunity.officialCompanyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[#344B38] underline underline-offset-2 hover:text-[#27392A] break-all"
                >
                  <span>{companyHost || 'Official Company Careers'}</span>
                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                </a>
              )}
              {opportunity.companySlug && (
                <Link
                  to={`/companies/${opportunity.companySlug}`}
                  className="font-mono text-[11px] font-semibold text-[#567254] hover:text-[#344B38] hover:underline"
                >
                  View Directory Profile →
                </Link>
              )}
            </div>
          </li>

          {/* 3. Application Destination */}
          <li className="rounded-sm border border-[#C9D0B6] bg-[#F7F7EF] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-mono text-xs font-bold text-[#344B38]">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>3. Application Destination</span>
              </span>
              <span className={`rounded-sm border px-2 py-0.5 font-mono text-[10px] font-semibold ${destStage.toneClass}`}>
                {destStage.passed ? 'Destination checked' : 'Destination pending check'}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-mono text-[#292D29] break-all">
                {destHost ? `${destHost} (${opportunity.applicationUrl})` : opportunity.applicationUrl}
              </span>
              <Link
                to={`/career-guard?url=${encodeURIComponent(opportunity.applicationUrl)}`}
                className="font-mono text-[11px] font-semibold text-[#344B38] underline underline-offset-2 hover:text-[#27392A]"
              >
                Inspect in CareerGuard (Beta)
              </Link>
            </div>
          </li>
        </ol>

        {isSocialSource && (
          <p className="rounded-sm border border-[#D8BE84] bg-[#FBF4E1] px-3 py-2 font-mono text-[11px] leading-relaxed text-[#725210]">
            Verification safeguard: An announcement on Instagram, LinkedIn, or Telegram records discovery only — check steps 2 and 3 to verify company portal ownership before applying.
          </p>
        )}

        {opportunity.verificationSummary && (
          <p className="text-xs leading-relaxed text-[#292D29]">
            <strong className="font-semibold text-[#344B38]">Audit Note: </strong>
            {opportunity.verificationSummary}
          </p>
        )}
      </section>

      {/* Section F: Job Description & Official Apply CTA */}
      <section aria-labelledby="section-description" className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-6 space-y-5">
        <h3 id="section-description" className="font-display text-base font-bold text-[#344B38]">
          Role Description
        </h3>

        {opportunity.description ? (
          <p className="max-w-[74ch] text-sm leading-relaxed text-[#292D29] whitespace-pre-line">
            {opportunity.description}
          </p>
        ) : (
          <p className="text-sm text-[#585E53]">
            Detailed role summary is hosted on the official application portal.
          </p>
        )}

        {opportunity.responsibilities.length > 0 && (
          <div>
            <h4 className="font-mono text-xs font-semibold text-[#567254] mb-2">
              Responsibilities
            </h4>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#292D29]">
              {opportunity.responsibilities.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        )}

        {opportunity.requirements.length > 0 && (
          <div>
            <h4 className="font-mono text-xs font-semibold text-[#567254] mb-2">
              Qualifications &amp; Requirements
            </h4>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#292D29]">
              {opportunity.requirements.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Official Apply Action or Non-Active Guard */}
        <div className="border-t border-[#DDE2CB] pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {canApply ? (
            <a
              href={opportunity.applicationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-sage-primary inline-flex min-h-[46px] items-center justify-center gap-2 rounded-sm px-5 py-2.5 font-mono text-xs sm:text-sm font-semibold shadow-xs"
            >
              <span>Apply on Official Website</span>
              <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </a>
          ) : (
            <div className="flex items-start gap-2.5 rounded-sm border border-[#D4B475] bg-[#FDF9EC] px-4 py-3 text-xs text-[#5C4315]">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#946818]" aria-hidden="true" />
              <div>
                <strong className="block font-semibold">
                  {opportunity.opportunityStatus === 'Closed'
                    ? 'Applications Closed'
                    : opportunity.opportunityStatus === 'Upcoming'
                      ? `Applications Open ${openDate}`
                      : 'Schedule Under Review'}
                </strong>
                <span>
                  {opportunity.opportunityStatus === 'Closed'
                    ? 'Direct application link disabled because this window has closed.'
                    : opportunity.opportunityStatus === 'Upcoming'
                      ? 'Apply button unlocks once the official application window opens.'
                      : 'Application link paused while our team verifies dates with the employer.'}
                </span>
              </div>
            </div>
          )}

          <Link
            to="/contact"
            state={{
              type: 'report',
              companyName: opportunity.companyName,
              officialUrl: opportunity.applicationUrl,
            }}
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-3.5 py-2 font-mono text-xs font-medium text-[#585E53] hover:border-[#789575] hover:text-[#344B38] transition-colors"
          >
            <Flag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Report Issue</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
