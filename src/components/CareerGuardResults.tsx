import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  ExternalLink,
  Flag,
  HelpCircle,
  Info,
  Link2,
  Lock,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type {
  CareerGuardAssessmentReport,
  ReportCategory,
  TechnicalCheckItem,
} from '../types/careerGuard';
import { ALL_COMPANIES } from '../data/companiesRepository';
import { submitCareerGuardReport } from '../services/careerGuardService';
import { getCompanyPath, resolveCompanyParam } from '../utils/companySlug';
import { formatDisplayDate, isValidHttpUrl } from '../utils/jobValidation';
import { SelectDropdown } from './SelectDropdown';

interface CareerGuardResultsProps {
  report: CareerGuardAssessmentReport;
  onStartNew: () => void;
}

type CheckBadgeTone = 'positive' | 'warning' | 'critical' | 'unavailable';

interface StructuredCheckRow {
  id: string;
  check: string;
  resultLabel: string;
  tone: CheckBadgeTone;
  explanation: string;
}

function formatAccessibilityLabel(report: CareerGuardAssessmentReport): string {
  switch (report.accessibilityStatus) {
    case 'accessible':
      return 'Accessible (HTTP 200)';
    case 'restricted_403':
      return 'Access Restricted (403)';
    case 'captcha_protected':
      return 'CAPTCHA / Bot Challenge';
    case 'rate_limited_429':
      return 'Rate Limited (429)';
    case 'service_unavailable_503':
      return 'Service Unavailable (503)';
    case 'timeout':
      return 'Request Timed Out';
    case 'not_found':
      return 'Not Found (404/410)';
    case 'redirect':
      return 'Redirect';
    case 'skipped_test_host':
      return 'Skipped Test Host';
    case 'network_error':
    default:
      return 'Unavailable';
  }
}

function buildWhatWeCheckedRows(report: CareerGuardAssessmentReport): StructuredCheckRow[] {
  const byId = new Map<string, TechnicalCheckItem>();
  for (const item of report.technicalChecks) {
    byId.set(item.id, item);
  }

  const urlSyntax = byId.get('url_syntax');
  const dnsCheck = byId.get('dns_check');
  const httpsCheck = byId.get('https_check');
  const redirectCheck = byId.get('redirect_check');
  const lookalikeCheck = byId.get('lookalike_domain');
  const punycodeCheck = byId.get('punycode_check');
  const subdomainCheck = byId.get('suspicious_subdomain');
  const directoryCheck = byId.get('directory_match');
  const officialSiteCheck = byId.get('official_site_compare');
  const postingCheck = byId.get('official_posting_confirmation');
  const appDestCheck = byId.get('application_destination');
  const rdapCheck = byId.get('rdap_check');
  const reputationCheck = byId.get('reputation_check');
  const shortenerCheck = byId.get('url_shortener');
  const thirdPartyCheck = byId.get('third_party_form');
  const unusualParamsCheck = byId.get('unusual_params');

  const urlFormatRow: StructuredCheckRow = {
    id: 'url-format',
    check: 'URL syntax & PSL root domain',
    resultLabel:
      urlSyntax?.status === 'passed'
        ? 'Valid'
        : urlSyntax?.status === 'warning'
        ? 'Caution'
        : 'Blocked',
    tone:
      urlSyntax?.status === 'passed'
        ? 'positive'
        : urlSyntax?.status === 'warning'
        ? 'warning'
        : 'critical',
    explanation: urlSyntax?.detail || 'Submitted URL syntax could not be validated cleanly.',
  };

  const dnsRow: StructuredCheckRow = {
    id: 'dns-verification',
    check: 'DNS resolution (DoH & Native)',
    resultLabel:
      dnsCheck?.status === 'passed'
        ? 'Resolved'
        : dnsCheck?.status === 'failed'
        ? 'Blocked'
        : 'Not Completed',
    tone:
      dnsCheck?.status === 'passed'
        ? 'positive'
        : dnsCheck?.status === 'failed'
        ? 'critical'
        : 'unavailable',
    explanation: dnsCheck?.detail || 'Live DNS resolution could not be completed.',
  };

  const accessLabel = formatAccessibilityLabel(report);
  const websiteAvailRow: StructuredCheckRow = {
    id: 'website-availability',
    check: 'HTTPS, redirects & accessibility',
    resultLabel: report.accessibilityRestricted
      ? accessLabel
      : redirectCheck?.status === 'passed' && httpsCheck?.status === 'passed'
      ? 'Accessible & Encrypted'
      : redirectCheck?.status === 'failed' || httpsCheck?.status === 'failed'
      ? 'Failed / Blocked'
      : redirectCheck?.status === 'warning' || httpsCheck?.status === 'warning'
      ? accessLabel
      : 'Not Completed',
    tone: report.accessibilityRestricted
      ? 'unavailable'
      : redirectCheck?.status === 'passed' && httpsCheck?.status === 'passed'
      ? 'positive'
      : redirectCheck?.status === 'failed' || httpsCheck?.status === 'failed'
      ? 'critical'
      : redirectCheck?.status === 'warning' || httpsCheck?.status === 'warning'
      ? 'warning'
      : 'unavailable',
    explanation:
      [httpsCheck?.detail, redirectCheck?.detail].filter(Boolean).join(' ') ||
      'Live HTTP inspection could not be completed.',
  };

  const hasDomainFailure =
    punycodeCheck?.status === 'failed' ||
    lookalikeCheck?.status === 'failed' ||
    officialSiteCheck?.status === 'failed' ||
    directoryCheck?.status === 'failed';
  const hasDomainMatch =
    directoryCheck?.status === 'passed' || officialSiteCheck?.status === 'passed';

  let domainLabel = 'Unconfirmed';
  let domainTone: CheckBadgeTone = 'warning';
  let domainExplanation =
    directoryCheck?.detail || 'Submitted domain did not match a verified employer record.';

  if (hasDomainFailure) {
    domainLabel = 'Mismatch / Impersonation';
    domainTone = 'critical';
    domainExplanation =
      punycodeCheck?.detail ||
      (lookalikeCheck?.status === 'failed' ? lookalikeCheck.detail : undefined) ||
      (officialSiteCheck?.status === 'failed' ? officialSiteCheck.detail : undefined) ||
      directoryCheck?.detail ||
      'Submitted domain does not match the organization’s official website.';
  } else if (hasDomainMatch && subdomainCheck?.status !== 'warning') {
    domainLabel = report.atsProvider ? `Linked (${report.atsProvider})` : 'Verified Employer';
    domainTone = 'positive';
    domainExplanation =
      (directoryCheck?.status === 'passed' ? directoryCheck.detail : officialSiteCheck?.detail) ||
      'Domain matched verified employer records.';
  } else if (report.atsProvider) {
    domainLabel = `${report.atsProvider} (Unlinked)`;
    domainTone = 'warning';
  }

  const companyRow: StructuredCheckRow = {
    id: 'company-identity',
    check: 'Company identity & official portal',
    resultLabel: domainLabel,
    tone: domainTone,
    explanation: domainExplanation,
  };

  const jobPostingRow: StructuredCheckRow = {
    id: 'job-posting-inspection',
    check: 'Job-page content analysis',
    resultLabel: report.accessibilityRestricted
      ? 'Access Restricted'
      : postingCheck?.status === 'passed'
      ? 'Consistent'
      : postingCheck?.status === 'warning'
      ? 'Closed / Mismatch'
      : postingCheck?.status === 'failed'
      ? 'Flagged'
      : 'Not Parsed',
    tone: report.accessibilityRestricted
      ? 'unavailable'
      : postingCheck?.status === 'passed'
      ? 'positive'
      : postingCheck?.status === 'failed'
      ? 'critical'
      : postingCheck?.status === 'warning'
      ? 'warning'
      : 'unavailable',
    explanation: postingCheck?.detail || 'Job posting details could not be automatically parsed.',
  };

  const appDestRow: StructuredCheckRow = {
    id: 'application-destination',
    check: 'Application destination',
    resultLabel:
      appDestCheck?.status === 'passed'
        ? 'Consistent'
        : appDestCheck?.status === 'failed'
        ? 'Suspicious Redirect'
        : appDestCheck?.status === 'warning'
        ? 'External Redirect'
        : 'Not Completed',
    tone:
      appDestCheck?.status === 'passed'
        ? 'positive'
        : appDestCheck?.status === 'failed'
        ? 'critical'
        : appDestCheck?.status === 'warning'
        ? 'warning'
        : 'unavailable',
    explanation: appDestCheck?.detail || 'Final application destination could not be inspected.',
  };

  const rdapRow: StructuredCheckRow = {
    id: 'rdap-info',
    check: 'RDAP registration history',
    resultLabel:
      rdapCheck?.status === 'passed'
        ? report.rdapInfo?.domainAgeDays
          ? `${report.rdapInfo.domainAgeDays}d Registered`
          : 'Established'
        : rdapCheck?.status === 'warning'
        ? 'Newly Registered'
        : 'Unavailable',
    tone:
      rdapCheck?.status === 'passed'
        ? 'positive'
        : rdapCheck?.status === 'warning'
        ? 'warning'
        : 'unavailable',
    explanation: rdapCheck?.detail || 'RDAP registration data was not available.',
  };

  const indicatorIssues = [
    reputationCheck,
    shortenerCheck,
    thirdPartyCheck,
    unusualParamsCheck,
    punycodeCheck,
    lookalikeCheck,
    subdomainCheck,
  ].filter((c): c is TechnicalCheckItem => Boolean(c && (c.status === 'failed' || c.status === 'warning')));

  let indicatorsLabel = 'Feeds Unavailable';
  let indicatorsTone: CheckBadgeTone = 'unavailable';
  let indicatorsExplanation =
    reputationCheck?.detail ||
    'No lookalike tricks detected locally; optional external threat feeds unavailable.';

  if (indicatorIssues.length > 0) {
    indicatorsLabel = indicatorIssues.some((i) => i.status === 'failed') ? 'Threat Flagged' : 'Caution Indicator';
    indicatorsTone = indicatorIssues.some((i) => i.status === 'failed') ? 'critical' : 'warning';
    indicatorsExplanation = indicatorIssues.map((i) => i.detail).join(' ');
  } else if (reputationCheck?.status === 'passed') {
    indicatorsLabel = 'Clean (Free Feeds)';
    indicatorsTone = 'positive';
    indicatorsExplanation = reputationCheck.detail;
  }

  const suspiciousIndicatorsRow: StructuredCheckRow = {
    id: 'suspicious-url-indicators',
    check: 'Security reputation & spoofing',
    resultLabel: indicatorsLabel,
    tone: indicatorsTone,
    explanation: indicatorsExplanation,
  };

  return [
    urlFormatRow,
    dnsRow,
    websiteAvailRow,
    companyRow,
    rdapRow,
    jobPostingRow,
    appDestRow,
    suspiciousIndicatorsRow,
  ];
}

function ResultTonePill({ label, tone }: { label: string; tone: CheckBadgeTone }) {
  if (tone === 'positive') {
    return (
      <span className="inline-flex max-w-full items-center gap-1 rounded-sm border border-[#9EC4A2] bg-[#E3EFE4] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#2F6B3F] leading-snug">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="break-words">{label}</span>
      </span>
    );
  }
  if (tone === 'critical') {
    return (
      <span className="inline-flex max-w-full items-center gap-1 rounded-sm border border-[#E2A29C] bg-[#FCEAE8] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#99342C] leading-snug">
        <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="break-words">{label}</span>
      </span>
    );
  }
  if (tone === 'warning') {
    return (
      <span className="inline-flex max-w-full items-center gap-1 rounded-sm border border-[#D6B265] bg-[#FBF5E6] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#8A5A14] leading-snug">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="break-words">{label}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#585E53] leading-snug">
      <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span className="break-words">{label}</span>
    </span>
  );
}

export interface VerificationMilestone {
  label: string;
  tone: CheckBadgeTone;
}

export function resolveVerificationMilestones(report: CareerGuardAssessmentReport): {
  companyState: VerificationMilestone;
  listingState: VerificationMilestone;
} {
  const dirCheck = report.technicalChecks.find((c) => c.id === 'directory_match');
  const officialCheck = report.technicalChecks.find((c) => c.id === 'official_site_compare');
  const lookalikeCheck = report.technicalChecks.find((c) => c.id === 'lookalike_domain');
  const punycodeCheck = report.technicalChecks.find((c) => c.id === 'punycode_check');

  let companyState: VerificationMilestone;
  if (
    dirCheck?.status === 'failed' ||
    officialCheck?.status === 'failed' ||
    lookalikeCheck?.status === 'failed' ||
    punycodeCheck?.status === 'failed'
  ) {
    companyState = { label: 'Company domain mismatch', tone: 'critical' };
  } else if (report.verificationTiers.companyVerified) {
    companyState = { label: 'Company identity verified', tone: 'positive' };
  } else if (report.atsProvider) {
    companyState = { label: `Hosted on ${report.atsProvider} ATS`, tone: 'warning' };
  } else {
    companyState = { label: 'Company domain not confirmed', tone: 'warning' };
  }

  let listingState: VerificationMilestone;
  if (report.accessibilityRestricted) {
    listingState = {
      label: `${formatAccessibilityLabel(report)} — not flagged unsafe`,
      tone: 'unavailable',
    };
  } else if (!report.serverVerified || Boolean(report.persistenceError)) {
    listingState = {
      label: 'Live server check incomplete',
      tone: 'unavailable',
    };
  } else if (report.accessibilityStatus === 'not_found' || report.postingLifecycle === 'expired' || report.postingLifecycle === 'removed') {
    listingState = {
      label: 'Listing expired or unavailable (404)',
      tone: 'warning',
    };
  } else if (report.verificationTiers.jobPostingVerified) {
    listingState = {
      label: 'Job-page content verified',
      tone: 'positive',
    };
  } else {
    listingState = {
      label: 'Static job details not parsed',
      tone: 'unavailable',
    };
  }

  return { companyState, listingState };
}

export function CareerGuardResults({ report, onStartNew }: CareerGuardResultsProps) {
  const [reportOpen, setReportOpen] = useState(false);
  const [manualOpenConfirmed, setManualOpenConfirmed] = useState(false);
  const [reportCategory, setReportCategory] = useState<ReportCategory>('phishing_impersonation');
  const [reportNote, setReportNote] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportFeedback, setReportFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const verdict = useMemo(() => {
    switch (report.classification) {
      case 'VERIFIED LEGITIMATE':
        return {
          statusTitle: 'VERIFIED LEGITIMATE',
          accentBar: 'border-l-[#2F6B3F]',
          badge: 'border-[#9EC4A2] bg-[#E3EFE4] text-[#2F6B3F]',
          text: 'text-[#2F6B3F]',
          Icon: ShieldCheck,
        };
      case 'LIKELY LEGITIMATE':
        return {
          statusTitle: 'LIKELY LEGITIMATE',
          accentBar: 'border-l-[#567254]',
          badge: 'border-[#9EC4A2] bg-[#E3EFE4] text-[#344B38]',
          text: 'text-[#344B38]',
          Icon: ShieldCheck,
        };
      case 'SUSPICIOUS / POTENTIALLY UNSAFE':
        return {
          statusTitle: 'SUSPICIOUS / POTENTIALLY UNSAFE',
          accentBar: 'border-l-[#99342C]',
          badge: 'border-[#E2A29C] bg-[#FCEAE8] text-[#99342C]',
          text: 'text-[#99342C]',
          Icon: ShieldAlert,
        };
      case 'NEEDS MANUAL VERIFICATION':
      default:
        return {
          statusTitle: 'NEEDS MANUAL VERIFICATION',
          accentBar: 'border-l-[#8A5A14]',
          badge: 'border-[#D6B265] bg-[#FBF5E6] text-[#8A5A14]',
          text: 'text-[#8A5A14]',
          Icon: HelpCircle,
        };
    }
  }, [report.classification]);

  const VerdictIcon = verdict.Icon;
  const checkedRows = useMemo(() => buildWhatWeCheckedRows(report), [report]);
  const milestones = useMemo(() => resolveVerificationMilestones(report), [report]);

  const positiveEvidence = report.evidenceBreakdown.items.filter((i) => i.polarity === 'positive');
  const warningEvidence = report.evidenceBreakdown.items.filter((i) => i.polarity === 'negative');
  const missingEvidence = report.evidenceBreakdown.items.filter((i) => i.polarity === 'missing');
  const criticalCount = warningEvidence.filter((i) => i.criticalDisqualifier).length;

  const canSafelyLinkSubmittedUrl =
    isValidHttpUrl(report.submittedUrl) &&
    (report.classification === 'VERIFIED LEGITIMATE' ||
      report.classification === 'LIKELY LEGITIMATE' ||
      (report.classification === 'NEEDS MANUAL VERIFICATION' && criticalCount === 0));

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reportSubmitting) return;
    setReportSubmitting(true);
    setReportFeedback(null);

    const res = await submitCareerGuardReport({
      assessmentId: report.assessmentId,
      accessToken: report.accessToken,
      reportCategory,
      description: reportNote,
      evidenceReference: report.submittedUrl,
    });

    setReportSubmitting(false);
    setReportFeedback({ ok: res.success, text: res.message });
    if (res.success) {
      setReportNote('');
    }
  };

  return (
    <div className="space-y-6">
      {/* A. MAIN VERDICT & TRANSPARENT EXPLANATION */}
      <section
        aria-live="polite"
        className={`rounded-md border border-[#C9D0B6] border-l-4 ${verdict.accentBar} bg-[#F7F7EF] p-5 sm:p-7 shadow-xs`}
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] ${verdict.text}`}
            >
              <VerdictIcon className="h-5 w-5 shrink-0" aria-hidden="true" />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-sm border border-[#A9B99B] bg-[#EEF1DF] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#344B38]">
                  CareerGuard Beta
                </span>
                <span className={`inline-flex items-center rounded-sm border px-2.5 py-0.5 font-mono text-[11px] font-bold ${verdict.badge}`}>
                  Confidence: {report.verificationConfidence}
                </span>
                <span className="inline-flex items-center rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-2.5 py-0.5 font-mono text-[11px] text-[#344B38]">
                  +{report.evidenceBreakdown.positiveScore} positive • -{report.evidenceBreakdown.negativeScore} risk • {report.evidenceBreakdown.missingEvidenceCount} uncompleted
                </span>
              </div>

              <h1 className={`mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight ${verdict.text}`}>
                {verdict.statusTitle}
              </h1>

              <p className="mt-2 text-xs sm:text-sm text-[#292D29] leading-relaxed max-w-[68ch]">
                {report.verdictExplanation}
              </p>

              {report.accessibilityRestricted && report.accessibilityNotice && (
                <div className="mt-3 rounded-sm border border-[#A9B99B] bg-[#EEF1DF] px-3.5 py-2.5 flex items-start gap-2 text-xs text-[#344B38]">
                  <Info className="h-4 w-4 shrink-0 text-[#567254] mt-0.5" aria-hidden="true" />
                  <div>
                    <span className="font-mono text-[11px] font-bold block">
                      {formatAccessibilityLabel(report)}
                    </span>
                    <p className="mt-0.5 leading-relaxed">{report.accessibilityNotice}</p>
                  </div>
                </div>
              )}

              {report.persistenceError && (
                <p role="alert" className="mt-3 rounded-sm border border-[#D6B265] bg-[#FBF5E6] px-3 py-2 font-mono text-[11px] text-[#8A5A14]">
                  Live backend notice: {report.persistenceError}
                </p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <ResultTonePill label={milestones.companyState.label} tone={milestones.companyState.tone} />
                <ResultTonePill label={milestones.listingState.label} tone={milestones.listingState.tone} />
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onStartNew}
            className="btn-sage-primary inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-sm px-5 py-2.5 font-mono text-xs font-bold cursor-pointer whitespace-nowrap self-start"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Start New Assessment</span>
          </button>
        </div>

        {/* Evidence Context Metadata Grid */}
        <dl className="mt-5 grid grid-cols-1 gap-2.5 border-t border-[#DDE2CB] pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-sm border border-[#DDE2CB] bg-[#EEF1DF]/80 px-3.5 py-2.5">
            <dt className="font-mono text-[10px] uppercase tracking-wider text-[#585E53]">
              Company Identity
            </dt>
            <dd className="mt-0.5 font-display text-sm font-bold text-[#344B38] break-words">
              {report.companyName}
            </dd>
          </div>
          <div className="rounded-sm border border-[#DDE2CB] bg-[#EEF1DF]/80 px-3.5 py-2.5">
            <dt className="font-mono text-[10px] uppercase tracking-wider text-[#585E53]">
              Job Role / Requisition ID
            </dt>
            <dd className="mt-0.5 font-mono text-xs font-semibold text-[#344B38] break-words">
              {report.verifiedJobTitle || report.userSubmittedJobTitle || 'Not detected on page'}
              {report.verifiedJobId ? ` • ID: ${report.verifiedJobId}` : ''}
            </dd>
          </div>
          <div className="rounded-sm border border-[#DDE2CB] bg-[#EEF1DF]/80 px-3.5 py-2.5">
            <dt className="font-mono text-[10px] uppercase tracking-wider text-[#585E53]">
              Verified Root Domain
            </dt>
            <dd className="mt-0.5 font-mono text-xs font-bold text-[#344B38] break-all">
              {report.registrableDomain || report.normalizedHostname || 'Unavailable'}
              {report.atsProvider ? ` (${report.atsProvider})` : ''}
            </dd>
          </div>
          <div className="rounded-sm border border-[#DDE2CB] bg-[#EEF1DF]/80 px-3.5 py-2.5">
            <dt className="font-mono text-[10px] uppercase tracking-wider text-[#585E53]">
              Verification Date
            </dt>
            <dd className="mt-0.5 font-mono text-xs font-semibold text-[#344B38]">
              {formatDisplayDate(report.assessedAt)}
            </dd>
          </div>
        </dl>
      </section>

      {/* B. POSITIVE, WARNING & UNCOMPLETED EVIDENCE BREAKDOWN + MULTI-LAYER CHECKS */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg:col-span-6 rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-6 shadow-xs">
          <div className="flex items-center justify-between gap-2 border-b border-[#DDE2CB] pb-3">
            <h2 className="font-display text-base font-bold text-[#344B38]">
              Multi-Layer Security Checks
            </h2>
            <span className="font-mono text-[11px] text-[#585E53]">
              Status: {report.scanStatus}
            </span>
          </div>

          <ul className="mt-3 divide-y divide-[#DDE2CB]">
            {checkedRows.map((row) => (
              <li key={row.id} className="py-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs font-bold text-[#344B38]">
                    {row.check}
                  </span>
                  <ResultTonePill label={row.resultLabel} tone={row.tone} />
                </div>
                <p className="text-xs text-[#585E53] leading-relaxed">
                  {row.explanation}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section className="lg:col-span-6 rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex items-center justify-between gap-2 border-b border-[#DDE2CB] pb-3">
            <h2 className="font-display text-base font-bold text-[#344B38]">
              Evidence Score Breakdown
            </h2>
            <span className="font-mono text-[11px] font-semibold text-[#567254]">
              Net: {report.evidenceBreakdown.netScore}/100 ({report.verificationConfidence})
            </span>
          </div>

          <p className="text-xs text-[#585E53] leading-relaxed">
            {report.evidenceBreakdown.confidenceReason}
          </p>

          {report.evidenceSummary.crossChecks.length > 0 && (
            <div className="space-y-2">
              <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#344B38]">
                Context Cross-Checks
              </h3>
              <ul className="space-y-1.5 text-xs text-[#292D29]">
                {report.evidenceSummary.crossChecks.map((note, idx) => (
                  <li key={idx} className="rounded-sm border border-[#DDE2CB] bg-[#EEF1DF] px-3 py-2 leading-relaxed">
                    {note}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {warningEvidence.length > 0 && (
            <div className="space-y-2">
              <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#99342C]">
                Warnings &amp; Risk Evidence ({warningEvidence.length})
              </h3>
              <ul className="space-y-2">
                {warningEvidence.map((item) => (
                  <li
                    key={item.id}
                    className={`rounded-sm border p-3 flex items-start gap-2.5 ${
                      item.criticalDisqualifier
                        ? 'border-[#E2A29C] bg-[#FCEAE8]'
                        : 'border-[#D6B265] bg-[#FBF5E6]'
                    }`}
                  >
                    {item.criticalDisqualifier ? (
                      <XCircle className="h-4 w-4 shrink-0 text-[#99342C] mt-0.5" aria-hidden="true" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 shrink-0 text-[#8A5A14] mt-0.5" aria-hidden="true" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className={`font-mono text-xs font-bold ${item.criticalDisqualifier ? 'text-[#99342C]' : 'text-[#8A5A14]'}`}>
                          {item.title}
                        </p>
                        <span className="font-mono text-[10px] font-bold text-[#585E53] shrink-0">
                          {item.weight} pts
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#292D29] leading-relaxed">{item.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {positiveEvidence.length > 0 && (
            <div className="space-y-2">
              <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#2F6B3F]">
                Positive Verification Evidence ({positiveEvidence.length})
              </h3>
              <ul className="space-y-2">
                {positiveEvidence.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-sm border border-[#9EC4A2] bg-[#E3EFE4] p-3 flex items-start gap-2.5"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2F6B3F] mt-0.5" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-mono text-xs font-bold text-[#2F6B3F]">{item.title}</p>
                        <span className="font-mono text-[10px] font-bold text-[#2F6B3F] shrink-0">
                          +{item.weight} pts
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#292D29] leading-relaxed">{item.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {missingEvidence.length > 0 && (
            <div className="space-y-2">
              <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#585E53]">
                Checks That Could Not Be Completed ({missingEvidence.length} · 0-pt neutral)
              </h3>
              <ul className="space-y-2">
                {missingEvidence.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] p-3 flex items-start gap-2.5"
                  >
                    <Info className="h-4 w-4 shrink-0 text-[#585E53] mt-0.5" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-xs font-bold text-[#344B38]">{item.title}</p>
                      <p className="mt-0.5 text-xs text-[#585E53] leading-relaxed">{item.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      {/* C. URL PATHS, REDIRECT CHAIN & OFFICIAL DIRECTORY COMPARISON */}
      <section className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-6 space-y-4 shadow-xs">
        <div className="flex items-center gap-2 border-b border-[#DDE2CB] pb-3">
          <Link2 className="h-4 w-4 text-[#567254] shrink-0" aria-hidden="true" />
          <h2 className="font-display text-base font-bold text-[#344B38]">
            Submitted URL, Final Destination &amp; Directory Comparison
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-sm border border-[#C9D0B6] bg-[#EEF1DF]/80 p-4 flex flex-col justify-between gap-3">
            <div className="space-y-2 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#585E53]">
                  Submitted URL
                </span>
                {report.normalizedHostname && (
                  <span className="font-mono text-[10px] text-[#585E53]">
                    Host: <strong className="text-[#344B38]">{report.normalizedHostname}</strong>
                  </span>
                )}
              </div>
              <p className="font-mono text-xs text-[#292D29] break-all select-all">
                {report.submittedUrl || 'None'}
              </p>

              {report.redirectChain.length > 0 && (
                <div className="border-t border-[#DDE2CB] pt-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#585E53] block">
                    Redirect Chain ({report.redirectChain.length} hop{report.redirectChain.length === 1 ? '' : 's'})
                  </span>
                  <ul className="mt-1 space-y-1 font-mono text-[11px] text-[#585E53]">
                    {report.redirectChain.map((hop, idx) => (
                      <li key={idx} className="truncate">
                        {idx + 1}. HTTP {hop.status} → {hop.hostname || hop.url}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {(report.finalDestinationUrl || report.finalApplicationUrl) && (
                <div className="border-t border-[#DDE2CB] pt-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#585E53] block">
                    Final Destination URL
                  </span>
                  <p className="mt-0.5 font-mono text-xs text-[#344B38] break-all select-all">
                    {report.finalApplicationUrl || report.finalDestinationUrl}
                  </p>
                </div>
              )}
            </div>

            <div>
              {canSafelyLinkSubmittedUrl ? (
                <a
                  href={report.finalApplicationUrl || report.submittedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-sm border border-[#A9B99B] bg-[#F7F7EF] px-3 py-1.5 font-mono text-xs font-semibold text-[#344B38] hover:border-[#344B38] transition-colors"
                >
                  <span>
                    {report.classification === 'VERIFIED LEGITIMATE' ||
                    report.classification === 'LIKELY LEGITIMATE'
                      ? 'Open Verified Destination'
                      : 'Open Destination Carefully'}
                  </span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </a>
              ) : isValidHttpUrl(report.submittedUrl) ? (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setManualOpenConfirmed((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#99342C] hover:underline cursor-pointer"
                  >
                    <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {manualOpenConfirmed
                        ? 'Hide unsafe link'
                        : 'Link held back for safety — reveal to open manually'}
                    </span>
                  </button>
                  {manualOpenConfirmed && (
                    <a
                      href={report.submittedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-sm border border-[#E2A29C] bg-[#FCEAE8] px-3 py-1.5 font-mono text-xs font-bold text-[#99342C]"
                    >
                      <span>Proceed at your own risk</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </a>
                  )}
                </div>
              ) : (
                <span className="font-mono text-[11px] text-[#99342C]">
                  Invalid or unsafe URL syntax—cannot open externally.
                </span>
              )}
            </div>
          </div>

          <div className="rounded-sm border border-[#A9B99B] bg-[#E5E8CE] p-4 flex flex-col justify-between gap-3">
            {report.directoryMatch.companyId ? (
              <>
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#344B38]">
                    <Building2 className="h-3.5 w-3.5 text-[#567254] shrink-0" aria-hidden="true" />
                    <span>Official Directory Entry: {report.directoryMatch.companyName}</span>
                  </div>
                  {report.directoryMatch.careersUrl && (
                    <p className="font-mono text-xs font-semibold text-[#2F6B3F] break-all select-all">
                      {report.directoryMatch.careersUrl}
                    </p>
                  )}
                  <p className="text-xs text-[#292D29] leading-relaxed">
                    {report.directoryMatch.note}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    to={(() => {
                      const matched = resolveCompanyParam(ALL_COMPANIES, report.directoryMatch.companyId).company;
                      return matched
                        ? getCompanyPath(matched)
                        : `/companies/${report.directoryMatch.companyId}`;
                    })()}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-sm border border-[#A9B99B] bg-[#F7F7EF] px-3 py-1.5 font-mono text-xs font-bold text-[#344B38] hover:border-[#344B38] transition-colors"
                  >
                    <span>View Official Profile</span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </Link>
                  {report.directoryMatch.careersUrl && isValidHttpUrl(report.directoryMatch.careersUrl) && (
                    <a
                      href={report.directoryMatch.careersUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-sage-primary inline-flex min-h-[36px] items-center gap-1.5 rounded-sm px-3 py-1.5 font-mono text-xs font-bold"
                    >
                      <span>Open Official Career Page</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </>
            ) : (
              <div className="space-y-1.5">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#585E53] block">
                  Official Directory Comparison
                </span>
                <p className="text-xs text-[#292D29] leading-relaxed">
                  {report.directoryMatch.note}
                </p>
                <Link
                  to="/companies"
                  className="mt-1 inline-flex items-center gap-1 font-mono text-xs font-bold text-[#344B38] hover:underline"
                >
                  <span>Browse 743 Verified Companies</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* D. FREE INFRASTRUCTURE SOURCES & RECOMMENDED NEXT STEPS */}
      <section className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DDE2CB] pb-3">
          <h2 className="font-display text-base font-bold text-[#344B38]">
            Evidence Sources Used (Zero-Cost Infrastructure)
          </h2>
          <span className="font-mono text-[11px] text-[#585E53]">
            Resilient native checks &amp; optional free security APIs
          </span>
        </div>
        <ul className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {report.evidenceSources.map((src) => {
            const tone: CheckBadgeTone =
              src.status === 'passed'
                ? 'positive'
                : src.status === 'failed'
                ? 'critical'
                : src.status === 'warning'
                ? 'warning'
                : 'unavailable';
            const statusText =
              src.status === 'passed'
                ? 'Checked'
                : src.status === 'failed'
                ? 'Flagged'
                : src.status === 'warning'
                ? 'Notice'
                : 'Unavailable';
            return (
              <li
                key={src.id}
                className="rounded-sm border border-[#DDE2CB] bg-[#EEF1DF]/80 p-3 flex flex-col justify-between gap-1.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[#344B38]">{src.name}</span>
                  <ResultTonePill label={statusText} tone={tone} />
                </div>
                <p className="text-[11px] text-[#585E53] leading-relaxed">{src.detail}</p>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-6 shadow-xs">
        <h2 className="font-display text-base font-bold text-[#344B38] border-b border-[#DDE2CB] pb-3">
          Recommended Next Steps
        </h2>
        <ul className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 text-xs sm:text-sm text-[#292D29]">
          {report.recommendations.map((step, i) => (
            <li
              key={i}
              className="rounded-sm border border-[#DDE2CB] bg-[#EEF1DF] p-3.5 flex items-start gap-2.5 leading-relaxed"
            >
              <span className="font-mono text-xs font-bold text-[#567254] shrink-0 mt-0.5">
                0{i + 1}.
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* E. ACTIONS & COMMUNITY REPORT */}
      <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-between gap-3 rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={onStartNew}
            className="btn-sage-primary inline-flex min-h-[44px] items-center justify-center gap-2 rounded-sm px-5 py-2.5 font-mono text-xs font-bold cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Start New Assessment</span>
          </button>

          <button
            type="button"
            onClick={() => setReportOpen((prev) => !prev)}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-sm border border-[#A9B99B] bg-[#EEF1DF] px-5 py-2.5 font-mono text-xs font-bold text-[#344B38] hover:border-[#344B38] transition-colors cursor-pointer"
          >
            <Flag className="h-3.5 w-3.5 shrink-0 text-[#8A5A14]" aria-hidden="true" />
            <span>Report Suspicious Opportunity</span>
          </button>
        </div>

        <p className="font-mono text-[11px] text-[#585E53]">
          CareerGuard (Beta) reports evidence-based risk assessments, not guaranteed fraud detection.
        </p>
      </div>

      {reportOpen && (
        <form
          onSubmit={handleReportSubmit}
          className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-6 space-y-4 shadow-xs"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-[#8A5A14] shrink-0" aria-hidden="true" />
            <h3 className="font-display text-base font-bold text-[#344B38]">
              Report Suspicious Opportunity
            </h3>
          </div>
          <p className="text-xs text-[#585E53]">
            Do not enter phone numbers, emails, passwords, OTPs, or personal IDs. Only describe the suspicious pattern and domain.
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cg-report-category" className="block font-mono text-xs font-bold text-[#344B38] mb-1.5">
                Report Category
              </label>
              <SelectDropdown
                id="cg-report-category"
                value={reportCategory}
                onChange={(e) => setReportCategory(e.target.value as ReportCategory)}
                selectClassName="h-11 bg-[#EEF1DF]/60"
              >
                <option value="phishing_impersonation">Domain Impersonation / Fake Website</option>
                <option value="upfront_payment_demand">Upfront Payment / Deposit Demand</option>
                <option value="credential_harvesting">OTP, Password, or Card Harvesting</option>
                <option value="broken_or_suspicious_redirect">Broken Link / Suspicious Redirect</option>
                <option value="other">Other</option>
              </SelectDropdown>
            </div>
          </div>

          <div>
            <label htmlFor="cg-report-desc" className="block font-mono text-xs font-bold text-[#344B38] mb-1.5">
              Summary of Warning Signs
            </label>
            <textarea
              id="cg-report-desc"
              rows={3}
              maxLength={1500}
              required
              value={reportNote}
              onChange={(e) => setReportNote(e.target.value)}
              placeholder="e.g., Recruiter emailed from a lookalike domain asking for ₹2,000 onboarding security fee..."
              className="w-full rounded-sm border border-[#C9D0B6] bg-[#EEF1DF]/60 p-3 font-mono text-xs text-[#292D29] placeholder-[#777D72] focus:border-[#344B38] focus:bg-[#F7F7EF] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={reportSubmitting}
              className="btn-sage-primary inline-flex min-h-[40px] items-center gap-2 rounded-sm px-4 py-2 font-mono text-xs font-bold disabled:opacity-60 cursor-pointer"
            >
              {reportSubmitting ? 'Saving Report...' : 'Submit Community Report'}
            </button>

            {reportFeedback && (
              <span
                role="status"
                className={`font-mono text-xs ${reportFeedback.ok ? 'text-[#2F6B3F]' : 'text-[#99342C]'}`}
              >
                {reportFeedback.text}
              </span>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
