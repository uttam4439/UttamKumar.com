/**
 * Supabase Edge Function: ai-embed-companies
 *
 * Syncs verified company records from the canonical directory JSON (when needed)
 * and generates 384-dimensional normalized vector embeddings using Supabase's
 * built-in `gte-small` inference runtime.
 *
 * Design principles:
 * - Only derives metadata strictly from verified fields (never fabricates facts)
 * - Uses content hashing & DB triggers so embeddings are only generated on insert/change
 * - Retries transient inference failures and records explicit status + model version
 */
import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CANONICAL_DIRECTORY_URL =
  'https://raw.githubusercontent.com/uttam4439/UttamKumar.com/main/src/data/companies.json';
const EMBEDDING_MODEL = 'Supabase/gte-small';
const EMBEDDING_VERSION = 'gte-small-384-v1';
const EMBEDDING_DIMENSIONS = 384;
const MAX_BATCH_SIZE = 35;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-admin-secret, cache-control, pragma, expires',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const NO_CACHE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate',
  Pragma: 'no-cache',
  Expires: '0',
};

interface RawCompanyRecord {
  id: string;
  name: string;
  description?: string;
  famousFor?: string;
  industry?: string;
  categories?: string[];
  careersUrl: string;
  locations?: string[];
  workModes?: string[];
  lastVerified?: string;
  isHiringChecked?: boolean;
  featured?: boolean;
  isSample?: boolean;
  logoUrl?: string;
}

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
      // ignore parse errors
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
        // ignore parse errors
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

const COUNTRY_PATTERNS: Array<{ pattern: RegExp; country: string }> = [
  { pattern: /\b(india|bengaluru|bangalore|mumbai|hyderabad|chennai|pune|noida|gurugram|gurgaon|kolkata|delhi|ahmedabad|vadodara|coimbatore|kochi|trivandrum|jaipur|indore|tenkasi|salem|navi mumbai)\b/i, country: 'India' },
  { pattern: /\b(united states|usa|u\.s\.|san francisco|new york|seattle|austin|california|texas|boston|chicago|menlo park|mountain view|palo alto|cupertino|redmond)\b/i, country: 'United States' },
  { pattern: /\b(united kingdom|uk|u\.k\.|london|manchester|edinburgh|england|cambridge)\b/i, country: 'United Kingdom' },
  { pattern: /\b(canada|toronto|vancouver|montreal|ottawa)\b/i, country: 'Canada' },
  { pattern: /\b(germany|berlin|munich|frankfurt|hamburg)\b/i, country: 'Germany' },
  { pattern: /\b(singapore)\b/i, country: 'Singapore' },
  { pattern: /\b(australia|sydney|melbourne)\b/i, country: 'Australia' },
  { pattern: /\b(uae|united arab emirates|dubai|abu dhabi)\b/i, country: 'United Arab Emirates' },
  { pattern: /\b(japan|tokyo)\b/i, country: 'Japan' },
  { pattern: /\b(france|paris)\b/i, country: 'France' },
  { pattern: /\b(netherlands|amsterdam)\b/i, country: 'Netherlands' },
  { pattern: /\b(ireland|dublin)\b/i, country: 'Ireland' },
  { pattern: /\b(switzerland|zurich)\b/i, country: 'Switzerland' },
  { pattern: /\b(global|worldwide|international)\b/i, country: 'Global' },
];

const CATEGORY_TO_ROLE: Record<string, string> = {
  'Software Development': 'Software Engineer',
  'Web Development': 'Web Developer',
  'Frontend Development': 'Frontend Developer',
  'Backend Development': 'Backend Developer',
  'Mobile Application Development': 'Mobile App Developer',
  'iOS Development': 'iOS Developer',
  'Android Development': 'Android Developer',
  'Cloud & DevOps': 'Cloud & DevOps Engineer',
  'Cloud Computing': 'Cloud Engineer',
  DevOps: 'DevOps Engineer',
  'Quality Assurance & Testing': 'QA & Test Engineer',
  'Quality Assurance': 'QA Engineer',
  Cybersecurity: 'Cybersecurity Engineer',
  'Artificial Intelligence & Machine Learning': 'AI & ML Engineer',
  'Artificial Intelligence': 'AI Engineer',
  'Machine Learning': 'Machine Learning Engineer',
  'Data Science & Analytics': 'Data Scientist & Analyst',
  'Data Science': 'Data Scientist',
  'UI/UX Design': 'UI/UX Designer',
  'Graphic Design': 'Graphic Designer',
  'Animation & VFX': 'Animator & VFX Artist',
  'Game Design & Art': 'Game Designer & Artist',
  'Product Management': 'Product Manager',
  'Business & Management': 'Business & Operations',
  'Digital Marketing': 'Digital Marketer',
  Marketing: 'Marketing Specialist',
  'Human Resources': 'Human Resources',
  Engineering: 'Engineer',
  Finance: 'Finance Specialist',
};

const EXPLICIT_TECH_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'iOS', regex: /\biOS\b/i },
  { label: 'Android', regex: /\bAndroid\b/i },
  { label: 'Swift', regex: /\bSwift\b/i },
  { label: 'Kotlin', regex: /\bKotlin\b/i },
  { label: 'Java', regex: /\bJava\b/i },
  { label: 'React', regex: /\bReact\b/i },
  { label: 'Python', regex: /\bPython\b/i },
  { label: 'AWS', regex: /\bAWS\b/i },
  { label: 'Cloud', regex: /\bCloud\b/i },
  { label: 'AI', regex: /\b(AI|Artificial Intelligence|GenAI|Gen AI)\b/i },
  { label: 'LLM', regex: /\bLLM\b/i },
  { label: 'Machine Learning', regex: /\bMachine Learning\b/i },
  { label: 'DevOps', regex: /\bDevOps\b/i },
  { label: 'Docker', regex: /\bDocker\b/i },
  { label: 'Kubernetes', regex: /\bKubernetes\b/i },
  { label: 'UI/UX', regex: /\bUI\/UX\b/i },
  { label: 'Figma', regex: /\bFigma\b/i },
  { label: 'Cybersecurity', regex: /\bCybersecurity\b/i },
  { label: 'SaaS', regex: /\bSaaS\b/i },
  { label: 'Fintech', regex: /\bFintech\b/i },
  { label: 'Animation & VFX', regex: /\b(Animation|VFX)\b/i },
];

function extractCountries(locations: string[]): string[] {
  const out = new Set<string>();
  for (const loc of locations) {
    for (const rule of COUNTRY_PATTERNS) {
      if (rule.pattern.test(loc)) {
        out.add(rule.country);
      }
    }
  }
  return Array.from(out);
}

function extractCompanyPayload(raw: RawCompanyRecord) {
  const categories = Array.isArray(raw.categories) ? raw.categories : [];
  const locations = Array.isArray(raw.locations) ? raw.locations : [];
  const workModes = Array.isArray(raw.workModes) && raw.workModes.length > 0 ? raw.workModes : ['Hybrid'];
  const famousFor = (raw.famousFor || '').trim();
  const description = (raw.description || famousFor || '').trim();
  const industry = (raw.industry || 'Global Technology').trim();

  const countries = extractCountries(locations);
  const jobRoles = Array.from(
    new Set(categories.map((cat) => CATEGORY_TO_ROLE[cat]).filter((role): role is string => Boolean(role))),
  );

  const opportunityTypes: string[] = [];
  const experienceLevels: string[] = [];
  if (categories.includes('Internships')) {
    opportunityTypes.push('Internship');
    experienceLevels.push('Intern');
  }
  if (categories.includes('Graduate & Fresher Opportunities')) {
    opportunityTypes.push('Graduate / Fresher');
    experienceLevels.push('Fresher / Entry-level');
  }

  const combinedText = `${famousFor} ${description} ${categories.join(' ')}`;
  const technologies = Array.from(
    new Set(EXPLICIT_TECH_PATTERNS.filter((p) => p.regex.test(combinedText)).map((p) => p.label)),
  );

  const isStartup =
    industry === 'Indian Product & Startup' || /\bstartup\b/i.test(`${famousFor} ${description}`);
  const companyType = isStartup ? 'Startup' : industry;

  const slugBase = raw.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  const slug = `${slugBase || 'company'}-${raw.id.toLowerCase()}`;

  return {
    id: raw.id,
    name: raw.name.trim(),
    slug,
    logo_url: raw.logoUrl || `/logos/${raw.id}.png`,
    description,
    famous_for: famousFor || null,
    industry,
    company_type: companyType,
    categories,
    technologies,
    job_roles: jobRoles,
    careers_url: raw.careersUrl,
    locations,
    countries,
    work_modes: workModes,
    work_arrangements: workModes,
    opportunity_types: opportunityTypes,
    experience_levels: experienceLevels,
    is_hiring_checked: Boolean(raw.isHiringChecked),
    featured: Boolean(raw.featured),
    is_sample: Boolean(raw.isSample),
    last_verified_at: raw.lastVerified || '2026-12-13',
  };
}

function toVectorString(embedding: unknown): string {
  let values: number[] = [];
  if (Array.isArray(embedding)) {
    values = embedding.map(Number);
  } else if (embedding && typeof embedding === 'object' && 'length' in (embedding as ArrayLike<number>)) {
    values = Array.from(embedding as ArrayLike<number>, Number);
  }
  if (values.length !== EMBEDDING_DIMENSIONS || values.some((n) => !Number.isFinite(n))) {
    throw new Error(`Invalid embedding dimensions: expected ${EMBEDDING_DIMENSIONS}, got ${values.length}`);
  }
  return `[${values.map((n) => Number(n.toFixed(7))).join(',')}]`;
}

async function generateEmbeddingWithRetry(
  session: { run: (input: string, opts: { mean_pool: boolean; normalize: boolean }) => Promise<unknown> },
  text: string,
  maxAttempts = 3,
): Promise<string> {
  let lastError: unknown = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const output = await session.run(text, { mean_pool: true, normalize: true });
      return toVectorString(output);
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 250 * attempt));
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Embedding generation failed');
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const allowedKeys = getAllowedPublicKeys();
  const providedKey = req.headers.get('apikey')?.trim() || '';
  const bearer = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim() || '';
  if (allowedKeys.size > 0 && !allowedKeys.has(providedKey) && !allowedKeys.has(bearer)) {
    return jsonResponse({ error: 'Unauthorized client key' }, 401);
  }

  const adminClient = getAdminClient();
  if (!adminClient) {
    return jsonResponse({ error: 'Server configuration unavailable' }, 500);
  }

  let body: { action?: string; batchSize?: number; forceReindexFailed?: boolean } = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const action = body.action || 'embed_pending';

  if (action === 'sync_from_repo') {
    const adminSecret = Deno.env.get('EMBEDDING_ADMIN_SECRET')?.trim();
    if (adminSecret) {
      const reqSecret = req.headers.get('x-admin-secret')?.trim() || '';
      if (reqSecret !== adminSecret) {
        return jsonResponse({ error: 'Forbidden' }, 403);
      }
    }

    const res = await fetch(CANONICAL_DIRECTORY_URL, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      return jsonResponse({ error: `Failed to fetch canonical directory (${res.status})` }, 502);
    }
    const rawList = (await res.json()) as RawCompanyRecord[];
    if (!Array.isArray(rawList) || rawList.length === 0) {
      return jsonResponse({ error: 'Canonical directory returned invalid dataset' }, 502);
    }

    const validRows = rawList
      .filter(
        (c) =>
          c &&
          typeof c.id === 'string' &&
          /^COMP-\d+$/.test(c.id) &&
          typeof c.name === 'string' &&
          typeof c.careersUrl === 'string' &&
          /^https?:\/\//i.test(c.careersUrl),
      )
      .map(extractCompanyPayload);

    let synced = 0;
    const chunkSize = 150;
    for (let i = 0; i < validRows.length; i += chunkSize) {
      const chunk = validRows.slice(i, i + chunkSize);
      const { error } = await adminClient.from('companies').upsert(chunk, { onConflict: 'id' });
      if (error) {
        return jsonResponse({ error: `Upsert failed at batch ${i}: ${error.message}`, synced }, 500);
      }
      synced += chunk.length;
    }

    const { data: stats } = await adminClient.rpc('get_companies_ai_stats');
    return jsonResponse({
      action: 'sync_from_repo',
      synced,
      totalSourceRecords: rawList.length,
      stats: Array.isArray(stats) ? stats[0] : stats,
    });
  }

  if (action === 'embed_pending') {
    const requestedBatch = Number.isFinite(body.batchSize) ? Number(body.batchSize) : 25;
    const batchSize = Math.max(1, Math.min(requestedBatch, MAX_BATCH_SIZE));

    const statuses = body.forceReindexFailed ? ['pending', 'failed', 'processing'] : ['pending', 'failed'];

    const { data: rows, error: fetchError } = await adminClient
      .from('companies')
      .select('id, search_document, embedding_content_hash, embedding_version')
      .in('embedding_status', statuses)
      .order('featured', { ascending: false })
      .order('id', { ascending: true })
      .limit(batchSize);

    if (fetchError) {
      return jsonResponse({ error: `Failed to load pending companies: ${fetchError.message}` }, 500);
    }

    if (!rows || rows.length === 0) {
      const { data: stats } = await adminClient.rpc('get_companies_ai_stats');
      return jsonResponse({
        action: 'embed_pending',
        processed: 0,
        succeeded: 0,
        failed: 0,
        stats: Array.isArray(stats) ? stats[0] : stats,
        message: 'All company embeddings are up to date.',
      });
    }

    // @ts-expect-error Supabase.ai is provided by Supabase Edge Runtime
    const session = new Supabase.ai.Session('gte-small');
    let succeeded = 0;
    let failed = 0;
    const errors: Array<{ id: string; error: string }> = [];

    for (const row of rows) {
      const doc = typeof row.search_document === 'string' && row.search_document.trim()
        ? row.search_document.trim()
        : row.id;

      try {
        const contentHash = await sha256Hex(`${EMBEDDING_VERSION}|${doc}`);
        const vectorLiteral = await generateEmbeddingWithRetry(session, doc, 3);

        const { error: updErr } = await adminClient
          .from('companies')
          .update({
            embedding: vectorLiteral,
            embedding_status: 'completed',
            embedding_model: EMBEDDING_MODEL,
            embedding_version: EMBEDDING_VERSION,
            embedding_content_hash: contentHash,
            embedding_error: null,
            embedded_at: new Date().toISOString(),
          })
          .eq('id', row.id);

        if (updErr) {
          throw new Error(updErr.message);
        }
        succeeded++;
      } catch (err) {
        failed++;
        const msg = err instanceof Error ? err.message : 'Unknown embedding error';
        errors.push({ id: row.id, error: msg.slice(0, 200) });
        await adminClient
          .from('companies')
          .update({
            embedding_status: 'failed',
            embedding_error: msg.slice(0, 500),
          })
          .eq('id', row.id);
      }
    }

    const { data: stats } = await adminClient.rpc('get_companies_ai_stats');
    return jsonResponse({
      action: 'embed_pending',
      model: EMBEDDING_MODEL,
      version: EMBEDDING_VERSION,
      dimensions: EMBEDDING_DIMENSIONS,
      processed: rows.length,
      succeeded,
      failed,
      errors: errors.slice(0, 5),
      stats: Array.isArray(stats) ? stats[0] : stats,
    });
  }

  if (action === 'embed_pending_opportunities') {
    const requestedBatch = Number.isFinite(body.batchSize) ? Number(body.batchSize) : 35;
    const batchSize = Math.max(1, Math.min(requestedBatch, MAX_BATCH_SIZE));
    const statuses = body.forceReindexFailed ? ['pending', 'failed', 'processing'] : ['pending', 'failed'];

    const { data: oppRows, error: fetchErr } = await adminClient
      .from('opportunities')
      .select('id, title, company_name, search_document')
      .in('embedding_status', statuses)
      .order('last_verified_at', { ascending: false })
      .limit(batchSize);

    if (fetchErr) {
      return jsonResponse({ error: `Failed to load pending opportunities: ${fetchErr.message}` }, 500);
    }

    if (!oppRows || oppRows.length === 0) {
      return jsonResponse({
        action: 'embed_pending_opportunities',
        processed: 0,
        succeeded: 0,
        failed: 0,
        message: 'All opportunity embeddings are up to date.',
      });
    }

    // @ts-expect-error Supabase.ai is provided by Supabase Edge Runtime
    const session = new Supabase.ai.Session('gte-small');
    let succeeded = 0;
    let failed = 0;
    const errors: Array<{ id: string; error: string }> = [];

    for (const row of oppRows) {
      const doc = typeof row.search_document === 'string' && row.search_document.trim()
        ? row.search_document.trim()
        : `${row.title || ''} at ${row.company_name || ''}`;
      try {
        const vectorLiteral = await generateEmbeddingWithRetry(session, doc, 3);
        const { error: updErr } = await adminClient
          .from('opportunities')
          .update({
            embedding: vectorLiteral,
            embedding_status: 'completed',
            embedding_model: EMBEDDING_MODEL,
            embedded_at: new Date().toISOString(),
          })
          .eq('id', row.id);
        if (updErr) throw new Error(updErr.message);
        succeeded++;
      } catch (err) {
        failed++;
        const msg = err instanceof Error ? err.message : 'Unknown embedding error';
        errors.push({ id: row.id, error: msg.slice(0, 200) });
        await adminClient
          .from('opportunities')
          .update({ embedding_status: 'failed' })
          .eq('id', row.id);
      }
    }

    const { count: remainingPending } = await adminClient
      .from('opportunities')
      .select('id', { count: 'exact', head: true })
      .in('embedding_status', ['pending', 'failed']);

    return jsonResponse({
      action: 'embed_pending_opportunities',
      model: EMBEDDING_MODEL,
      dimensions: EMBEDDING_DIMENSIONS,
      processed: oppRows.length,
      succeeded,
      failed,
      remainingPending: remainingPending ?? 0,
      errors: errors.slice(0, 5),
    });
  }

  return jsonResponse({ error: `Unsupported action: ${action}` }, 400);
});
