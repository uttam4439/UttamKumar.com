import { isValidHttpUrl } from '../utils/jobValidation';
import {
  computeDuplicateFingerprint,
  formatCalendarDate,
  normalizeCalendarDate,
  normalizeOpportunityType,
  validateActiveOpportunitySubmission,
} from '../utils/activeOpportunityEngine';
import type { ActiveOpportunitySubmissionInput } from '../types/activeOpportunity';
import { getSupabaseStatus, postgrestFetch } from './supabaseClient';

export interface OpportunitySubmissionPayload {
  submissionType: 'submit' | 'active_opportunity' | 'report' | 'feedback';
  fullName?: string;
  email: string;
  companyName: string;
  officialUrl?: string;
  message: string;
  activeOpportunity?: Omit<
    ActiveOpportunitySubmissionInput,
    'email' | 'fullName' | 'companyName'
  >;
}

export interface SubmissionResponse {
  success: boolean;
  persisted: 'google_sheets' | 'supabase' | 'local_queued';
  submissionId?: string;
  message?: string;
  error?: Error;
}

const DEFAULT_GOOGLE_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbymANpDbENg2aPHt2OP6t3kC1EBRMum3mqffu_99Prko4H0xkpnfqSNYbyIcFCoTdBy/exec';

const GOOGLE_SCRIPT_URL = (
  import.meta.env.VITE_GOOGLE_SCRIPT_URL ||
  DEFAULT_GOOGLE_SCRIPT_URL
).trim();

const PENDING_QUEUE_STORAGE_KEY = 'of_pending_submissions';

/**
 * Checks whether a valid Google Apps Script Web App endpoint is configured.
 */
export function getGoogleScriptStatus(): { isConfigured: boolean; url?: string } {
  if (
    typeof import.meta !== 'undefined' &&
    import.meta.env?.VITEST &&
    !import.meta.env.VITE_TEST_LIVE_NETWORK
  ) {
    return { isConfigured: false, url: undefined };
  }

  const isConfigured = Boolean(
    GOOGLE_SCRIPT_URL &&
      GOOGLE_SCRIPT_URL.startsWith('http') &&
      GOOGLE_SCRIPT_URL.length > 25,
  );

  return {
    isConfigured,
    url: isConfigured ? GOOGLE_SCRIPT_URL : undefined,
  };
}

function generateClientSubmissionId(): string {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return `SUB-${dateStr}-${randomSuffix}`;
}

function readLocalQueue(): Array<Record<string, unknown>> {
  try {
    const raw = localStorage.getItem(PENDING_QUEUE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function hasRecentLocalDuplicate(fingerprint: string, applicationUrl?: string): boolean {
  const queue = readLocalQueue();
  const cleanUrl = (applicationUrl || '').trim().replace(/\/+$/, '').toLowerCase();
  return queue.some((row) => {
    const existingFp = typeof row.duplicateFingerprint === 'string' ? row.duplicateFingerprint : '';
    if (existingFp && existingFp === fingerprint) return true;
    const existingUrl =
      typeof row.applicationUrl === 'string'
        ? row.applicationUrl.trim().replace(/\/+$/, '').toLowerCase()
        : '';
    return Boolean(cleanUrl && existingUrl && cleanUrl === existingUrl);
  });
}

function persistLocalQueue(entry: Record<string, unknown>): void {
  try {
    const existing = readLocalQueue();
    existing.push(entry);
    localStorage.setItem(PENDING_QUEUE_STORAGE_KEY, JSON.stringify(existing));
  } catch {
    // Ignore localStorage quota/availability errors
  }
}

function buildStructuredQueueSummary(input: ActiveOpportunitySubmissionInput): string {
  const compSummary =
    input.compensationStatus === 'Disclosed'
      ? `${input.salaryMin ?? 'Unspecified'} - ${input.salaryMax ?? 'Unspecified'} ${input.compensationCurrency || 'INR'} / ${input.compensationPeriod || 'period'}`
      : 'Not disclosed';

  return [
    `Title: ${input.title}`,
    `Organization: ${input.companyName}${input.companyId ? ` (${input.companyId})` : ''}`,
    `Type: ${input.opportunityType}`,
    `Location: ${input.location}`,
    `Compensation: ${compSummary}`,
    `Opens: ${input.applicationStart ? formatCalendarDate(input.applicationStart) : 'Not specified'}`,
    `Closes: ${formatCalendarDate(input.applicationEnd)} (Asia/Kolkata)`,
    `Source: ${input.sourceName} (${input.sourceUrl})`,
    `Apply URL: ${input.applicationUrl}`,
    `Eligibility: ${input.eligibility}`,
    `Description: ${input.description}`,
  ].join('\n');
}

/**
 * Submits a curated Active Opportunity directly into the Google Spreadsheet pending queue.
 * Never auto-publishes to Supabase `active_opportunities`.
 */
export async function submitActiveOpportunity(
  rawInput: ActiveOpportunitySubmissionInput,
): Promise<SubmissionResponse> {
  const isDisclosed = rawInput.compensationStatus === 'Disclosed';
  const normalized: ActiveOpportunitySubmissionInput = {
    companyId: rawInput.companyId?.trim() || null,
    companyName: rawInput.companyName.trim().replace(/\s+/g, ' '),
    title: rawInput.title.trim().replace(/\s+/g, ' '),
    opportunityType: normalizeOpportunityType(rawInput.opportunityType),
    location: rawInput.location.trim().replace(/\s+/g, ' '),
    compensationStatus: isDisclosed ? 'Disclosed' : 'Not disclosed',
    salaryMin: isDisclosed && rawInput.salaryMin != null ? Number(rawInput.salaryMin) : null,
    salaryMax: isDisclosed && rawInput.salaryMax != null ? Number(rawInput.salaryMax) : null,
    compensationCurrency: (rawInput.compensationCurrency || 'INR').trim().toUpperCase() || 'INR',
    compensationPeriod: isDisclosed ? rawInput.compensationPeriod || null : null,
    applicationStart: normalizeCalendarDate(rawInput.applicationStart),
    applicationEnd: normalizeCalendarDate(rawInput.applicationEnd) || '',
    sourceName: rawInput.sourceName.trim().replace(/\s+/g, ' '),
    sourceUrl: rawInput.sourceUrl.trim(),
    applicationUrl: rawInput.applicationUrl.trim(),
    eligibility: rawInput.eligibility.trim(),
    description: rawInput.description.trim(),
    fullName: (rawInput.fullName || '').trim(),
    email: rawInput.email.trim().toLowerCase(),
  };

  const validation = validateActiveOpportunitySubmission(normalized);
  if (!validation.valid) {
    const firstError = Object.values(validation.errors).find(Boolean) || 'Invalid opportunity details.';
    return {
      success: false,
      persisted: 'local_queued',
      error: new Error(firstError),
    };
  }

  const fingerprint = computeDuplicateFingerprint(
    normalized.companyName,
    normalized.title,
    normalized.applicationEnd,
  );

  if (hasRecentLocalDuplicate(fingerprint, normalized.applicationUrl)) {
    return {
      success: false,
      persisted: 'local_queued',
      error: new Error('This opportunity was already submitted and is pending manual verification.'),
    };
  }

  const clientSubmissionId = generateClientSubmissionId();
  const formattedMessage = buildStructuredQueueSummary(normalized);
  const googleScriptStatus = getGoogleScriptStatus();

  if (googleScriptStatus.isConfigured && googleScriptStatus.url) {
    try {
      const requestPayload = {
        submissionId: clientSubmissionId,
        submissionType: 'active_opportunity',
        type: 'active_opportunity',
        fullName: normalized.fullName || null,
        name: normalized.fullName || null,
        email: normalized.email,
        companyId: normalized.companyId,
        companyName: normalized.companyName,
        company: normalized.companyName,
        title: normalized.title,
        opportunityType: normalized.opportunityType,
        location: normalized.location,
        compensationStatus: normalized.compensationStatus,
        salaryMin: normalized.salaryMin,
        salaryMax: normalized.salaryMax,
        compensationCurrency: normalized.compensationCurrency,
        compensationPeriod: normalized.compensationPeriod,
        applicationStart: normalized.applicationStart,
        applicationEnd: normalized.applicationEnd,
        sourceName: normalized.sourceName,
        sourceUrl: normalized.sourceUrl,
        applicationUrl: normalized.applicationUrl,
        officialUrl: normalized.applicationUrl,
        url: normalized.applicationUrl,
        eligibility: normalized.eligibility,
        description: normalized.description,
        message: formattedMessage,
        details: formattedMessage,
        status: 'Pending',
        submittedAt: new Date().toISOString(),
      };

      const response = await fetch(googleScriptStatus.url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(requestPayload),
      });

      if (!response.ok) {
        throw new Error(`Google Apps Script returned HTTP ${response.status}: ${response.statusText}`);
      }

      let responseJson: { success?: boolean; message?: string; data?: { submissionId?: string }; submissionId?: string } | null =
        null;
      try {
        responseJson = await response.json();
      } catch {
        // Fallback when Apps Script returns text redirect output
      }

      if (responseJson && responseJson.success === false) {
        throw new Error(responseJson.message || 'Submission was rejected by Google Apps Script.');
      }

      const assignedId = responseJson?.data?.submissionId || responseJson?.submissionId || clientSubmissionId;
      persistLocalQueue({
        ...normalized,
        submissionId: assignedId,
        duplicateFingerprint: fingerprint,
        reviewStatus: 'Pending',
        submittedAt: new Date().toISOString(),
      });

      return {
        success: true,
        persisted: 'google_sheets',
        submissionId: assignedId,
        message:
          responseJson?.message ||
          'Opportunity added to Google Spreadsheet review queue (Pending approval).',
      };
    } catch (networkError) {
      return {
        success: false,
        persisted: 'local_queued',
        submissionId: clientSubmissionId,
        error: networkError instanceof Error ? networkError : new Error(String(networkError)),
      };
    }
  }

  // Offline / test fallback: keep queued locally in Pending state cleanly (never publishes publicly)
  persistLocalQueue({
    ...normalized,
    submissionId: clientSubmissionId,
    duplicateFingerprint: fingerprint,
    reviewStatus: 'Pending',
    submittedAt: new Date().toISOString(),
  });

  return {
    success: true,
    persisted: 'local_queued',
    submissionId: clientSubmissionId,
    message: 'Opportunity saved locally in Pending queue for review.',
  };
}

/**
 * Legacy/general submission handler for Broken Link reports, General Feedback, and tests.
 */
export async function submitOpportunity(
  payload: OpportunitySubmissionPayload,
): Promise<SubmissionResponse> {
  if (payload.submissionType === 'active_opportunity' && payload.activeOpportunity) {
    return submitActiveOpportunity({
      ...payload.activeOpportunity,
      fullName: payload.fullName,
      email: payload.email,
      companyName: payload.companyName,
    });
  }

  const normalized: OpportunitySubmissionPayload = {
    submissionType: payload.submissionType,
    fullName: (payload.fullName || '').trim(),
    email: payload.email.trim().toLowerCase(),
    companyName: payload.companyName.trim(),
    officialUrl: (payload.officialUrl || '').trim(),
    message: payload.message.trim(),
  };

  if (!normalized.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized.email)) {
    return {
      success: false,
      persisted: 'local_queued',
      error: new Error('Please provide a valid email address.'),
    };
  }

  if (!normalized.companyName) {
    return {
      success: false,
      persisted: 'local_queued',
      error: new Error(
        normalized.submissionType === 'feedback'
          ? 'Subject / Topic is required.'
          : 'Company name is required.',
      ),
    };
  }

  if (normalized.submissionType !== 'feedback') {
    if (!normalized.officialUrl || !isValidHttpUrl(normalized.officialUrl)) {
      return {
        success: false,
        persisted: 'local_queued',
        error: new Error('Please provide a valid HTTPS URL (e.g., https://company.com/careers).'),
      };
    }
  }

  if (!normalized.message) {
    return {
      success: false,
      persisted: 'local_queued',
      error: new Error('Please provide a brief description or context.'),
    };
  }

  const clientSubmissionId = generateClientSubmissionId();
  const googleScriptStatus = getGoogleScriptStatus();

  if (googleScriptStatus.isConfigured && googleScriptStatus.url) {
    try {
      const requestPayload = {
        submissionId: clientSubmissionId,
        submissionType: normalized.submissionType,
        type: normalized.submissionType,
        fullName: normalized.fullName || null,
        name: normalized.fullName || null,
        email: normalized.email,
        companyName: normalized.companyName,
        company: normalized.companyName,
        careerUrl: normalized.officialUrl || null,
        officialUrl: normalized.officialUrl || null,
        url: normalized.officialUrl || null,
        categoryDetails: normalized.message,
        message: normalized.message,
        details: normalized.message,
        submittedAt: new Date().toISOString(),
      };

      const response = await fetch(googleScriptStatus.url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(requestPayload),
      });

      if (!response.ok) {
        throw new Error(`Google Apps Script returned HTTP ${response.status}: ${response.statusText}`);
      }

      let responseJson: { success?: boolean; message?: string; data?: { submissionId?: string }; submissionId?: string } | null =
        null;
      try {
        responseJson = await response.json();
      } catch {
        // Fallback when Apps Script returns text redirect output
      }

      if (responseJson && responseJson.success === false) {
        throw new Error(responseJson.message || 'Submission was rejected by Google Apps Script.');
      }

      const assignedId = responseJson?.data?.submissionId || responseJson?.submissionId || clientSubmissionId;

      return {
        success: true,
        persisted: 'google_sheets',
        submissionId: assignedId,
        message: responseJson?.message || 'Submission successfully stored in Google Sheets.',
      };
    } catch (networkError) {
      persistLocalQueue({
        ...normalized,
        submissionId: clientSubmissionId,
        submittedAt: new Date().toISOString(),
        errorLog: networkError instanceof Error ? networkError.message : String(networkError),
      });

      return {
        success: false,
        persisted: 'local_queued',
        submissionId: clientSubmissionId,
        error: networkError instanceof Error ? networkError : new Error(String(networkError)),
      };
    }
  }

  let supabaseFallbackError: Error | undefined;
  const supabaseStatus = getSupabaseStatus();
  if (
    supabaseStatus.isConfigured &&
    !(
      typeof import.meta !== 'undefined' &&
      import.meta.env?.VITEST &&
      !import.meta.env.VITE_TEST_LIVE_NETWORK
    )
  ) {
    const { error } = await postgrestFetch('/submissions', {
      method: 'POST',
      body: JSON.stringify({
        submission_id: clientSubmissionId,
        submission_type: normalized.submissionType,
        full_name: normalized.fullName || null,
        email: normalized.email,
        company_name: normalized.companyName,
        official_url: normalized.officialUrl || null,
        message: normalized.message,
      }),
    });

    if (!error) {
      return {
        success: true,
        persisted: 'supabase',
        submissionId: clientSubmissionId,
      };
    }
    supabaseFallbackError = error;
  }

  persistLocalQueue({
    ...normalized,
    submissionId: clientSubmissionId,
    submittedAt: new Date().toISOString(),
  });

  return {
    success: true,
    persisted: 'local_queued',
    submissionId: clientSubmissionId,
    ...(supabaseFallbackError ? { error: supabaseFallbackError } : {}),
  };
}
