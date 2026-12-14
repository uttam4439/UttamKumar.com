/**
 * Supabase Edge Function: career-guard-report
 *
 * Accepts sanitized scam/suspicious-link community reports without storing user PII.
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const VALID_CATEGORIES = new Set([
  'phishing_impersonation',
  'upfront_payment_demand',
  'credential_harvesting',
  'broken_or_suspicious_redirect',
  'other',
]);

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
  if (req.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  const category = typeof body.reportCategory === 'string' && VALID_CATEGORIES.has(body.reportCategory)
    ? body.reportCategory
    : 'other';
  const description = typeof body.description === 'string' ? body.description.trim().slice(0, 1500) : '';
  const evidenceReference = typeof body.evidenceReference === 'string' ? body.evidenceReference.trim().slice(0, 400) : null;
  const assessmentId = typeof body.assessmentId === 'string' && /^[0-9a-f-]{36}$/i.test(body.assessmentId)
    ? body.assessmentId
    : null;

  if (!description) {
    return jsonResponse({ error: 'Description is required.' }, 400);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: 'Supabase persistence is not configured on the server.' }, 503);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey);
  const { data, error } = await admin
    .from('career_guard_reports')
    .insert({
      assessment_id: assessmentId,
      report_category: category,
      description,
      evidence_reference: evidenceReference,
    })
    .select('id, created_at')
    .single();

  if (error) {
    return jsonResponse({ error: error.message }, 500);
  }

  return jsonResponse({
    success: true,
    reportId: data.id,
    createdAt: data.created_at,
  });
});
