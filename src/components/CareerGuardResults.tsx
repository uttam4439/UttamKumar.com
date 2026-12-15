import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Flag,
  HelpCircle,
  Link2,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { CareerGuardAssessmentReport, CheckStatus, ReportCategory } from '../types/careerGuard';
import { submitCareerGuardReport } from '../services/careerGuardService';
import { formatDisplayDate } from '../utils/jobValidation';
import { SelectDropdown } from './SelectDropdown';

interface CareerGuardResultsProps {
  report: CareerGuardAssessmentReport;
  onStartNew: () => void;
}

function StatusPill({ status }: { status: CheckStatus }) {
  if (status === 'passed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-sm border border-[#9EC4A2] bg-[#E3EFE4] px-2 py-0.5 font-mono text-[10px] font-bold text-[#2F6B3F] shrink-0">
        <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>Passed</span>
      </span>
    );
  }
  if (status === 'failed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-sm border border-[#E2A29C] bg-[#FCEAE8] px-2 py-0.5 font-mono text-[10px] font-bold text-[#99342C] shrink-0">
        <XCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>Failed</span>
      </span>
    );
  }
  if (status === 'warning') {
    return (
      <span className="inline-flex items-center gap-1 rounded-sm border border-[#D6B265] bg-[#FBF5E6] px-2 py-0.5 font-mono text-[10px] font-bold text-[#8A5A14] shrink-0">
        <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>Inconclusive</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#585E53] shrink-0">
      <HelpCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>Unavailable</span>
    </span>
  );
}

export function CareerGuardResults({ report, onStartNew }: CareerGuardResultsProps) {
  const [reportOpen, setReportOpen] = useState(false);
  const [reportCategory, setReportCategory] = useState<ReportCategory>('phishing_impersonation');
  const [reportNote, setReportNote] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportFeedback, setReportFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const tone =
    report.classification === 'Lower Risk – Verified Source'
      ? {
          border: 'border-[#789575]',
          accentBar: 'border-l-[#344B38]',
          badge: 'border-[#9EC4A2] bg-[#E3EFE4] text-[#2F6B3F]',
          text: 'text-[#2F6B3F]',
          label: 'Verified Source',
          Icon: ShieldCheck,
        }
      : report.classification === 'High Risk – Suspicious Activity'
      ? {
          border: 'border-[#E2A29C]',
          accentBar: 'border-l-[#99342C]',
          badge: 'border-[#E2A29C] bg-[#FCEAE8] text-[#99342C]',
          text: 'text-[#99342C]',
          label: 'High Risk Detected',
          Icon: ShieldAlert,
        }
      : {
          border: 'border-[#D6B265]',
          accentBar: 'border-l-[#8A5A14]',
          badge: 'border-[#D6B265] bg-[#FBF5E6] text-[#8A5A14]',
          text: 'text-[#8A5A14]',
          label: 'Verification Needed',
          Icon: AlertTriangle,
        };

  const ClassificationIcon = tone.Icon;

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
      {/* A. OVERALL ASSESSMENT */}
      <section
        aria-live="polite"
        className={`rounded-md border border-[#C9D0B6] border-l-4 ${tone.accentBar} bg-[#F7F7EF] p-5 sm:p-7 shadow-xs`}
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] ${tone.text}`}>
              <ClassificationIcon className="h-5 w-5 shrink-0" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] uppercase tracking-wider text-[#585E53]">
                  Overall Assessment
                </span>
                <span className={`inline-flex items-center rounded-sm border px-2 py-0.5 font-mono text-[10px] font-bold ${tone.badge}`}>
                  {tone.label}
                </span>
                <span className="inline-flex items-center rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-2 py-0.5 font-mono text-[10px] text-[#344B38]">
                  Scan Status: {report.scanStatus}
                </span>
              </div>
              <h1 className={`mt-1.5 font-display text-xl sm:text-3xl font-bold tracking-tight ${tone.text}`}>
                {report.classification}
              </h1>
              <p className="mt-2 text-xs sm:text-sm text-[#585E53] leading-relaxed max-w-[68ch]">
                {report.classification === 'Lower Risk – Verified Source'
                  ? 'Submitted link matches an official verified employer domain, live server checks passed, and no warning signs were found in your assessment.'
                  : report.classification === 'High Risk – Suspicious Activity'
                  ? 'Strong indicators of phishing, impersonation, upfront fees, or credential requests were found. Avoid sharing sensitive data or making any payment.'
                  : 'Available signals are incomplete, unverified, or rely on a third-party form or unavailable live check. Confirm the posting directly on the company’s official website.'}
              </p>
              {report.persistenceError && (
                <p role="alert" className="mt-2.5 rounded-sm border border-[#D6B265] bg-[#FBF5E6] px-3 py-2 font-mono text-[11px] text-[#8A5A14]">
                  Backend verification notice: {report.persistenceError}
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
      </section>

      {/* B. ASSESSMENT SUMMARY */}
      <section className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-6 shadow-xs">
        <div className="flex items-center gap-2 border-b border-[#DDE2CB] pb-3">
          <Building2 className="h-4 w-4 text-[#567254] shrink-0" aria-hidden="true" />
          <h2 className="font-display text-base font-bold text-[#344B38]">
            Assessment Summary
          </h2>
        </div>

        <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-sm border border-[#DDE2CB] bg-[#EEF1DF] p-3.5">
            <dt className="font-mono text-[10px] uppercase tracking-wider text-[#585E53]">
              Company Name
            </dt>
            <dd className="mt-1 font-display text-sm font-bold text-[#344B38] break-words">
              {report.companyName}
            </dd>
          </div>

          <div className="rounded-sm border border-[#DDE2CB] bg-[#EEF1DF] p-3.5">
            <dt className="font-mono text-[10px] uppercase tracking-wider text-[#585E53]">
              Opportunity Type
            </dt>
            <dd className="mt-1 font-mono text-xs font-semibold text-[#344B38]">
              {report.opportunityType}
            </dd>
          </div>

          <div className="rounded-sm border border-[#DDE2CB] bg-[#EEF1DF] p-3.5">
            <dt className="font-mono text-[10px] uppercase tracking-wider text-[#585E53]">
              Submitted Domain
            </dt>
            <dd className="mt-1 font-mono text-xs font-bold text-[#344B38] break-all">
              {report.registrableDomain || report.normalizedHostname || 'Unavailable'}
            </dd>
          </div>

          <div className="rounded-sm border border-[#DDE2CB] bg-[#EEF1DF] p-3.5">
            <dt className="font-mono text-[10px] uppercase tracking-wider text-[#585E53]">
              Assessment Date
            </dt>
            <dd className="mt-1 font-mono text-xs font-semibold text-[#344B38]">
              {formatDisplayDate(report.assessedAt)}
            </dd>
          </div>

          <div className="rounded-sm border border-[#DDE2CB] bg-[#EEF1DF] p-3.5">
            <dt className="font-mono text-[10px] uppercase tracking-wider text-[#585E53]">
              Classification
            </dt>
            <dd className={`mt-1 font-mono text-xs font-bold ${tone.text}`}>
              {tone.label}
            </dd>
          </div>
        </dl>

        {/* Safe Non-Clickable Submitted URL + Official Directory Match */}
        <div className="mt-4 rounded-sm border border-[#DDE2CB] bg-[#EEF1DF] p-3.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#585E53]">
              <Link2 className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Submitted URL (Plain Text Only — Not Auto-Opened)</span>
            </span>
            {report.normalizedHostname && (
              <span className="font-mono text-[11px] text-[#585E53]">
                Host: <strong className="text-[#344B38]">{report.normalizedHostname}</strong>
              </span>
            )}
          </div>
          <p className="font-mono text-xs text-[#292D29] break-all select-all">
            {report.submittedUrl || 'None'}
          </p>
          {report.finalDestinationUrl && report.finalDestinationUrl !== report.submittedUrl && (
            <p className="font-mono text-[11px] text-[#8A5A14] break-all">
              Resolved redirect target: {report.finalDestinationUrl}
            </p>
          )}
        </div>

        {report.directoryMatch.companyId && (
          <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-sm border border-[#A9B99B] bg-[#E5E8CE] p-3.5">
            <div className="text-xs text-[#292D29] leading-relaxed">
              <strong className="font-mono text-[#344B38] block">
                {report.directoryMatch.matched
                  ? `Official Directory Match: ${report.directoryMatch.companyName}`
                  : `Compare With Official Employer: ${report.directoryMatch.companyName}`}
              </strong>
              <span>{report.directoryMatch.note}</span>
            </div>
            <Link
              to={`/companies/${report.directoryMatch.companyId}`}
              className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-sm border border-[#A9B99B] bg-[#F7F7EF] px-4 py-2 font-mono text-xs font-bold text-[#344B38] hover:border-[#344B38] transition-colors whitespace-nowrap"
            >
              <span>Open Official Entry</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        )}
      </section>

      {/* C. FINDINGS: KEY REASONS, PROCESS EVIDENCE & TECHNICAL CHECKS */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Technical Checks List (7 cols) */}
        <section className="lg:col-span-7 rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DDE2CB] pb-3">
            <h2 className="font-display text-base font-bold text-[#344B38]">
              URL &amp; Domain Verification Checks
            </h2>
            <span className="font-mono text-[11px] text-[#585E53]">
              {report.passedChecks.length} passed • {report.failedOrWarningChecks.length} flagged • {report.unavailableChecks.length} unavailable
            </span>
          </div>

          <ul className="mt-4 divide-y divide-[#DDE2CB] border-y border-[#DDE2CB]">
            {report.technicalChecks.map((check) => (
              <li key={check.id} className="py-3.5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[#344B38]">
                    {check.label}
                  </span>
                  <StatusPill status={check.status} />
                </div>
                <p className="text-xs text-[#585E53] leading-relaxed">
                  {check.detail}
                </p>
              </li>
            ))}
          </ul>
        </section>

        {/* Questionnaire Signals & Reasons (5 cols) */}
        <section className="lg:col-span-5 rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-6 space-y-5 shadow-xs">
          <div>
            <h2 className="font-display text-base font-bold text-[#344B38] border-b border-[#DDE2CB] pb-3">
              Process Warning Signs ({report.questionnaireFindings.length})
            </h2>

            {report.questionnaireFindings.length === 0 ? (
              <p className="mt-4 text-xs text-[#585E53] flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2F6B3F]" aria-hidden="true" />
                <span>No recruitment warning signs reported from your answers.</span>
              </p>
            ) : (
              <ul className="mt-4 space-y-2.5">
                {report.questionnaireFindings.map((finding) => (
                  <li
                    key={finding.id}
                    className={`rounded-sm border p-3 ${
                      finding.severity === 'high'
                        ? 'border-[#E2A29C] bg-[#FCEAE8]'
                        : 'border-[#D6B265] bg-[#FBF5E6]'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {finding.severity === 'high' ? (
                        <XCircle className="h-4 w-4 shrink-0 text-[#99342C] mt-0.5" aria-hidden="true" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 shrink-0 text-[#8A5A14] mt-0.5" aria-hidden="true" />
                      )}
                      <div>
                        <p className="font-mono text-xs font-bold text-[#344B38]">{finding.title}</p>
                        <p className="mt-1 text-xs text-[#292D29] leading-relaxed">{finding.detail}</p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border-t border-[#DDE2CB] pt-4">
            <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-[#585E53] mb-2.5">
              Summary Reasoning
            </h3>
            <ul className="space-y-2 text-xs text-[#292D29] leading-relaxed">
              {report.reasons.map((reason, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="font-mono font-bold text-[#567254] shrink-0">•</span>
                  <span>{reason}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      {/* D. RECOMMENDED ACTIONS */}
      <section className="rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-6 shadow-xs">
        <h2 className="font-display text-base font-bold text-[#344B38] border-b border-[#DDE2CB] pb-3">
          Recommended Actions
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

      {/* E. FOOTER ACTIONS & COMMUNITY REPORT */}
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
          CareerGuard reports risk assessments, not guaranteed fraud detection.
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
