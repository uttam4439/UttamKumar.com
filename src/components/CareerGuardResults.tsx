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
import { submitCareerGuardReport } from '../services/careerGuardService';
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

function buildWhatWeCheckedRows(report: CareerGuardAssessmentReport): StructuredCheckRow[] {
  const byId = new Map<string, TechnicalCheckItem>();
  for (const item of report.technicalChecks) {
    byId.set(item.id, item);
  }

  const urlSyntax = byId.get('url_syntax');
  const redirectCheck = byId.get('redirect_check');
  const httpsCheck = byId.get('https_check');
  const lookalikeCheck = byId.get('lookalike_domain');
  const punycodeCheck = byId.get('punycode_check');
  const subdomainCheck = byId.get('suspicious_subdomain');
  const directoryCheck = byId.get('directory_match');
  const officialSiteCheck = byId.get('official_site_compare');
  const postingCheck = byId.get('official_posting_confirmation');
  const reputationCheck = byId.get('reputation_check');
  const shortenerCheck = byId.get('url_shortener');
  const thirdPartyCheck = byId.get('third_party_form');
  const unusualParamsCheck = byId.get('unusual_params');

  // 1. URL format
  const urlFormatRow: StructuredCheckRow = {
    id: 'url-format',
    check: 'URL format',
    resultLabel: urlSyntax?.status === 'passed' ? 'Valid' : 'Warning',
    tone: urlSyntax?.status === 'passed' ? 'positive' : 'critical',
    explanation:
      urlSyntax?.detail || 'Submitted web address syntax could not be validated cleanly.',
  };

  // 2. Website availability
  let availLabel = 'Unavailable';
  let availTone: CheckBadgeTone = 'unavailable';
  if (redirectCheck?.status === 'passed') {
    availLabel = 'Reachable';
    availTone = 'positive';
  } else if (redirectCheck?.status === 'failed' || redirectCheck?.status === 'warning') {
    availLabel = 'Unreachable';
    availTone = redirectCheck.status === 'failed' ? 'critical' : 'warning';
  }
  const websiteAvailRow: StructuredCheckRow = {
    id: 'website-availability',
    check: 'Website availability',
    resultLabel: availLabel,
    tone: availTone,
    explanation:
      redirectCheck?.detail ||
      'Live reachability check could not be completed—availability remains unverified.',
  };

  // 3. Domain identity
  const hasDomainFailure =
    punycodeCheck?.status === 'failed' ||
    lookalikeCheck?.status === 'failed' ||
    officialSiteCheck?.status === 'failed' ||
    directoryCheck?.status === 'failed';
  const hasDomainMatch =
    directoryCheck?.status === 'passed' || officialSiteCheck?.status === 'passed';

  let domainLabel = 'Unknown';
  let domainTone: CheckBadgeTone = 'warning';
  let domainExplanation =
    directoryCheck?.detail ||
    'Submitted domain did not match a known corporate careers portal in our directory.';

  if (hasDomainFailure) {
    domainLabel = 'Mismatch';
    domainTone = 'critical';
    domainExplanation =
      punycodeCheck?.detail ||
      (lookalikeCheck?.status === 'failed' ? lookalikeCheck.detail : undefined) ||
      (officialSiteCheck?.status === 'failed' ? officialSiteCheck.detail : undefined) ||
      directoryCheck?.detail ||
      'Submitted domain does not match the organization’s official website.';
  } else if (hasDomainMatch && subdomainCheck?.status !== 'warning') {
    domainLabel = 'Matched';
    domainTone = 'positive';
    domainExplanation =
      (directoryCheck?.status === 'passed' ? directoryCheck.detail : officialSiteCheck?.detail) ||
      'Domain matched official employer records.';
  } else if (subdomainCheck?.status === 'warning') {
    domainLabel = 'Unknown';
    domainTone = 'warning';
    domainExplanation = subdomainCheck.detail;
  }

  const domainIdentityRow: StructuredCheckRow = {
    id: 'domain-identity',
    check: 'Domain identity',
    resultLabel: domainLabel,
    tone: domainTone,
    explanation: domainExplanation,
  };

  // 4. HTTPS security
  const httpsSecure = httpsCheck?.status === 'passed';
  const httpsRow: StructuredCheckRow = {
    id: 'https-security',
    check: 'HTTPS security',
    resultLabel: httpsSecure ? 'Secure' : 'Not detected',
    tone: httpsSecure ? 'positive' : 'warning',
    explanation: httpsSecure
      ? 'Connection uses HTTPS encryption (HTTPS protects data in transit, though scam sites can also use HTTPS).'
      : httpsCheck?.detail || 'HTTPS encryption was not detected on this address.',
  };

  // 5. Official company connection
  const companyConfirmed = postingCheck?.status === 'passed';
  const officialConnectionRow: StructuredCheckRow = {
    id: 'official-company-connection',
    check: 'Official company connection',
    resultLabel: companyConfirmed ? 'Confirmed' : 'Not confirmed',
    tone: companyConfirmed ? 'positive' : 'warning',
    explanation:
      postingCheck?.detail ||
      'We could not independently confirm that this specific opening is published on the employer’s official careers page.',
  };

  // 6. Suspicious URL indicators
  const indicatorIssues = [
    reputationCheck,
    shortenerCheck,
    thirdPartyCheck,
    unusualParamsCheck,
    punycodeCheck,
    lookalikeCheck,
    subdomainCheck,
  ].filter((c): c is TechnicalCheckItem => Boolean(c && (c.status === 'failed' || c.status === 'warning')));

  let indicatorsLabel = 'Unavailable';
  let indicatorsTone: CheckBadgeTone = 'unavailable';
  let indicatorsExplanation =
    reputationCheck?.detail ||
    'No obvious lookalike pattern was found locally, though live threat-intelligence checks were unavailable.';

  if (indicatorIssues.length > 0) {
    indicatorsLabel = 'Detected';
    indicatorsTone = indicatorIssues.some((i) => i.status === 'failed') ? 'critical' : 'warning';
    indicatorsExplanation = indicatorIssues.map((i) => i.detail).join(' ');
  } else if (reputationCheck?.status === 'passed') {
    indicatorsLabel = 'Not detected';
    indicatorsTone = 'positive';
    indicatorsExplanation =
      'No URL shorteners, lookalike tricks, unusual redirect tokens, or known threat flags were detected.';
  }

  const suspiciousIndicatorsRow: StructuredCheckRow = {
    id: 'suspicious-url-indicators',
    check: 'Suspicious URL indicators',
    resultLabel: indicatorsLabel,
    tone: indicatorsTone,
    explanation: indicatorsExplanation,
  };

  return [
    urlFormatRow,
    websiteAvailRow,
    domainIdentityRow,
    httpsRow,
    officialConnectionRow,
    suspiciousIndicatorsRow,
  ];
}

function ResultTonePill({ label, tone }: { label: string; tone: CheckBadgeTone }) {
  if (tone === 'positive') {
    return (
      <span className="inline-flex items-center gap-1 rounded-sm border border-[#9EC4A2] bg-[#E3EFE4] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#2F6B3F] shrink-0">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  if (tone === 'critical') {
    return (
      <span className="inline-flex items-center gap-1 rounded-sm border border-[#E2A29C] bg-[#FCEAE8] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#99342C] shrink-0">
        <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  if (tone === 'warning') {
    return (
      <span className="inline-flex items-center gap-1 rounded-sm border border-[#D6B265] bg-[#FBF5E6] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#8A5A14] shrink-0">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#585E53] shrink-0">
      <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function CareerGuardResults({ report, onStartNew }: CareerGuardResultsProps) {
  const [reportOpen, setReportOpen] = useState(false);
  const [manualOpenConfirmed, setManualOpenConfirmed] = useState(false);
  const [reportCategory, setReportCategory] = useState<ReportCategory>('phishing_impersonation');
  const [reportNote, setReportNote] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportFeedback, setReportFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const hasMediumWarnings =
    report.questionnaireFindings.some((f) => f.severity === 'medium') ||
    report.technicalChecks.some((c) => c.status === 'warning');

  // Determine exact main verdict & plain-English Risk Level
  const verdict = useMemo(() => {
    if (report.classification === 'Lower Risk – Verified Source') {
      return {
        statusTitle: 'Verified source',
        riskLevel: 'Low',
        accentBar: 'border-l-[#344B38]',
        badge: 'border-[#9EC4A2] bg-[#E3EFE4] text-[#2F6B3F]',
        text: 'text-[#2F6B3F]',
        Icon: ShieldCheck,
        summary:
          'The URL matches a verified employer domain through available checks and no scam indicators appeared in your answers. Remember: automated domain checks cannot prove a job offer is 100% genuine—confirm the role directly on the company portal.',
      };
    }

    if (report.classification === 'High Risk – Suspicious Activity') {
      return {
        statusTitle: 'Suspicious source',
        riskLevel: 'High',
        accentBar: 'border-l-[#99342C]',
        badge: 'border-[#E2A29C] bg-[#FCEAE8] text-[#99342C]',
        text: 'text-[#99342C]',
        Icon: ShieldAlert,
        summary:
          'One or more significant warning signs were detected across your recruitment answers or URL inspection. Pause before replying, sharing sensitive documents, or transferring any money.',
      };
    }

    const isStrictlyInconclusive =
      !hasMediumWarnings && report.unavailableChecks.length > 0 && report.scanStatus !== 'completed';

    return {
      statusTitle: 'Unable to verify',
      riskLevel: isStrictlyInconclusive ? 'Inconclusive' : 'Medium',
      accentBar: 'border-l-[#8A5A14]',
      badge: 'border-[#D6B265] bg-[#FBF5E6] text-[#8A5A14]',
      text: 'text-[#8A5A14]',
      Icon: AlertTriangle,
      summary: isStrictlyInconclusive
        ? 'Live server checks were unavailable or timed out, and there is not enough verified evidence to confirm whether this source is safe or risky. Do not assume an unverified URL is legitimate.'
        : 'Important details remain unconfirmed or rely on an unverified channel (such as a third-party form, personal email, or unconfirmed careers listing). Verify independently before applying.',
    };
  }, [report.classification, report.unavailableChecks.length, report.scanStatus, hasMediumWarnings]);

  const VerdictIcon = verdict.Icon;
  const checkedRows = useMemo(() => buildWhatWeCheckedRows(report), [report]);

  // Categorize "Why this result?" into clearly separated human-readable groups
  const criticalRedFlags = [
    ...report.questionnaireFindings
      .filter((f) => f.severity === 'high')
      .map((f) => ({ id: f.id, title: f.title, detail: f.detail })),
    ...report.technicalChecks
      .filter((c) => c.status === 'failed')
      .map((c) => ({ id: c.id, title: c.label, detail: c.detail })),
  ];

  const warningSigns = [
    ...report.questionnaireFindings
      .filter((f) => f.severity === 'medium')
      .map((f) => ({ id: f.id, title: f.title, detail: f.detail })),
    ...report.technicalChecks
      .filter((c) => c.status === 'warning')
      .map((c) => ({ id: c.id, title: c.label, detail: c.detail })),
  ];

  const positiveSignals = [
    ...report.technicalChecks
      .filter((c) => c.status === 'passed')
      .map((c) => ({ id: c.id, title: c.label, detail: c.detail })),
    ...report.questionnaireFindings
      .filter((f) => f.severity === 'info')
      .map((f) => ({ id: f.id, title: f.title, detail: f.detail })),
  ];

  const unverifiedItems = report.technicalChecks
    .filter((c) => c.status === 'unavailable')
    .map((c) => ({ id: c.id, title: c.label, detail: c.detail }));

  const canSafelyLinkSubmittedUrl =
    isValidHttpUrl(report.submittedUrl) && report.classification !== 'High Risk – Suspicious Activity';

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
      evidenceReference: report.registrableDomain || report.submittedUrl,
    });
    setReportSubmitting(false);
    setReportFeedback({ ok: res.success, text: res.message });
    if (res.success) {
      setReportNote('');
    }
  };

  return (
    <div className="space-y-6">
      {/* A & B. MAIN VERDICT SECTION & RISK SUMMARY */}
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
                  Risk Level: {verdict.riskLevel}
                </span>
                <span className="inline-flex items-center rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-2.5 py-0.5 font-mono text-[11px] text-[#344B38]">
                  {report.passedChecks.length} verified • {criticalRedFlags.length + warningSigns.length} warning{criticalRedFlags.length + warningSigns.length === 1 ? '' : 's'}
                </span>
              </div>

              <h1 className={`mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight ${verdict.text}`}>
                {verdict.statusTitle}
              </h1>

              <p className="mt-2 text-xs sm:text-sm text-[#292D29] leading-relaxed max-w-[68ch]">
                {verdict.summary}
              </p>

              {report.persistenceError && (
                <p role="alert" className="mt-3 rounded-sm border border-[#D6B265] bg-[#FBF5E6] px-3 py-2 font-mono text-[11px] text-[#8A5A14]">
                  Live backend notice: {report.persistenceError}
                </p>
              )}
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

        {/* Summary Context Pills */}
        <dl className="mt-5 grid grid-cols-1 gap-2.5 border-t border-[#DDE2CB] pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-sm border border-[#DDE2CB] bg-[#EEF1DF]/80 px-3.5 py-2.5">
            <dt className="font-mono text-[10px] uppercase tracking-wider text-[#585E53]">
              Company
            </dt>
            <dd className="mt-0.5 font-display text-sm font-bold text-[#344B38] break-words">
              {report.companyName}
            </dd>
          </div>
          <div className="rounded-sm border border-[#DDE2CB] bg-[#EEF1DF]/80 px-3.5 py-2.5">
            <dt className="font-mono text-[10px] uppercase tracking-wider text-[#585E53]">
              Opportunity
            </dt>
            <dd className="mt-0.5 font-mono text-xs font-semibold text-[#344B38]">
              {report.opportunityType}
            </dd>
          </div>
          <div className="rounded-sm border border-[#DDE2CB] bg-[#EEF1DF]/80 px-3.5 py-2.5">
            <dt className="font-mono text-[10px] uppercase tracking-wider text-[#585E53]">
              Submitted Domain
            </dt>
            <dd className="mt-0.5 font-mono text-xs font-bold text-[#344B38] break-all">
              {report.registrableDomain || report.normalizedHostname || 'Unavailable'}
            </dd>
          </div>
          <div className="rounded-sm border border-[#DDE2CB] bg-[#EEF1DF]/80 px-3.5 py-2.5">
            <dt className="font-mono text-[10px] uppercase tracking-wider text-[#585E53]">
              Assessment Date
            </dt>
            <dd className="mt-0.5 font-mono text-xs font-semibold text-[#344B38]">
              {formatDisplayDate(report.assessedAt)}
            </dd>
          </div>
        </dl>
      </section>

      {/* C. WHAT WE CHECKED & D. WHY THIS RESULT */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* C. What We Checked */}
        <section className="lg:col-span-6 rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-6 shadow-xs">
          <div className="flex items-center justify-between gap-2 border-b border-[#DDE2CB] pb-3">
            <h2 className="font-display text-base font-bold text-[#344B38]">
              What We Checked
            </h2>
            <span className="font-mono text-[11px] text-[#585E53]">
              Scan status: {report.scanStatus}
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

        {/* D. Why This Result? */}
        <section className="lg:col-span-6 rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-6 space-y-4 shadow-xs">
          <h2 className="font-display text-base font-bold text-[#344B38] border-b border-[#DDE2CB] pb-3">
            Why This Result?
          </h2>

          {/* Critical Red Flags */}
          {criticalRedFlags.length > 0 && (
            <div className="space-y-2">
              <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#99342C]">
                Critical Red Flags ({criticalRedFlags.length})
              </h3>
              <ul className="space-y-2">
                {criticalRedFlags.map((item) => (
                  <li
                    key={`crit-${item.id}`}
                    className="rounded-sm border border-[#E2A29C] bg-[#FCEAE8] p-3 flex items-start gap-2.5"
                  >
                    <XCircle className="h-4 w-4 shrink-0 text-[#99342C] mt-0.5" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-bold text-[#99342C]">{item.title}</p>
                      <p className="mt-0.5 text-xs text-[#292D29] leading-relaxed">{item.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Warning Signs */}
          {warningSigns.length > 0 && (
            <div className="space-y-2">
              <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#8A5A14]">
                Warning Signs ({warningSigns.length})
              </h3>
              <ul className="space-y-2">
                {warningSigns.map((item) => (
                  <li
                    key={`warn-${item.id}`}
                    className="rounded-sm border border-[#D6B265] bg-[#FBF5E6] p-3 flex items-start gap-2.5"
                  >
                    <AlertTriangle className="h-4 w-4 shrink-0 text-[#8A5A14] mt-0.5" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-bold text-[#8A5A14]">{item.title}</p>
                      <p className="mt-0.5 text-xs text-[#292D29] leading-relaxed">{item.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Positive Signals */}
          {positiveSignals.length > 0 && (
            <div className="space-y-2">
              <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#2F6B3F]">
                Positive Signals ({positiveSignals.length})
              </h3>
              <ul className="space-y-2">
                {positiveSignals.map((item) => (
                  <li
                    key={`pos-${item.id}`}
                    className="rounded-sm border border-[#9EC4A2] bg-[#E3EFE4] p-3 flex items-start gap-2.5"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2F6B3F] mt-0.5" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-bold text-[#2F6B3F]">{item.title}</p>
                      <p className="mt-0.5 text-xs text-[#292D29] leading-relaxed">{item.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Unverified Information */}
          {unverifiedItems.length > 0 && (
            <div className="space-y-2">
              <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#585E53]">
                Unverified Information ({unverifiedItems.length})
              </h3>
              <ul className="space-y-2">
                {unverifiedItems.map((item) => (
                  <li
                    key={`unv-${item.id}`}
                    className="rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] p-3 flex items-start gap-2.5"
                  >
                    <Info className="h-4 w-4 shrink-0 text-[#585E53] mt-0.5" aria-hidden="true" />
                    <div className="min-w-0">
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

      {/* E. RECOMMENDED NEXT STEPS */}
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

      {/* F. URL DETAILS (Submitted URL vs Independently Verified Official URL) */}
      <section className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-6 space-y-4 shadow-xs">
        <div className="flex items-center gap-2 border-b border-[#DDE2CB] pb-3">
          <Link2 className="h-4 w-4 text-[#567254] shrink-0" aria-hidden="true" />
          <h2 className="font-display text-base font-bold text-[#344B38]">
            URL Details
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Submitted URL */}
          <div className="rounded-sm border border-[#C9D0B6] bg-[#EEF1DF]/80 p-4 flex flex-col justify-between gap-3">
            <div className="space-y-1.5 min-w-0">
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
              {report.finalDestinationUrl && report.finalDestinationUrl !== report.submittedUrl && (
                <p className="font-mono text-[11px] text-[#8A5A14] break-all">
                  Resolved destination: {report.finalDestinationUrl}
                </p>
              )}
            </div>

            <div>
              {canSafelyLinkSubmittedUrl ? (
                <a
                  href={report.submittedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-sm border border-[#A9B99B] bg-[#F7F7EF] px-3 py-1.5 font-mono text-xs font-semibold text-[#344B38] hover:border-[#344B38] transition-colors"
                >
                  <span>
                    {report.classification === 'Lower Risk – Verified Source'
                      ? 'Open Submitted URL'
                      : 'Open Submitted URL (Unverified)'}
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

          {/* Independently Verified Official Company Entry */}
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
                    to={`/companies/${report.directoryMatch.companyId}`}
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

      {/* ACTIONS & REPORT SUSPICIOUS OPPORTUNITY */}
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
          CareerGuard (Beta) reports risk assessments, not guaranteed fraud detection.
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
              placeholder="Describe the suspicious pattern without personal information..."
              className="w-full rounded-sm border border-[#C9D0B6] bg-[#EEF1DF]/60 p-3 font-mono text-xs text-[#292D29] placeholder-[#777D72] focus:border-[#344B38] focus:bg-[#F7F7EF] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={reportSubmitting}
              className="btn-sage-primary inline-flex min-h-[44px] items-center justify-center rounded-sm px-5 py-2.5 font-mono text-xs font-bold disabled:opacity-60 cursor-pointer"
            >
              {reportSubmitting ? 'Submitting...' : 'Submit Report'}
            </button>
            {reportFeedback && (
              <span
                role={reportFeedback.ok ? 'status' : 'alert'}
                className={`font-mono text-xs font-semibold ${reportFeedback.ok ? 'text-[#2F6B3F]' : 'text-[#99342C]'}`}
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
