import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  Flag,
  ShieldCheck,
} from 'lucide-react';
import { CompanyBadge } from '../components/CompanyBadge';
import { FEATURE_FLAGS } from '../config/features';
import { ALL_COMPANIES } from '../data/companiesRepository';
import { ALL_CATEGORY_DEFINITIONS } from '../data/categoryPages';
import {
  ALL_VERIFIED_OPPORTUNITIES,
  VERIFIED_OPPORTUNITIES,
  getVerifiedOpportunityPath,
  resolveOpportunityParam,
} from '../data/verifiedOpportunitiesRepository';
import { usePageSeo } from '../hooks/usePageSeo';
import { fetchVerifiedOpportunityLiveStatus } from '../services/opportunityDiscoveryService';
import { getCompanyPath } from '../utils/companySlug';
import {
  buildOpportunityPageSeoData,
  findPrimaryCategoryHubForOpportunity,
  formatSourceTypeLabel,
  isOpportunityEligibleForJobPostingSchema,
  isOpportunityEligibleForPublicPage,
  isOpportunityExpired,
  type VerifiedOpportunityEntry,
} from '../utils/jobPostingSeo';
import { formatDisplayDate, isValidHttpUrl } from '../utils/jobValidation';
import { extractPortalHostInfo } from '../utils/seoMetadata';

export function OpportunityDetails() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();

  const resolution = useMemo(
    () => resolveOpportunityParam(slug, ALL_VERIFIED_OPPORTUNITIES),
    [slug],
  );
  const snapshotOpp = resolution.opportunity;

  const [liveStatus, setLiveStatus] = useState<{
    oppId: string;
    isActive: boolean;
    verificationStatus: 'VERIFIED' | 'NEEDS_RECHECK' | 'UNVERIFIED' | null;
    applicationDeadline: string | null;
    lastVerifiedAt: string | null;
  } | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [slug]);

  useEffect(() => {
    let cancelled = false;
    if (!snapshotOpp?.id || resolution.needsRedirect) {
      setLiveStatus(null);
      return;
    }

    void fetchVerifiedOpportunityLiveStatus(snapshotOpp.id).then((status) => {
      if (cancelled) return;
      if (status.error) return;
      setLiveStatus({
        oppId: snapshotOpp.id,
        isActive: status.found ? status.isActive : false,
        verificationStatus: status.verificationStatus ?? 'NEEDS_RECHECK',
        applicationDeadline: status.applicationDeadline ?? snapshotOpp.applicationDeadline ?? null,
        lastVerifiedAt: status.lastVerifiedAt ?? snapshotOpp.lastVerifiedAt ?? null,
      });
    });

    return () => {
      cancelled = true;
    };
  }, [snapshotOpp?.id, snapshotOpp?.applicationDeadline, snapshotOpp?.lastVerifiedAt, resolution.needsRedirect]);

  const effectiveOpp: VerifiedOpportunityEntry | undefined = useMemo(() => {
    if (!snapshotOpp) return undefined;
    if (!liveStatus || liveStatus.oppId !== snapshotOpp.id) return snapshotOpp;
    return {
      ...snapshotOpp,
      isActive: liveStatus.isActive,
      verificationStatus: liveStatus.verificationStatus ?? snapshotOpp.verificationStatus,
      applicationDeadline: liveStatus.applicationDeadline,
      lastVerifiedAt: liveStatus.lastVerifiedAt,
    };
  }, [snapshotOpp, liveStatus]);

  const linkedCompany = useMemo(() => {
    if (!effectiveOpp) return undefined;
    return (
      ALL_COMPANIES.find((c) => c.id === effectiveOpp.companyId) ||
      ALL_COMPANIES.find(
        (c) => c.name.toLowerCase() === effectiveOpp.companyName.toLowerCase(),
      )
    );
  }, [effectiveOpp]);

  const primaryHub = useMemo(() => {
    if (!effectiveOpp) return undefined;
    return findPrimaryCategoryHubForOpportunity(effectiveOpp, ALL_CATEGORY_DEFINITIONS);
  }, [effectiveOpp]);

  const seoSpec = useMemo(
    () => buildOpportunityPageSeoData(effectiveOpp, linkedCompany, primaryHub),
    [effectiveOpp, linkedCompany, primaryHub],
  );

  usePageSeo(seoSpec);

  if (resolution.needsRedirect && snapshotOpp) {
    return <Navigate to={getVerifiedOpportunityPath(snapshotOpp)} replace />;
  }

  if (!effectiveOpp) {
    return (
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 text-center text-[#292D29]">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#344B38]">
          Verified Opportunity Not Found
        </h1>
        <p className="mt-2.5 text-sm text-[#585E53]">
          This opportunity listing does not exist, was closed, or could not be matched in our verified directory.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            to={FEATURE_FLAGS.PUBLIC_JOBS_PAGE ? '/jobs' : '/'}
            className="btn-sage-primary inline-flex min-h-[40px] items-center gap-2 rounded-sm px-4 py-2 font-mono text-xs font-medium"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{FEATURE_FLAGS.PUBLIC_JOBS_PAGE ? 'Browse Verified Jobs' : 'Return Home'}</span>
          </Link>
          <Link
            to="/companies"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-sm border border-[#C9D0B6] bg-[#F7F7EF] px-4 py-2 font-mono text-xs font-medium text-[#344B38] hover:border-[#789575]"
          >
            <span>Explore Companies</span>
          </Link>
        </div>
      </div>
    );
  }

  const isActiveEligible = isOpportunityEligibleForPublicPage(effectiveOpp);
  const hasJobPostingSchema = isOpportunityEligibleForJobPostingSchema(effectiveOpp);
  const isExpired = isOpportunityExpired(effectiveOpp);

  const companyPath = linkedCompany ? getCompanyPath(linkedCompany) : '/companies';
  const applyUrl = isValidHttpUrl(effectiveOpp.officialApplicationUrl)
    ? effectiveOpp.officialApplicationUrl
    : isValidHttpUrl(effectiveOpp.originalSourceUrl)
      ? effectiveOpp.originalSourceUrl
      : '';
  const sourceHostInfo = extractPortalHostInfo(
    effectiveOpp.originalSourceUrl || effectiveOpp.officialApplicationUrl,
  );
  const sourceLabel = formatSourceTypeLabel(effectiveOpp.sourceType);
  const lastVerifiedFormatted = effectiveOpp.lastVerifiedAt
    ? formatDisplayDate(effectiveOpp.lastVerifiedAt)
    : '';
  const postedFormatted = effectiveOpp.postingDate
    ? formatDisplayDate(effectiveOpp.postingDate)
    : '';
  const deadlineFormatted = effectiveOpp.applicationDeadline
    ? formatDisplayDate(effectiveOpp.applicationDeadline)
    : '';

  const locationDisplay =
    effectiveOpp.locationRaw ||
    [effectiveOpp.city, effectiveOpp.state, effectiveOpp.country].filter(Boolean).join(', ') ||
    'Listed on official portal';

  const experienceDisplay =
    effectiveOpp.experienceRaw || effectiveOpp.experienceLevel || '';
  const typeParts = [effectiveOpp.opportunityType, effectiveOpp.employmentType].filter(
    (part): part is string => Boolean(part && part.trim()),
  );
  const typeDisplay = typeParts.reduce<string[]>((acc, item) => {
    const key = item.toLowerCase().replace(/[^a-z0-9]/g, '');
    const alreadyCovered = acc.some((prev) => {
      const prevKey = prev.toLowerCase().replace(/[^a-z0-9]/g, '');
      return prevKey === key || prevKey.startsWith(key) || key.startsWith(prevKey);
    });
    if (!alreadyCovered) acc.push(item);
    return acc;
  }, []).join(' · ');

  const allSkills = Array.from(
    new Set([...(effectiveOpp.requiredSkills || []), ...(effectiveOpp.preferredSkills || [])]),
  ).filter(Boolean);

  const factItems = [
    { label: 'Employer', value: effectiveOpp.companyName, to: companyPath },
    { label: 'Location', value: locationDisplay },
    effectiveOpp.workMode ? { label: 'Work Mode', value: effectiveOpp.workMode } : null,
    typeDisplay ? { label: 'Role Format', value: typeDisplay } : null,
    experienceDisplay ? { label: 'Experience Level', value: experienceDisplay } : null,
    effectiveOpp.compensationRaw
      ? { label: 'Compensation', value: effectiveOpp.compensationRaw }
      : null,
    postedFormatted ? { label: 'First Posted', value: postedFormatted } : null,
    deadlineFormatted ? { label: 'Application Deadline', value: deadlineFormatted } : null,
  ].filter(Boolean) as Array<{ label: string; value: string; to?: string }>;

  const evidence = effectiveOpp.verificationEvidence;
  const verificationChecks = [
    {
      label: 'Source Endpoint & HTTP Status',
      detail:
        typeof evidence?.http_status === 'number'
          ? `Official portal responded HTTP ${evidence.http_status} during verification.`
          : `Verified against ${sourceHostInfo.hostname || 'official employer portal'}.`,
    },
    {
      label: 'Portal & Feed Provenance',
      detail: `Ingested directly via ${sourceLabel} (${sourceHostInfo.hostname || effectiveOpp.companyName}).`,
    },
    {
      label: 'Role & Application Signal',
      detail:
        evidence?.has_apply_signal === true
          ? 'Active application endpoint confirmed with valid direct-apply route.'
          : 'Application URL normalized and mapped to official employer portal.',
    },
  ];

  const relatedOpportunities = VERIFIED_OPPORTUNITIES.filter((item) => {
    if (item.id === effectiveOpp.id) return false;
    return (
      item.companyId === effectiveOpp.companyId ||
      (effectiveOpp.jobCategory && item.jobCategory === effectiveOpp.jobCategory) ||
      (effectiveOpp.domain && item.domain === effectiveOpp.domain)
    );
  })
    .sort((a, b) => {
      const aSameCompany = a.companyId === effectiveOpp.companyId ? 1 : 0;
      const bSameCompany = b.companyId === effectiveOpp.companyId ? 1 : 0;
      return bSameCompany - aSameCompany;
    })
    .slice(0, 4);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 text-[#292D29]">
      {/* Breadcrumb & Back */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Breadcrumb" className="min-w-0">
          <ol className="flex flex-wrap items-center gap-1 font-mono text-xs text-[#585E53]">
            <li>
              <Link to="/" className="hover:text-[#344B38] transition-colors">
                Home
              </Link>
            </li>
            {FEATURE_FLAGS.PUBLIC_JOBS_PAGE ? (
              <>
                <li aria-hidden="true">
                  <ChevronRight className="h-3.5 w-3.5 text-[#789575]" />
                </li>
                <li>
                  <Link to="/jobs" className="hover:text-[#344B38] transition-colors">
                    Verified Jobs
                  </Link>
                </li>
              </>
            ) : (
              <>
                <li aria-hidden="true">
                  <ChevronRight className="h-3.5 w-3.5 text-[#789575]" />
                </li>
                <li>
                  <Link to="/companies" className="hover:text-[#344B38] transition-colors">
                    Companies
                  </Link>
                </li>
              </>
            )}
            {primaryHub && (
              <>
                <li aria-hidden="true">
                  <ChevronRight className="h-3.5 w-3.5 text-[#789575]" />
                </li>
                <li className="min-w-0">
                  <Link
                    to={`/categories/${primaryHub.slug}`}
                    className="hover:text-[#344B38] transition-colors truncate"
                  >
                    {primaryHub.name}
                  </Link>
                </li>
              </>
            )}
            <li aria-hidden="true">
              <ChevronRight className="h-3.5 w-3.5 text-[#789575]" />
            </li>
            <li aria-current="page" className="font-semibold text-[#344B38] truncate">
              {effectiveOpp.title}
            </li>
          </ol>
        </nav>

        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#585E53] hover:text-[#344B38] transition-colors cursor-pointer shrink-0"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back</span>
        </button>
      </div>

      {/* Closed / Expired / Needs Recheck Warning */}
      {!isActiveEligible && (
        <div
          role="alert"
          className="mt-4 rounded-md border border-[#D4B475] bg-[#FDF9EC] p-4 sm:p-5 text-[#5C4315]"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 text-[#946818] mt-0.5" aria-hidden="true" />
            <div className="space-y-1.5">
              <h2 className="font-display text-sm sm:text-base font-bold text-[#4A3510]">
                {isExpired
                  ? 'Application Deadline Passed — Listing Closed'
                  : 'This Opening Is Closed or Awaiting Re-Verification'}
              </h2>
              <p className="text-xs sm:text-sm leading-relaxed">
                This position at {effectiveOpp.companyName} is no longer confirmed active in our latest official source check. Check {effectiveOpp.companyName}&apos;s official career portal for current openings.
              </p>
              <div className="pt-1 flex flex-wrap gap-2.5">
                <Link
                  to={companyPath}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-sm bg-[#344B38] px-3.5 py-1.5 font-mono text-xs font-medium text-[#F7F7EF] hover:bg-[#27392A]"
                >
                  <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>View {effectiveOpp.companyName} Career Profile</span>
                </Link>
                <Link
                  to={FEATURE_FLAGS.PUBLIC_JOBS_PAGE ? '/jobs' : '/categories'}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-sm border border-[#C9D0B6] bg-[#F7F7EF] px-3.5 py-1.5 font-mono text-xs font-medium text-[#344B38]"
                >
                  <span>
                    {FEATURE_FLAGS.PUBLIC_JOBS_PAGE ? 'Browse Active Jobs' : 'Explore Career Categories'}
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Opportunity Surface */}
      <article className="mt-4 rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-7 space-y-6">
        {/* A. Compact Role Header */}
        <header className="flex flex-col md:flex-row md:items-start justify-between gap-5 border-b border-[#DDE2CB] pb-6">
          <div className="flex items-start gap-4 min-w-0 flex-1">
            <CompanyBadge
              company={effectiveOpp.companyName}
              logoUrl={linkedCompany?.logoUrl || effectiveOpp.companyLogoUrl}
              size="lg"
              priority
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-medium text-[#567254]">
                <Link to={companyPath} className="hover:text-[#344B38] hover:underline">
                  {effectiveOpp.companyName}
                </Link>
                {effectiveOpp.jobCategory && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{effectiveOpp.jobCategory}</span>
                  </>
                )}
              </div>

              <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#344B38] leading-tight break-words">
                {effectiveOpp.title}
              </h1>

              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-xs text-[#585E53]">
                {isActiveEligible ? (
                  <span className="inline-flex items-center gap-1.5 text-[#344B38] font-medium">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#567254]" aria-hidden="true" />
                    <span>
                      Verified Official Source
                      {lastVerifiedFormatted ? ` · ${lastVerifiedFormatted}` : ''}
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[#8A5A12] font-medium">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Inactive / Pending Verification</span>
                  </span>
                )}
                {hasJobPostingSchema && (
                  <span className="rounded-sm bg-[#EEF1DF] px-2 py-0.5 text-[11px] text-[#344B38]">
                    Direct Official ATS
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row md:flex-col items-stretch sm:items-center md:items-end gap-2.5 shrink-0">
            {isActiveEligible && applyUrl && (
              <a
                href={applyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-sage-primary inline-flex min-h-[42px] items-center justify-center gap-2 rounded-sm px-4 py-2.5 font-mono text-xs font-semibold shadow-xs"
              >
                <span>Apply on Official Portal</span>
                <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>
            )}
            <Link
              to="/contact"
              state={{
                type: 'report',
                companyName: effectiveOpp.companyName,
                officialUrl: applyUrl,
              }}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-3.5 py-2 font-mono text-xs font-medium text-[#585E53] hover:border-[#789575] hover:text-[#344B38] transition-colors"
            >
              <Flag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Report Expired or Broken Link</span>
            </Link>
          </div>
        </header>

        {/* B. Structured Opportunity Details */}
        <section aria-labelledby="role-details-heading" className="border-b border-[#DDE2CB] pb-6">
          <h2 id="role-details-heading" className="sr-only">
            Structured Role Metadata
          </h2>
          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {factItems.map((item) => (
              <div key={item.label} className="min-w-0">
                <dt className="font-mono text-[11px] font-medium text-[#567254]">
                  {item.label}
                </dt>
                <dd className="mt-1 text-xs sm:text-[13px] font-medium text-[#292D29] break-words leading-snug">
                  {item.to ? (
                    <Link
                      to={item.to}
                      className="text-[#344B38] underline underline-offset-2 hover:text-[#27392A]"
                    >
                      {item.value}
                    </Link>
                  ) : (
                    item.value
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* C. Visible Description matching JobPosting.description verbatim */}
        <section aria-labelledby="opp-overview-heading" className="space-y-2.5">
          <h2 id="opp-overview-heading" className="font-display text-lg font-bold text-[#344B38]">
            Opportunity Overview
          </h2>
          <p className="max-w-[76ch] text-sm sm:text-[15px] leading-relaxed text-[#292D29] whitespace-pre-line">
            {effectiveOpp.description}
          </p>
          {allSkills.length > 0 && (
            <div className="pt-2 flex flex-wrap gap-2">
              {allSkills.map((skill) => (
                <span
                  key={skill}
                  className="rounded-sm border border-[#DDE2CB] bg-[#FAFBF5] px-2.5 py-1 font-mono text-[11px] font-medium text-[#344B38]"
                >
                  {skill}
                </span>
              ))}
            </div>
          )}
        </section>

        {/* D. Phase 5: Transparent CareerGuard Verification & Official Source Evidence */}
        <section
          aria-labelledby="verification-evidence-heading"
          className="rounded-md border border-[#C9D0B6] bg-[#EEF1DF]/75 p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#DDE2CB] pb-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#567254]" aria-hidden="true" />
              <h2
                id="verification-evidence-heading"
                className="font-display text-base font-bold text-[#344B38]"
              >
                CareerGuard Source Verification Summary
              </h2>
            </div>
            <span className="font-mono text-[11px] font-medium text-[#567254]">
              CareerGuard · BETA
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {verificationChecks.map((check) => (
              <div
                key={check.label}
                className="rounded-sm border border-[#DDE2CB] bg-[#F7F7EF] p-3 space-y-1"
              >
                <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#344B38]">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#567254]" aria-hidden="true" />
                  <span>{check.label}</span>
                </div>
                <p className="text-xs leading-relaxed text-[#585E53]">{check.detail}</p>
              </div>
            ))}
          </div>

          {effectiveOpp.verificationSummary && (
            <p className="text-xs sm:text-[13px] leading-relaxed text-[#292D29]">
              <strong className="font-semibold text-[#344B38]">Verification Audit Note: </strong>
              {effectiveOpp.verificationSummary}
            </p>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="min-w-0 text-xs text-[#585E53]">
              <span className="font-mono font-semibold text-[#344B38]">Official Source URL: </span>
              {applyUrl ? (
                <a
                  href={applyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[#344B38] underline underline-offset-2 break-all hover:text-[#27392A]"
                >
                  <span>{effectiveOpp.originalSourceUrl || applyUrl}</span>
                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                </a>
              ) : (
                <span>Unavailable</span>
              )}
            </div>

            {applyUrl && (
              <Link
                to={`/career-guard?url=${encodeURIComponent(applyUrl)}`}
                className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-sm border border-[#A9B99B] bg-[#F7F7EF] px-3 py-1.5 font-mono text-xs font-medium text-[#344B38] hover:border-[#344B38] hover:bg-[#E5E8CE] transition-colors"
              >
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Inspect URL in CareerGuard (Beta)</span>
              </Link>
            )}
          </div>

          <p className="border-t border-[#DDE2CB] pt-3 font-mono text-[11px] leading-relaxed text-[#585E53]">
            Transparency note: Opportunity Finder is an independent discovery directory, not a recruitment agency or fee-charging intermediary. Automated verification checks domain legitimacy and endpoint reachability; always review official offer terms directly with {effectiveOpp.companyName}.
          </p>
        </section>

        {/* E. Company Portal & Primary Category Hub Links */}
        <section
          aria-labelledby="related-hubs-heading"
          className="border-t border-[#DDE2CB] pt-5 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="space-y-1">
            <h2 id="related-hubs-heading" className="font-mono text-xs font-semibold text-[#567254]">
              Explore More Verified Opportunities
            </h2>
            <div className="flex flex-wrap gap-2 pt-1">
              <Link
                to={companyPath}
                className="inline-flex items-center gap-1 rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-3 py-1.5 font-mono text-xs font-medium text-[#344B38] hover:border-[#789575] transition-colors"
              >
                <span>All {effectiveOpp.companyName} Opportunities</span>
                <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
              </Link>
              {primaryHub && (
                <Link
                  to={`/categories/${primaryHub.slug}`}
                  className="inline-flex items-center gap-1 rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-3 py-1.5 font-mono text-xs font-medium text-[#344B38] hover:border-[#789575] transition-colors"
                >
                  <span>{primaryHub.name}</span>
                  <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                </Link>
              )}
              {FEATURE_FLAGS.PUBLIC_JOBS_PAGE ? (
                <Link
                  to="/jobs"
                  className="inline-flex items-center gap-1 rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-3 py-1.5 font-mono text-xs font-medium text-[#344B38] hover:border-[#789575] transition-colors"
                >
                  <span>Verified Jobs Directory</span>
                  <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                </Link>
              ) : (
                <Link
                  to="/companies"
                  className="inline-flex items-center gap-1 rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-3 py-1.5 font-mono text-xs font-medium text-[#344B38] hover:border-[#789575] transition-colors"
                >
                  <span>Browse Company Directory</span>
                  <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                </Link>
              )}
            </div>
          </div>
        </section>
      </article>

      {/* Related Verified Opportunities */}
      {relatedOpportunities.length > 0 && (
        <section aria-labelledby="related-openings-heading" className="mt-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3.5">
            <h2 id="related-openings-heading" className="font-display text-lg font-bold text-[#344B38]">
              Related Verified Opportunities
            </h2>
            <Link
              to={FEATURE_FLAGS.PUBLIC_JOBS_PAGE ? '/jobs' : primaryHub ? `/categories/${primaryHub.slug}` : '/companies'}
              className="font-mono text-xs font-medium text-[#567254] hover:text-[#344B38] hover:underline"
            >
              {FEATURE_FLAGS.PUBLIC_JOBS_PAGE ? 'View all verified jobs →' : 'Explore similar portals →'}
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {relatedOpportunities.map((rel) => (
              <Link
                key={rel.id}
                to={getVerifiedOpportunityPath(rel)}
                className="group flex flex-col justify-between gap-3 rounded-sm border border-[#C9D0B6] bg-[#F7F7EF] p-4 hover:border-[#789575] transition-colors"
              >
                <div>
                  <p className="font-mono text-[11px] font-medium text-[#567254]">
                    {rel.companyName}
                  </p>
                  <h3 className="mt-1 font-display text-sm font-semibold text-[#344B38] group-hover:underline leading-snug line-clamp-2">
                    {rel.title}
                  </h3>
                </div>
                <p className="font-mono text-[11px] text-[#585E53] truncate">
                  {[rel.locationRaw || rel.country, rel.workMode].filter(Boolean).join(' · ')}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default OpportunityDetails;
