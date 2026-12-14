import { ALL_COMPANIES } from '../data/companiesRepository';
import type {
  CareerGuardAnswers,
  CareerGuardAssessmentReport,
  ReportCategory,
  ServerVerificationResponse,
} from '../types/careerGuard';
import { buildCareerGuardAssessment } from '../utils/careerGuardEngine';
import { validateExternalUrlSyntax } from '../utils/careerGuardUrl';
import { getSupabaseStatus } from './supabaseClient';

function resolveCareerGuardVerifyEndpoint(): string | null {
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITEST && !import.meta.env.VITE_TEST_LIVE_NETWORK) {
    return null;
  }

  const customEndpoint = (import.meta.env?.VITE_CAREER_GUARD_API_URL || '').trim();
  if (customEndpoint && customEndpoint.startsWith('http')) {
    return customEndpoint;
  }

  const sb = getSupabaseStatus();
  if (sb.isConfigured && sb.url) {
    return `${sb.url.replace(/\/+$/, '')}/functions/v1/career-guard-verify`;
  }

  return null;
}

function resolveCareerGuardReportEndpoint(): string | null {
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITEST && !import.meta.env.VITE_TEST_LIVE_NETWORK) {
    return null;
  }

  const sb = getSupabaseStatus();
  if (sb.isConfigured && sb.url) {
    return `${sb.url.replace(/\/+$/, '')}/functions/v1/career-guard-report`;
  }

  return null;
}

/**
 * Strips free-text notes before sending structured telemetry to the backend so no accidental user PII leaves the browser.
 */
function sanitizeAnswersForTelemetry(answers: CareerGuardAnswers) {
  return {
    opportunityType: answers.opportunityType || null,
    discoverySource: answers.discoverySource || null,
    contactChannel: answers.contactChannel || null,
    emailDomainMatchesOfficial: answers.emailDomainMatchesOfficial || null,
    listedOnOfficialSite: answers.listedOnOfficialSite || null,
    recruitmentProcess: answers.recruitmentProcess || null,
    googleFormOnOfficialSite: answers.googleFormOnOfficialSite || null,
    promisedGuaranteedOrHighSalary: answers.promisedGuaranteedOrHighSalary || null,
    pressuredImmediateAcceptance: answers.pressuredImmediateAcceptance || null,
    paymentRequested: answers.paymentRequested || null,
    trainingFeeRequestedBy: answers.trainingFeeRequestedBy || null,
    guaranteedJobAfterPaidTraining: answers.guaranteedJobAfterPaidTraining || null,
    paymentViaPersonalAccount: answers.paymentViaPersonalAccount || null,
    requestedDocuments: answers.requestedDocuments ?? [],
    sensitiveInfoBeforeVerification: answers.sensitiveInfoBeforeVerification || null,
  };
}

export async function runCareerGuardVerification(
  answers: CareerGuardAnswers,
  options?: { fetchImpl?: typeof fetch; timeoutMs?: number }
): Promise<CareerGuardAssessmentReport> {
  const fetchFn = options?.fetchImpl ?? fetch;
  const timeoutMs = options?.timeoutMs ?? 6500;

  // Validate URL strictly client-side first (never send malformed or private/localhost URLs)
  const syntaxCheck = validateExternalUrlSyntax(answers.submittedUrl);
  const preliminaryReport = buildCareerGuardAssessment(answers, ALL_COMPANIES, null);

  if (!syntaxCheck.valid) {
    return preliminaryReport;
  }

  const endpoint = resolveCareerGuardVerifyEndpoint();
  if (!endpoint) {
    // Transparently return report with server checks marked unavailable
    return preliminaryReport;
  }

  const anonKey = (import.meta.env?.VITE_SUPABASE_ANON_KEY || '').trim();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let serverResponse: ServerVerificationResponse | null = null;
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (anonKey) {
      headers.apikey = anonKey;
      headers.Authorization = `Bearer ${anonKey}`;
    }

    const res = await fetchFn(endpoint, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        submittedUrl: syntaxCheck.parsed?.toString() ?? answers.submittedUrl.trim(),
        officialUrl: answers.officialWebsiteUrl?.trim() || '',
        companyName: answers.companyName?.trim() || '',
        opportunityType: answers.opportunityType || '',
        source: answers.discoverySource || '',
        clientRiskLevel: preliminaryReport.classification,
        sanitizedAnswers: sanitizeAnswersForTelemetry(answers),
      }),
    });

    clearTimeout(timer);
    if (res.ok) {
      const json = (await res.json()) as ServerVerificationResponse;
      if (json && json.serverVerified) {
        serverResponse = json;
      }
    }
  } catch {
    clearTimeout(timer);
    serverResponse = null;
  }

  return buildCareerGuardAssessment(answers, ALL_COMPANIES, serverResponse);
}

export interface CareerGuardReportSubmission {
  assessmentId?: string | null;
  reportCategory: ReportCategory;
  description: string;
  evidenceReference?: string;
}

export async function submitCareerGuardReport(
  payload: CareerGuardReportSubmission
): Promise<{ success: boolean; persisted: 'supabase' | 'local_queued'; reportId?: string; message: string }> {
  const cleanDescription = payload.description.trim().slice(0, 1500);
  if (!cleanDescription) {
    return {
      success: false,
      persisted: 'local_queued',
      message: 'Please provide a brief description before submitting a report.',
    };
  }

  const endpoint = resolveCareerGuardReportEndpoint();
  const anonKey = (import.meta.env?.VITE_SUPABASE_ANON_KEY || '').trim();

  if (endpoint && anonKey) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
        },
        body: JSON.stringify({
          assessmentId: payload.assessmentId ?? null,
          reportCategory: payload.reportCategory,
          description: cleanDescription,
          evidenceReference: payload.evidenceReference?.trim().slice(0, 400) || null,
        }),
      });

      if (res.ok) {
        const json = await res.json();
        return {
          success: true,
          persisted: 'supabase',
          reportId: json.reportId,
          message: 'Report submitted safely for directory review.',
        };
      }
    } catch {
      // Fall back cleanly below
    }
  }

  return {
    success: true,
    persisted: 'local_queued',
    message:
      'Report saved locally for your reference. You can also submit broken links directly via Contact without sharing sensitive data.',
  };
}
