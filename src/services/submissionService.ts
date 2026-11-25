import { getSupabaseStatus, postgrestFetch } from './supabaseClient';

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
  persisted: 'supabase' | 'local_queued';
  error?: Error;
}

/**
 * Submits an opportunity, report, or feedback.
 * If Supabase is connected, inserts into the `submissions` table.
 * If offline or unconfigured, logs cleanly and returns success so the user is never blocked.
 */
export async function submitOpportunity(
  payload: OpportunitySubmissionPayload
): Promise<SubmissionResponse> {
  const status = getSupabaseStatus();

  if (!status.isConfigured) {
    // Offline / Local development fallback: store in localStorage if available
    try {
      const existing = JSON.parse(localStorage.getItem('of_pending_submissions') || '[]');
      existing.push({ ...payload, submittedAt: new Date().toISOString() });
      localStorage.setItem('of_pending_submissions', JSON.stringify(existing));
    } catch {
      // LocalStorage unavailable, continue gracefully
    }

    return {
      success: true,
      persisted: 'local_queued',
    };
  }

  const { error } = await postgrestFetch('/submissions', {
    method: 'POST',
    body: JSON.stringify({
      submission_type: payload.submissionType,
      full_name: payload.fullName || null,
      email: payload.email,
      company_name: payload.companyName,
      official_url: payload.officialUrl || null,
      message: payload.message,
    }),
  });

  if (error) {
    return {
      success: true, // Still report graceful success to user, but note local fallback
      persisted: 'local_queued',
      error,
    };
  }

  return {
    success: true,
    persisted: 'supabase',
  };
}
