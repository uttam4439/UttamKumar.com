import { useState } from 'react';
import { Bug, CheckCircle2, Database, Play, RefreshCw, Trash2, XCircle } from 'lucide-react';
import {
  clearCareerGuardClientState,
  fetchCareerGuardHealth,
  getLastAssessmentReceipt,
  retrieveCareerGuardAssessment,
  runCareerGuardVerification,
  type CareerGuardHealthResult,
  type RetrievedAssessmentPayload,
} from '../services/careerGuardService';
import { getQueryCacheTtlMs, getSupabaseStatus } from '../services/supabaseClient';
import type { CareerGuardAnswers, CareerGuardAssessmentReport } from '../types/careerGuard';

interface CareerGuardDevPanelProps {
  currentReport: CareerGuardAssessmentReport | null;
  onLoadReport: (report: CareerGuardAssessmentReport, answers: CareerGuardAnswers) => void;
  onCleared: () => void;
}

const CONTROLLED_PRESETS: Array<{ label: string; answers: CareerGuardAnswers }> = [
  {
    label: 'Official Portal (TCS)',
    answers: {
      opportunityType: 'Full-time job',
      companyName: 'Tata Consultancy Services (TCS)',
      discoverySource: 'Official company website',
      contactChannel: 'Official company email',
      emailDomainMatchesOfficial: 'Yes',
      listedOnOfficialSite: 'Yes',
      recruitmentProcess: 'Multiple interview rounds',
      promisedGuaranteedOrHighSalary: 'No',
      pressuredImmediateAcceptance: 'No',
      paymentRequested: 'No payment requested',
      requestedDocuments: ['Resume'],
      sensitiveInfoBeforeVerification: 'No',
      submittedUrl: 'https://www.tcs.com/careers/india',
    },
  },
  {
    label: 'Google Form + Reg Fee (Infosys)',
    answers: {
      opportunityType: 'Internship',
      companyName: 'Infosys',
      discoverySource: 'WhatsApp',
      contactChannel: 'Personal Gmail or Outlook address',
      emailDomainMatchesOfficial: 'No',
      listedOnOfficialSite: 'No',
      recruitmentProcess: 'Selection through a Google Form',
      googleFormOnOfficialSite: 'No',
      promisedGuaranteedOrHighSalary: 'Yes',
      pressuredImmediateAcceptance: 'Yes',
      paymentRequested: 'Registration fee',
      paymentViaPersonalAccount: 'Yes',
      requestedDocuments: ['Resume', 'OTP or UPI PIN'],
      sensitiveInfoBeforeVerification: 'Yes',
      submittedUrl: 'https://docs.google.com/forms/d/e/1FAIpQLSdExample/viewform',
    },
  },
  {
    label: 'SafeBrowsing Test Threat URL',
    answers: {
      opportunityType: 'Work from home',
      companyName: 'Unknown Test',
      discoverySource: 'Telegram',
      contactChannel: 'Telegram',
      listedOnOfficialSite: "I haven't checked",
      recruitmentProcess: 'Direct selection without an interview',
      paymentRequested: 'Security deposit',
      paymentViaPersonalAccount: 'Yes',
      requestedDocuments: ['Bank account details'],
      submittedUrl: 'https://testsafebrowsing.appspot.com/s/phishing.html',
    },
  },
];

export default function CareerGuardDevPanel({
  currentReport,
  onLoadReport,
  onCleared,
}: CareerGuardDevPanelProps) {
  const [open, setOpen] = useState(false);
  const [health, setHealth] = useState<CareerGuardHealthResult | null>(null);
  const [retrieved, setRetrieved] = useState<RetrievedAssessmentPayload | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  if (!import.meta.env.DEV) {
    return null;
  }

  const sbStatus = getSupabaseStatus();
  const receipt =
    currentReport?.assessmentId && currentReport?.accessToken
      ? { assessmentId: currentReport.assessmentId, accessToken: currentReport.accessToken }
      : getLastAssessmentReceipt();

  const handleHealthCheck = async () => {
    setBusy(true);
    setLastError(null);
    setStatusMsg(null);
    const res = await fetchCareerGuardHealth();
    setHealth(res);
    if (!res.connected && res.error) setLastError(res.error);
    setBusy(false);
  };

  const handleRunPreset = async (preset: (typeof CONTROLLED_PRESETS)[number]) => {
    setBusy(true);
    setLastError(null);
    setRetrieved(null);
    setStatusMsg(`Running controlled test: ${preset.label}...`);
    const result = await runCareerGuardVerification(preset.answers);
    if (result.persistenceError) setLastError(result.persistenceError);
    setStatusMsg(
      result.assessmentId
        ? `Created assessment ${result.assessmentId.slice(0, 8)}… (${result.assessmentStatus})`
        : 'Completed client check (backend persistence failed or unavailable).'
    );
    onLoadReport(result, preset.answers);
    setBusy(false);
  };

  const handleRetrieveSaved = async () => {
    if (!receipt) {
      setLastError('No saved assessment receipt found in current session. Run an assessment first.');
      return;
    }
    setBusy(true);
    setLastError(null);
    const { data, error } = await retrieveCareerGuardAssessment(receipt.assessmentId, receipt.accessToken);
    if (error || !data) {
      setLastError(error || 'Failed to retrieve DB record.');
    } else {
      setRetrieved(data);
      setStatusMsg(`Fetched live DB row for ${receipt.assessmentId.slice(0, 8)}…`);
    }
    setBusy(false);
  };

  const handleClearAll = () => {
    clearCareerGuardClientState();
    setHealth(null);
    setRetrieved(null);
    setLastError(null);
    setStatusMsg('Cleared sessionStorage, localStorage queue, and in-memory cache.');
    onCleared();
  };

  return (
    <aside className="mt-8 rounded-md border border-dashed border-[#A9B99B] bg-[#F7F7EF] p-4 sm:p-5 text-[#292D29]">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
          <Bug className="h-4 w-4 text-[#567254] shrink-0" aria-hidden="true" />
          <span className="font-mono text-xs font-bold text-[#344B38]">
            Development Testing Mode (DEV Build Only)
          </span>
          <span className="font-mono text-[10px] text-[#585E53]">
            Query Cache TTL: {getQueryCacheTtlMs()}ms
          </span>
        </div>

        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className="inline-flex h-9 items-center justify-center rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-3 font-mono text-[11px] font-bold text-[#344B38] hover:border-[#789575] cursor-pointer self-start sm:self-auto shrink-0"
        >
          {open ? 'Hide Diagnostics' : 'Open Diagnostics'}
        </button>
      </div>

      {open && (
        <div className="mt-4 space-y-4 border-t border-[#DDE2CB] pt-4 text-xs font-mono">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-sm border border-[#DDE2CB] bg-[#EEF1DF] p-3">
              <span className="text-[10px] text-[#585E53] block">Supabase Client Config</span>
              <span className={sbStatus.isConfigured ? 'text-[#2F6B3F] font-bold' : 'text-[#99342C] font-bold'}>
                {sbStatus.isConfigured ? `Connected (${sbStatus.keyType})` : 'Not Configured'}
              </span>
            </div>

            <div className="rounded-sm border border-[#DDE2CB] bg-[#EEF1DF] p-3">
              <span className="text-[10px] text-[#585E53] block">Latest Assessment ID</span>
              <span className="text-[#344B38] break-all">
                {receipt?.assessmentId || 'None in current session'}
              </span>
            </div>

            <div className="rounded-sm border border-[#DDE2CB] bg-[#EEF1DF] p-3">
              <span className="text-[10px] text-[#585E53] block">Last Status</span>
              <span className="text-[#585E53]">{statusMsg || currentReport?.assessmentStatus || 'Ready'}</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleHealthCheck}
              className="inline-flex items-center gap-1.5 rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-3 py-2 text-[11px] font-bold text-[#344B38] hover:border-[#789575] disabled:opacity-50 cursor-pointer"
            >
              <Database className="h-3.5 w-3.5 text-[#567254]" aria-hidden="true" />
              <span>Check Supabase DB Health</span>
            </button>

            <button
              type="button"
              disabled={busy || !receipt}
              onClick={handleRetrieveSaved}
              className="inline-flex items-center gap-1.5 rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-3 py-2 text-[11px] font-bold text-[#344B38] hover:border-[#789575] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5 text-[#2F5F6D]" aria-hidden="true" />
              <span>Retrieve Saved Record from DB</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={handleClearAll}
              className="inline-flex items-center gap-1.5 rounded-sm border border-[#E2A29C] bg-[#FCEAE8] px-3 py-2 text-[11px] font-bold text-[#99342C] hover:border-[#99342C] disabled:opacity-50 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear Local Test State</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-[#585E53]">Controlled Presets:</span>
            {CONTROLLED_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                disabled={busy}
                onClick={() => handleRunPreset(preset)}
                className="inline-flex items-center gap-1 rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-2.5 py-1.5 text-[11px] text-[#344B38] hover:border-[#789575] disabled:opacity-50 cursor-pointer"
              >
                <Play className="h-3 w-3 text-[#567254]" aria-hidden="true" />
                <span>{preset.label}</span>
              </button>
            ))}
          </div>

          {lastError && (
            <div className="rounded-sm border border-[#E2A29C] bg-[#FCEAE8] p-3 text-[11px] text-[#99342C] flex items-start gap-2">
              <XCircle className="h-4 w-4 shrink-0 text-[#99342C] mt-0.5" aria-hidden="true" />
              <span>API / DB Error: {lastError}</span>
            </div>
          )}

          {health && (
            <div className="rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] p-3 text-[11px]">
              <div className="flex items-center gap-1.5 text-[#2F6B3F] font-bold mb-1">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Supabase Database Health ({health.checkedAt})</span>
              </div>
              <pre className="overflow-x-auto text-[#292D29]">{JSON.stringify(health, null, 2)}</pre>
            </div>
          )}

          {retrieved && (
            <div className="rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] p-3 text-[11px]">
              <span className="text-[#2F5F6D] font-bold block mb-1">
                Live Database Record (career_guard_assessments + scan_results)
              </span>
              <pre className="max-h-64 overflow-auto text-[#292D29]">{JSON.stringify(retrieved, null, 2)}</pre>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
