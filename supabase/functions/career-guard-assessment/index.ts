/**
 * Supabase Edge Function: career-guard-assessment
 *
 * Handles:
 * 1. Retrieving a saved assessment + scan result using capability accessToken verification (zero cross-user reads)
 * 2. Updating sanitized assessment fields (only with valid accessToken)
 * 3. Diagnostics health check returning Supabase Postgres connectivity without exposing PII or credentials
 */
import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, cache-control, pragma, expires',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const NO_CACHE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate',
  Pragma: 'no-cache',
  Expires: '0',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, ...NO_CACHE_HEADERS, 'Content-Type': 'application/json' },
  });
}

function getAllowedPublicKeys(): Set<string> {
  const keys = new Set<string>();
  const legacyAnon = Deno.env.get('SUPABASE_ANON_KEY')?.trim();
  if (legacyAnon) keys.add(legacyAnon);
  const pubRaw = Deno.env.get('SUPABASE_PUBLISHABLE_KEYS');
  if (pubRaw) {
    try {
      const parsed = JSON.parse(pubRaw) as Record<string, string>;
      for (const val of Object.values(parsed)) {
        if (typeof val === 'string' && val.trim()) keys.add(val.trim());
      }
    } catch {
      // ignore
    }
  }
  return keys;
}

function getAdminClient() {
  const url = Deno.env.get('SUPABASE_URL')?.trim();
  let secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')?.trim();
  if (!secret) {
    const secretRaw = Deno.env.get('SUPABASE_SECRET_KEYS');
    if (secretRaw) {
      try {
        const parsed = JSON.parse(secretRaw) as Record<string, string>;
        secret = parsed.default || Object.values(parsed)[0];
      } catch {
        // ignore
      }
    }
  }
  if (!url || !secret) return null;
  return createClient(url, secret, { auth: { persistSession: false } });
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: { ...CORS_HEADERS, ...NO_CACHE_HEADERS } });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const allowedKeys = getAllowedPublicKeys();
  const sentKey = req.headers.get('apikey')?.trim() || '';
  if (allowedKeys.size > 0 && !allowedKeys.has(sentKey)) {
    return jsonResponse({ error: 'Unauthorized: valid project apikey header required.' }, 401);
  }

  const admin = getAdminClient();
  if (!admin) {
    return jsonResponse({ error: 'Server database configuration unavailable.' }, 503);
  }

  let payload: Record<string, unknown>;
  try {
    payload = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body' }, 400);
  }

  const action = typeof payload.action === 'string' ? payload.action : 'get';

  // 1. Live database health check (non-PII aggregate stats only)
  if (action === 'health') {
    const { count: assessmentsCount, error: aErr } = await admin
      .from('career_guard_assessments')
      .select('id', { count: 'exact', head: true });
    const { count: scansCount, error: sErr } = await admin
      .from('career_guard_scan_results')
      .select('id', { count: 'exact', head: true });
    const { count: reportsCount, error: rErr } = await admin
      .from('career_guard_reports')
      .select('id', { count: 'exact', head: true });

    if (aErr || sErr || rErr) {
      return jsonResponse(
        {
          connected: false,
          error: aErr?.message || sErr?.message || rErr?.message || 'Database check failed',
          checkedAt: new Date().toISOString(),
        },
        500
      );
    }

    return jsonResponse({
      connected: true,
      checkedAt: new Date().toISOString(),
      tables: {
        career_guard_assessments: assessmentsCount ?? 0,
        career_guard_scan_results: scansCount ?? 0,
        career_guard_reports: reportsCount ?? 0,
      },
    });
  }

  // Require valid UUID + capability accessToken for retrieving or updating specific assessments
  const assessmentId = typeof payload.assessmentId === 'string' ? payload.assessmentId.trim() : '';
  const accessToken = typeof payload.accessToken === 'string' ? payload.accessToken.trim() : '';

  if (!/^[0-9a-f-]{36}$/i.test(assessmentId) || accessToken.length < 16) {
    return jsonResponse({ error: 'Valid assessmentId and accessToken are required.' }, 400);
  }

  const tokenHash = await sha256Hex(accessToken);

  const { data: row, error: fetchErr } = await admin
    .from('career_guard_assessments')
    .select(
      'id, access_token_hash, opportunity_type, company_name, source, questionnaire_answers, submitted_url, normalized_domain, risk_level, assessment_status, created_at, updated_at, expires_at'
    )
    .eq('id', assessmentId)
    .maybeSingle();

  if (fetchErr) {
    return jsonResponse({ error: fetchErr.message }, 500);
  }
  if (!row) {
    return jsonResponse({ error: 'Assessment record not found.' }, 404);
  }
  if (row.access_token_hash !== tokenHash) {
    return jsonResponse({ error: 'Access denied for this assessment record.' }, 403);
  }

  // Never include access_token_hash in response payload
  const safeAssessment = {
    id: row.id,
    opportunity_type: row.opportunity_type,
    company_name: row.company_name,
    source: row.source,
    questionnaire_answers: row.questionnaire_answers,
    submitted_url: row.submitted_url,
    normalized_domain: row.normalized_domain,
    risk_level: row.risk_level,
    assessment_status: row.assessment_status,
    created_at: row.created_at,
    updated_at: row.updated_at,
    expires_at: row.expires_at,
  };

  if (action === 'update') {
    const updatePatch: Record<string, unknown> = {};
    if (typeof payload.companyName === 'string') {
      updatePatch.company_name = payload.companyName.trim().slice(0, 160) || null;
    }
    if (typeof payload.sanitizedAnswers === 'object' && payload.sanitizedAnswers !== null) {
      updatePatch.questionnaire_answers = payload.sanitizedAnswers;
    }

    if (Object.keys(updatePatch).length === 0) {
      return jsonResponse({ error: 'No updatable fields provided.' }, 400);
    }

    const { data: updated, error: updErr } = await admin
      .from('career_guard_assessments')
      .update(updatePatch)
      .eq('id', assessmentId)
      .select('id, opportunity_type, company_name, source, questionnaire_answers, submitted_url, normalized_domain, risk_level, assessment_status, created_at, updated_at')
      .single();

    if (updErr) {
      return jsonResponse({ error: updErr.message }, 500);
    }

    return jsonResponse({ success: true, assessment: updated });
  }

  const { data: scans, error: scansErr } = await admin
    .from('career_guard_scan_results')
    .select(
      'id, scan_status, accessibility_status, rdap_info, verification_confidence, evidence_breakdown, domain_check, reputation_check, redirect_check, official_domain_match, company_verification, job_posting_inspection, application_destination, evidence_summary, evidence_sources, technical_findings, error_message, scanned_at'
    )
    .eq('assessment_id', assessmentId)
    .order('scanned_at', { ascending: false })
    .limit(5);

  if (scansErr) {
    return jsonResponse({ error: scansErr.message }, 500);
  }

  return jsonResponse({
    assessment: safeAssessment,
    scanResults: scans ?? [],
  });
});
