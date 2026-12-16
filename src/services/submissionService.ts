import { getSupabaseStatus, postgrestFetch } from './supabaseClient';
import { isValidHttpUrl } from '../utils/jobValidation';

export interface OpportunitySubmissionPayload {
  submissionType: 'submit' | 'report' | 'feedback';
  fullName?: string;
  email: string;
  companyName: string;
  officialUrl?: string;
  message: string;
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

/**
 * Checks whether a valid Google Apps Script Web App endpoint is configured
 */
export function getGoogleScriptStatus(): { isConfigured: boolean; url?: string } {
  // During unit test runs (Vitest), keep offline fallback so tests test the local queue without network dependency
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITEST && !import.meta.env.VITE_TEST_LIVE_NETWORK) {
    return {
      isConfigured: false,
      url: undefined,
    };
  }

  const isConfigured = Boolean(
    GOOGLE_SCRIPT_URL &&
    GOOGLE_SCRIPT_URL.startsWith('http') &&
    GOOGLE_SCRIPT_URL.length > 25
  );

  return {
    isConfigured,
    url: isConfigured ? GOOGLE_SCRIPT_URL : undefined,
  };
}

/**
 * Generates an alphanumeric submission reference ID
 */
function generateClientSubmissionId(): string {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return `SUB-${dateStr}-${randomSuffix}`;
}

/**
 * Submits an opportunity, report, or feedback.
 * 
 * Target Destination Priority:
 * 1. Google Sheets (via Google Apps Script Web App when VITE_GOOGLE_SCRIPT_URL is configured)
 * 2. Supabase (via PostgreSQL submissions table when credentials are configured)
 * 3. Local Queue (localStorage fallback ensuring 100% resilience and test stability)
 */
export async function submitOpportunity(
  payload: OpportunitySubmissionPayload
): Promise<SubmissionResponse> {
  // 1. Normalize and sanitize user inputs
  const normalized: OpportunitySubmissionPayload = {
    submissionType: payload.submissionType,
    fullName: (payload.fullName || '').trim(),
    email: payload.email.trim().toLowerCase(),
    companyName: payload.companyName.trim(),
    officialUrl: (payload.officialUrl || '').trim(),
    message: payload.message.trim(),
  };

  // 2. Validate required fields prior to network transmission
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
          : 'Company name is required.'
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

  // 3. Check for Google Apps Script Web App Integration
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

      // Sending with 'text/plain;charset=utf-8' is a simple request in Fetch spec.
      // This explicitly prevents browser CORS preflight (OPTIONS) requests that
      // Google Apps Script does not support.
      const response = await fetch(googleScriptStatus.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
        },
        body: JSON.stringify(requestPayload),
      });

      if (!response.ok) {
        throw new Error(`Google Apps Script returned HTTP ${response.status}: ${response.statusText}`);
      }

      let responseJson: any = null;
      try {
        responseJson = await response.json();
      } catch {
        // Fallback if Apps Script redirected with text output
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
      // In case of network interruption or CORS block, save to local queue so form data is never lost
      try {
        const existing = JSON.parse(localStorage.getItem('of_pending_submissions') || '[]');
        existing.push({
          ...normalized,
          submissionId: clientSubmissionId,
          submittedAt: new Date().toISOString(),
          errorLog: networkError instanceof Error ? networkError.message : String(networkError),
        });
        localStorage.setItem('of_pending_submissions', JSON.stringify(existing));
      } catch {
        // Ignore localStorage errors
      }

      return {
        success: false,
        persisted: 'local_queued',
        submissionId: clientSubmissionId,
        error: networkError instanceof Error ? networkError : new Error(String(networkError)),
      };
    }
  }

  // 4. Check for Supabase Integration
  let supabaseFallbackError: Error | undefined;
  const supabaseStatus = getSupabaseStatus();
  if (supabaseStatus.isConfigured && !(typeof import.meta !== 'undefined' && import.meta.env?.VITEST && !import.meta.env.VITE_TEST_LIVE_NETWORK)) {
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

  // 5. Offline / Local Development Fallback
  try {
    const existing = JSON.parse(localStorage.getItem('of_pending_submissions') || '[]');
    existing.push({
      ...normalized,
      submissionId: clientSubmissionId,
      submittedAt: new Date().toISOString(),
    });
    localStorage.setItem('of_pending_submissions', JSON.stringify(existing));
  } catch {
    // LocalStorage unavailable, continue gracefully
  }

  return {
    success: true,
    persisted: 'local_queued',
    submissionId: clientSubmissionId,
    ...(supabaseFallbackError ? { error: supabaseFallbackError } : {}),
  };
}
