import { ALL_COMPANIES } from '../data/companiesRepository';
import type {
  CareerGuardAnswers,
  CareerGuardAssessmentReport,
  ReportCategory,
  ServerVerificationResponse,
} from '../types/careerGuard';
import { buildCareerGuardAssessment } from '../utils/careerGuardEngine';
import { normalizeCanonicalUrl, validateExternalUrlSyntax } from '../utils/careerGuardUrl';
import {
  getCachedQuery,
  getSupabaseStatus,
  invalidateQueryCache,
  invokeEdgeFunction,
  setCachedQuery,
} from './supabaseClient';

const inFlightVerifications = new Map<string, Promise<CareerGuardAssessmentReport>>();
const recentVerifications = new Map<string, { report: CareerGuardAssessmentReport; expiresAt: number }>();
const CLIENT_DEDUP_TTL_MS = 15_000;
export const CAREER_GUARD_DRAFT_KEY = 'of_careerguard_draft';
export const CAREER_GUARD_RECEIPT_KEY = 'of_careerguard_last_receipt';

export interface SavedAssessmentReceipt {
  assessmentId: string;
  accessToken: string;
  savedAt: string;
}

export function saveAssessmentReceipt(assessmentId: string, accessToken: string): void {
  if (typeof window === 'undefined') return;
  try {
    const receipt: SavedAssessmentReceipt = {
      assessmentId,
      accessToken,
      savedAt: new Date().toISOString(),
    };
    window.sessionStorage.setItem(CAREER_GUARD_RECEIPT_KEY, JSON.stringify(receipt));
  } catch {
    // ignore storage errors
  }
}

export function getLastAssessmentReceipt(): SavedAssessmentReceipt | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(CAREER_GUARD_RECEIPT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedAssessmentReceipt>;
    if (parsed.assessmentId && parsed.accessToken) {
      return parsed as SavedAssessmentReceipt;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearCareerGuardClientState(): void {
  invalidateQueryCache();
  inFlightVerifications.clear();
  recentVerifications.clear();
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(CAREER_GUARD_DRAFT_KEY);
    window.sessionStorage.removeItem(CAREER_GUARD_RECEIPT_KEY);
    window.localStorage.removeItem('of_pending_submissions');
  } catch {
    // ignore
  }
}

/**
 * Strips free-text notes before sending structured telemetry to the backend so no accidental user PII leaves the browser.
 */
export function sanitizeAnswersForTelemetry(answers: CareerGuardAnswers) {
  return {
    opportunityType: answers.opportunityType || null,
    jobTitle: answers.jobTitle?.trim().slice(0, 200) || null,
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
  const syntaxCheck = validateExternalUrlSyntax(answers.submittedUrl);
  const preliminaryReport = buildCareerGuardAssessment(answers, ALL_COMPANIES, null);

  if (!syntaxCheck.valid) {
    return preliminaryReport;
  }

  const canonicalUrl = syntaxCheck.parsed
    ? normalizeCanonicalUrl(syntaxCheck.parsed)
    : answers.submittedUrl.trim();
  const sanitized = sanitizeAnswersForTelemetry(answers);
  const requestSignature = JSON.stringify({
    url: canonicalUrl,
    officialUrl: answers.officialWebsiteUrl?.trim() || '',
    companyName: answers.companyName?.trim() || '',
    jobTitle: answers.jobTitle?.trim() || '',
    sanitized,
  });

  // Deduplicate identical concurrent or immediate repeat submissions cleanly
  if (!options?.fetchImpl) {
    if (inFlightVerifications.has(requestSignature)) {
      return inFlightVerifications.get(requestSignature)!;
    }
    const recent = recentVerifications.get(requestSignature);
    if (recent && Date.now() < recent.expiresAt) {
      return recent.report;
    }
  }

  const executeVerification = async (): Promise<CareerGuardAssessmentReport> => {
    const sb = getSupabaseStatus();
    if (!sb.isConfigured && !options?.fetchImpl) {
      const configErr =
        'Backend verification unavailable — Supabase environment variables (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY) are missing in this build.';
      console.info('[CareerGuard]', {
        stage: 'client_config',
        configured: false,
        hostname: syntaxCheck.parsed?.hostname,
        message: configErr,
      });
      return buildCareerGuardAssessment(answers, ALL_COMPANIES, null, configErr);
    }

    const requestBody = {
      submittedUrl: canonicalUrl,
      officialUrl: answers.officialWebsiteUrl?.trim() || '',
      companyName: answers.companyName?.trim() || '',
      jobTitle: answers.jobTitle?.trim() || '',
      opportunityType: answers.opportunityType || '',
      source: answers.discoverySource || '',
      clientRiskLevel: preliminaryReport.classification,
      sanitizedAnswers: sanitized,
    };

    let serverResponse: ServerVerificationResponse | null = null;
    let persistenceError: string | undefined;

    if (options?.fetchImpl && !sb.isConfigured) {
      // Test harness path with custom mock fetch
      try {
        const res = await options.fetchImpl('https://example.invalid/functions/v1/career-guard-verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody),
        });
        if (res.ok) {
          const json = (await res.json()) as ServerVerificationResponse;
          if (json && json.serverVerified) {
            serverResponse = json;
          } else {
            persistenceError = 'Verification endpoint response did not include serverVerified confirmation.';
          }
        } else {
          persistenceError = `Verification endpoint returned HTTP ${res.status}.`;
        }
      } catch (err) {
        persistenceError = err instanceof Error ? err.message : 'Verification request failed.';
      }
    } else {
      const { data, statusCode, error } = await invokeEdgeFunction<ServerVerificationResponse>(
        'career-guard-verify',
        requestBody,
        { timeoutMs: 16000, ...options }
      );
      if (data && data.serverVerified) {
        serverResponse = data;
        if (data.assessmentId && data.accessToken) {
          saveAssessmentReceipt(data.assessmentId, data.accessToken);
        }
        invalidateQueryCache('cg:');
        console.info('[CareerGuard]', {
          stage: 'verified',
          statusCode,
          classification: data.serverClassification,
          scanStatus: data.scanStatus,
          requestId: data.diagnostics?.requestId,
          durationMs: data.diagnostics?.durationMs,
        });
      } else {
        persistenceError =
          error?.message ||
          (statusCode
            ? `Verification endpoint returned unexpected payload (HTTP ${statusCode}).`
            : 'Verification endpoint could not be reached.');
        console.warn('[CareerGuard]', {
          stage: 'backend_failed',
          statusCode,
          hostname: syntaxCheck.parsed?.hostname,
          error: persistenceError,
        });
      }
    }

    return buildCareerGuardAssessment(answers, ALL_COMPANIES, serverResponse, persistenceError);
  };

  if (options?.fetchImpl) {
    return executeVerification();
  }

  const promise = executeVerification()
    .then((resultReport) => {
      if (resultReport.serverVerified && typeof import.meta === 'undefined' ? true : !import.meta.env?.DEV) {
        recentVerifications.set(requestSignature, {
          report: resultReport,
          expiresAt: Date.now() + CLIENT_DEDUP_TTL_MS,
        });
      }
      return resultReport;
    })
    .finally(() => {
      inFlightVerifications.delete(requestSignature);
    });
  inFlightVerifications.set(requestSignature, promise);
  return promise;
}

export interface CareerGuardReportSubmission {
  assessmentId?: string | null;
  accessToken?: string | null;
  reportCategory: ReportCategory;
  description: string;
  evidenceReference?: string;
}

export async function submitCareerGuardReport(
  payload: CareerGuardReportSubmission
): Promise<{
  success: boolean;
  persisted: 'supabase' | 'local_queued' | 'failed';
  reportId?: string;
  message: string;
}> {
  const cleanDescription = payload.description.trim().slice(0, 1500);
  if (!cleanDescription) {
    return {
      success: false,
      persisted: 'failed',
      message: 'Please provide a brief description before submitting a report.',
    };
  }

  const sb = getSupabaseStatus();
  if (!sb.isConfigured) {
    return {
      success: false,
      persisted: 'failed',
      message: 'Supabase backend is not configured in this environment, so your report was not saved.',
    };
  }

  const { data, error } = await invokeEdgeFunction<{
    success: boolean;
    reportId: string;
    status: string;
    createdAt: string;
  }>('career-guard-report', {
    assessmentId: payload.assessmentId ?? null,
    accessToken: payload.accessToken ?? null,
    reportCategory: payload.reportCategory,
    description: cleanDescription,
    evidenceReference: payload.evidenceReference?.trim().slice(0, 400) || null,
  });

  if (error || !data?.success) {
    return {
      success: false,
      persisted: 'failed',
      message: error?.message || 'Failed to save report to Supabase. Please retry.',
    };
  }

  invalidateQueryCache('cg:');
  return {
    success: true,
    persisted: 'supabase',
    reportId: data.reportId,
    message: `Report saved safely to Supabase (ID: ${data.reportId.slice(0, 8)}…).`,
  };
}

export interface CareerGuardHealthResult {
  connected: boolean;
  checkedAt?: string;
  tables?: {
    career_guard_assessments: number;
    career_guard_scan_results: number;
    career_guard_reports: number;
  };
  error?: string;
}

export async function fetchCareerGuardHealth(): Promise<CareerGuardHealthResult> {
  const { data, error } = await invokeEdgeFunction<CareerGuardHealthResult>('career-guard-assessment', {
    action: 'health',
  });
  if (error || !data) {
    return {
      connected: false,
      error: error?.message || 'Unable to reach CareerGuard backend health endpoint.',
    };
  }
  return data;
}

export interface RetrievedAssessmentPayload {
  assessment: Record<string, unknown>;
  scanResults: Array<Record<string, unknown>>;
}

export async function retrieveCareerGuardAssessment(
  assessmentId: string,
  accessToken: string
): Promise<{ data: RetrievedAssessmentPayload | null; error: string | null }> {
  const cacheKey = `cg:assessment:${assessmentId}`;
  const cached = getCachedQuery<RetrievedAssessmentPayload>(cacheKey);
  if (cached) {
    return { data: cached, error: null };
  }

  const { data, error } = await invokeEdgeFunction<RetrievedAssessmentPayload>('career-guard-assessment', {
    action: 'get',
    assessmentId,
    accessToken,
  });

  if (error || !data) {
    return { data: null, error: error?.message || 'Failed to retrieve saved assessment.' };
  }

  setCachedQuery(cacheKey, data);
  return { data, error: null };
}

export async function updateCareerGuardAssessment(
  assessmentId: string,
  accessToken: string,
  patch: { companyName?: string; sanitizedAnswers?: Record<string, unknown> }
): Promise<{ success: boolean; assessment?: Record<string, unknown>; error?: string }> {
  const { data, error } = await invokeEdgeFunction<{
    success: boolean;
    assessment: Record<string, unknown>;
  }>('career-guard-assessment', {
    action: 'update',
    assessmentId,
    accessToken,
    ...patch,
  });

  if (error || !data?.success) {
    return { success: false, error: error?.message || 'Failed to update assessment.' };
  }

  invalidateQueryCache('cg:');
  return { success: true, assessment: data.assessment };
}
