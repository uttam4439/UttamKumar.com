/**
 * Supabase Edge Function: career-guard-report
 *
 * Accepts sanitized scam/suspicious-link community reports without storing user PII.
 * Validates capability token if assessmentId is provided and enforces per-IP rate limiting.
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

const VALID_CATEGORIES = new Set([
  'phishing_impersonation',
  'upfront_payment_demand',
  'credential_harvesting',
  'broken_or_suspicious_redirect',
  'other',
]);

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REPORTS = 10;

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
    return jsonResponse({ error: 'Supabase database configuration unavailable.' }, 503);
  }

  // Persistent rate limit per IP hash
  const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'anonymous';
  const windowBucket = Math.floor(Date.now() / RATE_LIMIT_WINDOW_MS);
  const bucketKey = (await sha256Hex(`report:${clientIp}:${windowBucket}`)).slice(0, 32);

  const { data: limitRow } = await admin
    .from('career_guard_rate_limits')
    .select('request_count')
    .eq('bucket_key', bucketKey)
    .maybeSingle();

  if (limitRow && limitRow.request_count >= RATE_LIMIT_MAX_REPORTS) {
    return jsonResponse({ error: 'Too many reports submitted recently. Please try again later.' }, 429);
  }
  if (!limitRow) {
    await admin.from('career_guard_rate_limits').insert({
      bucket_key: bucketKey,
      request_count: 1,
      window_started_at: new Date().toISOString(),
    });
  } else {
    await admin
      .from('career_guard_rate_limits')
      .update({ request_count: limitRow.request_count + 1 })
      .eq('bucket_key', bucketKey);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  const category =
    typeof body.reportCategory === 'string' && VALID_CATEGORIES.has(body.reportCategory)
      ? body.reportCategory
      : 'other';
  const description = typeof body.description === 'string' ? body.description.trim().slice(0, 1500) : '';
  const evidenceReference =
    typeof body.evidenceReference === 'string' ? body.evidenceReference.trim().slice(0, 400) : null;

  let verifiedAssessmentId: string | null = null;
  if (typeof body.assessmentId === 'string' && /^[0-9a-f-]{36}$/i.test(body.assessmentId)) {
    const accessToken = typeof body.accessToken === 'string' ? body.accessToken.trim() : '';
    if (accessToken.length >= 16) {
      const tokenHash = await sha256Hex(accessToken);
      const { data: assessmentRow } = await admin
        .from('career_guard_assessments')
        .select('id, access_token_hash')
        .eq('id', body.assessmentId)
        .maybeSingle();

      if (assessmentRow && assessmentRow.access_token_hash === tokenHash) {
        verifiedAssessmentId = assessmentRow.id;
      }
    }
  }

  if (!description) {
    return jsonResponse({ error: 'Description is required.' }, 400);
  }

  const { data, error } = await admin
    .from('career_guard_reports')
    .insert({
      assessment_id: verifiedAssessmentId,
      report_category: category,
      description,
      evidence_reference: evidenceReference,
    })
    .select('id, status, created_at')
    .single();

  if (error || !data) {
    return jsonResponse({ error: error?.message || 'Failed to save report.' }, 500);
  }

  return jsonResponse({
    success: true,
    reportId: data.id,
    status: data.status,
    createdAt: data.created_at,
  });
});
