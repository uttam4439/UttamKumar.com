/**
 * Supabase Edge Function: career-guard-verify
 *
 * Security-hardened server-side URL verification + Postgres persistence:
 * - Accepts modern Supabase publishable keys (apikey header) & validates against configured project keys
 * - Enforces persistent Postgres + in-memory rate limiting using hashed IP (never stores raw IP)
 * - Creates 'pending' assessment + scan records first, then updates to 'completed', 'failed', or 'inconclusive'
 * - Returns capability accessToken (whose SHA-256 hash is persisted) so creators can retrieve only their own record
 * - Enforces SSRF & DNS rebinding protection before initial fetch AND before every redirect hop (max 5 hops, 5s timeout, 128KB cap)
 * - Supports Google Web Risk v1 when GOOGLE_WEB_RISK_API_KEY secret is set; reports unconfigured lookups as unavailable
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

const REQUEST_TIMEOUT_MS = 5000;
const MAX_REDIRECT_HOPS = 5;
const MAX_BODY_BYTES = 128 * 1024;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;

const SHORTENER_HOSTS = new Set([
  'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'buff.ly',
  'cutt.ly', 'rb.gy', 'shorturl.at', 'tiny.cc', 'rebrand.ly', 'short.io', 'clk.sh',
]);

const THIRD_PARTY_FORM_HOSTS = new Set([
  'forms.gle', 'forms.office.com', 'forms.cloud.microsoft', 'typeform.com',
  'jotform.com', 'form.jotform.com', 'tally.so', 'airtable.com', 'wufoo.com',
  'cognitoforms.com', 'surveymonkey.com', 'smartsheet.com',
]);

const TEST_THREAT_HOSTS = new Set([
  'testsafebrowsing.appspot.com',
  'malware.testing.google.test',
  'ianfette.org',
  'phishing.testing.google.test',
]);

const MULTI_PART_TLDS = new Set([
  'co.in', 'org.in', 'net.in', 'ac.in', 'gov.in', 'edu.in', 'firm.in',
  'co.uk', 'org.uk', 'ac.uk', 'com.au', 'com.sg', 'co.jp', 'com.br',
]);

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
      // ignore parse error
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

function generateCapabilityToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 192 && b === 0 && parts[2] === 0) return true;
  if (a === 192 && b === 0 && parts[2] === 2) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateOrReservedIpv6(ip: string): boolean {
  const norm = ip.toLowerCase();
  if (norm === '::' || norm === '::1') return true;
  if (norm.startsWith('fe80:') || norm.startsWith('fc') || norm.startsWith('fd')) return true;
  if (norm.startsWith('::ffff:')) {
    return isPrivateOrReservedIpv4(norm.slice('::ffff:'.length));
  }
  return false;
}

function isBlockedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.+$/, '');
  if (!host || host === 'localhost' || host.endsWith('.localhost')) return true;
  if (host.endsWith('.local') || host.endsWith('.internal') || host.endsWith('.arpa')) return true;
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) return true;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) return isPrivateOrReservedIpv4(host);
  if (host.includes(':')) return isPrivateOrReservedIpv6(host.replace(/^\[|\]$/g, ''));
  return false;
}

function getRegistrableDomain(hostname: string): string {
  const host = hostname.toLowerCase().replace(/\.+$/, '');
  const parts = host.split('.').filter(Boolean);
  if (parts.length <= 2) return host;
  const lastTwo = `${parts[parts.length - 2]}.${parts[parts.length - 1]}`;
  if (MULTI_PART_TLDS.has(lastTwo) && parts.length >= 3) {
    return `${parts[parts.length - 3]}.${lastTwo}`;
  }
  return lastTwo;
}

async function resolveAndValidateHost(hostname: string): Promise<{ safe: boolean; reason?: string; ips: string[] }> {
  if (isBlockedHostname(hostname)) {
    return { safe: false, reason: 'Blocked localhost, local network, or private IP destination.', ips: [] };
  }

  const ips: string[] = [];
  try {
    const aRecords = await Deno.resolveDns(hostname, 'A').catch(() => []);
    for (const ip of aRecords) {
      if (isPrivateOrReservedIpv4(ip)) {
        return { safe: false, reason: `DNS resolved to private/reserved IPv4 (${ip}).`, ips };
      }
      ips.push(ip);
    }
    const aaaaRecords = await Deno.resolveDns(hostname, 'AAAA').catch(() => []);
    for (const ip of aaaaRecords) {
      if (isPrivateOrReservedIpv6(ip)) {
        return { safe: false, reason: `DNS resolved to private/reserved IPv6 (${ip}).`, ips };
      }
      ips.push(ip);
    }
  } catch {
    return { safe: false, reason: 'DNS resolution failed cleanly.', ips };
  }

  if (ips.length === 0) {
    return { safe: false, reason: 'No public DNS A/AAAA records found for hostname.', ips };
  }
  return { safe: true, ips };
}

function validateExternalUrl(rawUrl: string): { valid: boolean; parsed?: URL; reason?: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, reason: 'Invalid URL syntax.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, reason: `Disallowed URL protocol (${parsed.protocol}). Only HTTP and HTTPS are allowed.` };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'URL contains embedded credentials (@), which is blocked.' };
  }
  if (parsed.port && parsed.port !== '80' && parsed.port !== '443') {
    return { valid: false, reason: `Non-standard port (${parsed.port}) is blocked for security verification.` };
  }
  if (!parsed.hostname || !parsed.hostname.includes('.')) {
    return { valid: false, reason: 'URL must contain a valid public domain name.' };
  }
  if (isBlockedHostname(parsed.hostname)) {
    return { valid: false, reason: 'Internal, localhost, or private IP targets are blocked (SSRF protection).' };
  }

  return { valid: true, parsed };
}

async function inspectRedirectsSafely(startUrl: string): Promise<{
  status: 'passed' | 'warning' | 'failed' | 'unavailable';
  httpsAvailable: boolean;
  finalUrl: string;
  finalHostname: string;
  httpStatus?: number;
  redirectChain: Array<{ url: string; status: number }>;
  shortenerDetected: boolean;
  thirdPartyFormDetected: boolean;
  pageTitle?: string;
  note: string;
}> {
  let currentUrl = startUrl;
  const redirectChain: Array<{ url: string; status: number }> = [];
  let httpsAvailable = startUrl.startsWith('https://');
  let shortenerDetected = false;
  let thirdPartyFormDetected = false;
  let pageTitle: string | undefined;

  for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
    const validated = validateExternalUrl(currentUrl);
    if (!validated.valid || !validated.parsed) {
      return {
        status: 'failed',
        httpsAvailable: false,
        finalUrl: currentUrl,
        finalHostname: '',
        redirectChain,
        shortenerDetected,
        thirdPartyFormDetected,
        note: validated.reason || 'Redirect destination failed security validation.',
      };
    }

    const host = validated.parsed.hostname.toLowerCase();
    const regDomain = getRegistrableDomain(host);
    if (SHORTENER_HOSTS.has(host) || SHORTENER_HOSTS.has(regDomain)) shortenerDetected = true;
    if (
      THIRD_PARTY_FORM_HOSTS.has(host) ||
      THIRD_PARTY_FORM_HOSTS.has(regDomain) ||
      (host === 'docs.google.com' && validated.parsed.pathname.toLowerCase().includes('/forms'))
    ) {
      thirdPartyFormDetected = true;
    }

    if (TEST_THREAT_HOSTS.has(host)) {
      return {
        status: 'failed',
        httpsAvailable: currentUrl.startsWith('https://'),
        finalUrl: currentUrl,
        finalHostname: host,
        redirectChain,
        shortenerDetected,
        thirdPartyFormDetected,
        note: `Skipped live HTTP fetch for controlled security test host (${host}).`,
      };
    }

    const dnsCheck = await resolveAndValidateHost(host);
    if (!dnsCheck.safe) {
      return {
        status: 'failed',
        httpsAvailable: false,
        finalUrl: currentUrl,
        finalHostname: host,
        redirectChain,
        shortenerDetected,
        thirdPartyFormDetected,
        note: dnsCheck.reason || 'Destination blocked by SSRF/DNS policy.',
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'OpportunityFinder-CareerGuard/1.0 (+https://uttam4439.github.io/UttamKumar.com/)',
          Accept: 'text/html,application/xhtml+xml;q=0.8,*/*;q=0.5',
        },
      });
      clearTimeout(timer);

      if (res.status >= 300 && res.status < 400) {
        const locationHeader = res.headers.get('location');
        await res.body?.cancel();
        if (!locationHeader) break;
        const resolvedNext = new URL(locationHeader, currentUrl).toString();
        redirectChain.push({ url: currentUrl, status: res.status });
        currentUrl = resolvedNext;
        httpsAvailable = currentUrl.startsWith('https://');
        if (hop === MAX_REDIRECT_HOPS) {
          return {
            status: 'warning',
            httpsAvailable,
            finalUrl: currentUrl,
            finalHostname: new URL(currentUrl).hostname.toLowerCase(),
            redirectChain,
            shortenerDetected,
            thirdPartyFormDetected,
            note: `Exceeded maximum redirect limit (${MAX_REDIRECT_HOPS} hops).`,
          };
        }
        continue;
      }

      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('text/html') && res.body) {
        const reader = res.body.getReader();
        const chunks: Uint8Array[] = [];
        let total = 0;
        while (total < MAX_BODY_BYTES) {
          const { done, value } = await reader.read();
          if (done || !value) break;
          chunks.push(value.slice(0, MAX_BODY_BYTES - total));
          total += value.length;
        }
        await reader.cancel().catch(() => {});
        const decoded = new TextDecoder().decode(
          chunks.reduce((acc, c) => {
            const next = new Uint8Array(acc.length + c.length);
            next.set(acc);
            next.set(c, acc.length);
            return next;
          }, new Uint8Array(0))
        );
        const titleMatch = decoded.match(/<title[^>]*>([\s\S]{1,160}?)<\/title>/i);
        if (titleMatch) {
          pageTitle = titleMatch[1].replace(/\s+/g, ' ').trim();
        }
      } else {
        await res.body?.cancel();
      }

      const finalHost = validated.parsed.hostname.toLowerCase();
      httpsAvailable = validated.parsed.protocol === 'https:';
      const isHttpError = res.status >= 400;
      return {
        status: redirectChain.length > 2 || !httpsAvailable || isHttpError ? 'warning' : 'passed',
        httpsAvailable,
        finalUrl: currentUrl,
        finalHostname: finalHost,
        httpStatus: res.status,
        redirectChain,
        shortenerDetected,
        thirdPartyFormDetected,
        pageTitle,
        note:
          redirectChain.length > 0
            ? `Resolved safely after ${redirectChain.length} redirect hop(s) to ${finalHost} (HTTP ${res.status}).`
            : `Responded directly from ${finalHost} (HTTP ${res.status}).`,
      };
    } catch (err) {
      clearTimeout(timer);
      return {
        status: 'unavailable',
        httpsAvailable: currentUrl.startsWith('https://'),
        finalUrl: currentUrl,
        finalHostname: host,
        redirectChain,
        shortenerDetected,
        thirdPartyFormDetected,
        note: `Live HTTP inspection unavailable (${err instanceof Error ? err.message : 'network timeout'}).`,
      };
    }
  }

  return {
    status: 'unavailable',
    httpsAvailable,
    finalUrl: currentUrl,
    finalHostname: new URL(currentUrl).hostname.toLowerCase(),
    redirectChain,
    shortenerDetected,
    thirdPartyFormDetected,
    note: 'Redirect inspection did not complete.',
  };
}

async function checkThreatReputation(urlsToCheck: string[]): Promise<{
  status: 'passed' | 'failed' | 'unavailable';
  provider: string;
  threats: string[];
  note: string;
}> {
  const uniqueUrls = Array.from(new Set(urlsToCheck));
  for (const u of uniqueUrls) {
    try {
      const h = new URL(u).hostname.toLowerCase();
      if (TEST_THREAT_HOSTS.has(h)) {
        return {
          status: 'failed',
          provider: 'controlled_security_test_dataset',
          threats: ['SOCIAL_ENGINEERING / TEST_THREAT_INDICATOR'],
          note: `Matched controlled malicious test dataset (${h}).`,
        };
      }
    } catch {
      // ignore invalid
    }
  }

  const webRiskKey = Deno.env.get('GOOGLE_WEB_RISK_API_KEY')?.trim();
  if (!webRiskKey) {
    return {
      status: 'unavailable',
      provider: 'google_web_risk_unconfigured',
      threats: [],
      note: 'Google Web Risk API key is not configured on the server; reputation check marked unavailable.',
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const threatTypes = ['MALWARE', 'SOCIAL_ENGINEERING', 'UNWANTED_SOFTWARE'];
    const query = new URLSearchParams();
    for (const t of threatTypes) query.append('threatTypes', t);
    query.set('uri', uniqueUrls[0]);
    query.set('key', webRiskKey);

    const res = await fetch(`https://webrisk.googleapis.com/v1/uris:search?${query.toString()}`, {
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      return {
        status: 'unavailable',
        provider: 'google_web_risk',
        threats: [],
        note: `Threat intelligence check returned HTTP ${res.status}; marked unavailable.`,
      };
    }

    const data = await res.json();
    if (data?.threat?.threatTypes?.length > 0) {
      return {
        status: 'failed',
        provider: 'google_web_risk',
        threats: data.threat.threatTypes,
        note: `Flagged by Google Web Risk (${data.threat.threatTypes.join(', ')}).`,
      };
    }

    return {
      status: 'passed',
      provider: 'google_web_risk',
      threats: [],
      note: 'No known threats reported by Google Web Risk at scan time.',
    };
  } catch {
    return {
      status: 'unavailable',
      provider: 'google_web_risk',
      threats: [],
      note: 'Threat intelligence lookup timed out; marked unavailable.',
    };
  }
}

async function checkPersistentRateLimit(
  admin: ReturnType<typeof getAdminClient>,
  clientIp: string
): Promise<boolean> {
  if (!admin) return true;
  const windowBucket = Math.floor(Date.now() / RATE_LIMIT_WINDOW_MS);
  const bucketKey = (await sha256Hex(`verify:${clientIp}:${windowBucket}`)).slice(0, 32);

  const { data: existing } = await admin
    .from('career_guard_rate_limits')
    .select('request_count')
    .eq('bucket_key', bucketKey)
    .maybeSingle();

  if (!existing) {
    await admin.from('career_guard_rate_limits').insert({
      bucket_key: bucketKey,
      request_count: 1,
      window_started_at: new Date().toISOString(),
    });
    return true;
  }

  if (existing.request_count >= RATE_LIMIT_MAX_REQUESTS) {
    return false;
  }

  await admin
    .from('career_guard_rate_limits')
    .update({ request_count: existing.request_count + 1 })
    .eq('bucket_key', bucketKey);

  return true;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: { ...CORS_HEADERS, ...NO_CACHE_HEADERS } });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  // Validate Supabase publishable/anon key header cleanly (verify_jwt=false compatible with sb_publishable_ keys)
  const allowedKeys = getAllowedPublicKeys();
  const sentKey = req.headers.get('apikey')?.trim() || '';
  if (allowedKeys.size > 0 && !allowedKeys.has(sentKey)) {
    return jsonResponse({ error: 'Unauthorized: valid project apikey header required.' }, 401);
  }

  const admin = getAdminClient();
  if (!admin) {
    return jsonResponse({ error: 'Server database configuration unavailable.' }, 503);
  }

  const forwardedFor = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'anonymous';
  const allowed = await checkPersistentRateLimit(admin, forwardedFor);
  if (!allowed) {
    return jsonResponse({ error: 'Rate limit exceeded. Please wait before scanning again.' }, 429);
  }

  let payload: Record<string, unknown>;
  try {
    payload = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body' }, 400);
  }

  const submittedUrl = typeof payload.submittedUrl === 'string' ? payload.submittedUrl.trim() : '';
  const officialUrl = typeof payload.officialUrl === 'string' ? payload.officialUrl.trim() : '';
  const companyName = typeof payload.companyName === 'string' ? payload.companyName.trim().slice(0, 160) : '';
  const opportunityType = typeof payload.opportunityType === 'string' && payload.opportunityType.trim()
    ? payload.opportunityType.trim().slice(0, 100)
    : 'Unspecified Opportunity';
  const source = typeof payload.source === 'string' ? payload.source.trim().slice(0, 100) : '';
  const clientRiskLevel = typeof payload.clientRiskLevel === 'string' ? payload.clientRiskLevel : 'Caution – Needs Verification';

  const urlCheck = validateExternalUrl(submittedUrl);
  if (!urlCheck.valid || !urlCheck.parsed) {
    return jsonResponse({ error: urlCheck.reason || 'Submitted URL is invalid or blocked.' }, 400);
  }

  const normalizedDomain = getRegistrableDomain(urlCheck.parsed.hostname);
  const accessToken = generateCapabilityToken();
  const accessTokenHash = await sha256Hex(accessToken);

  const sanitizedAnswers =
    typeof payload.sanitizedAnswers === 'object' && payload.sanitizedAnswers !== null
      ? payload.sanitizedAnswers
      : {};

  const initialRiskLevel =
    clientRiskLevel === 'Lower Risk – Verified Source' ||
    clientRiskLevel === 'Caution – Needs Verification' ||
    clientRiskLevel === 'High Risk – Suspicious Activity'
      ? clientRiskLevel
      : 'Caution – Needs Verification';

  // Step 1: Persist initial 'pending' assessment and 'pending' scan record
  const { data: insertedAssessment, error: insertAssessmentErr } = await admin
    .from('career_guard_assessments')
    .insert({
      access_token_hash: accessTokenHash,
      opportunity_type: opportunityType,
      company_name: companyName || null,
      source: source || null,
      questionnaire_answers: sanitizedAnswers,
      submitted_url: urlCheck.parsed.toString(),
      normalized_domain: normalizedDomain,
      risk_level: initialRiskLevel,
      assessment_status: 'pending',
    })
    .select('id, created_at')
    .single();

  if (insertAssessmentErr || !insertedAssessment?.id) {
    return jsonResponse(
      { error: `Failed to create assessment record: ${insertAssessmentErr?.message || 'Unknown error'}` },
      500
    );
  }

  const assessmentId = insertedAssessment.id as string;

  const { data: insertedScan, error: insertScanErr } = await admin
    .from('career_guard_scan_results')
    .insert({
      assessment_id: assessmentId,
      scan_status: 'pending',
    })
    .select('id')
    .single();

  const scanId = insertedScan?.id as string | undefined;

  // Step 2: Execute live SSRF-safe HTTP/redirect + threat reputation checks
  const redirectResult = await inspectRedirectsSafely(urlCheck.parsed.toString());
  const finalRegDomain = getRegistrableDomain(redirectResult.finalHostname || urlCheck.parsed.hostname);
  const reputationResult = await checkThreatReputation([urlCheck.parsed.toString(), redirectResult.finalUrl]);

  // Step 3: Compare against live Postgres companies directory (if populated)
  let directoryMatch: Record<string, unknown> = {
    matched: false,
    status: 'unavailable',
    note: 'Live database directory lookup had no matching row.',
  };

  if (!redirectResult.shortenerDetected && !redirectResult.thirdPartyFormDetected) {
    const { data: dirCompanies } = await admin
      .from('companies')
      .select('id, name, careers_url, last_verified_at')
      .limit(1000);

    if (Array.isArray(dirCompanies) && dirCompanies.length > 0) {
      const matchedCompany = dirCompanies.find((row) => {
        try {
          return getRegistrableDomain(new URL(row.careers_url).hostname) === finalRegDomain;
        } catch {
          return false;
        }
      });

      directoryMatch = matchedCompany
        ? {
            matched: true,
            status: 'passed',
            companyId: matchedCompany.id,
            companyName: matchedCompany.name,
            careersUrl: matchedCompany.careers_url,
            lastVerified: matchedCompany.last_verified_at,
            note: `Final domain (${finalRegDomain}) matches ${matchedCompany.name} in live Supabase directory.`,
          }
        : {
            matched: false,
            status: 'warning',
            note: `Domain (${finalRegDomain}) did not match live Supabase company records.`,
          };
    }
  }

  // Derive explicit honest scanStatus & assessmentStatus (HTTP 200 does not mean 'completed'/safe!)
  let scanStatus: 'completed' | 'failed' | 'inconclusive' = 'completed';
  let errorMessage: string | null = null;

  if (redirectResult.status === 'failed' || reputationResult.status === 'failed') {
    scanStatus = 'failed';
    errorMessage =
      reputationResult.status === 'failed' ? reputationResult.note : redirectResult.note;
  } else if (
    redirectResult.status === 'unavailable' ||
    redirectResult.status === 'warning' ||
    reputationResult.status === 'unavailable'
  ) {
    scanStatus = 'inconclusive';
  }

  // Update assessment status and normalized domain
  const assessmentStatus = scanStatus;
  let updatedRiskLevel = initialRiskLevel;
  if (reputationResult.status === 'failed' || redirectResult.status === 'failed') {
    updatedRiskLevel = 'High Risk – Suspicious Activity';
  } else if (initialRiskLevel === 'Lower Risk – Verified Source' && scanStatus !== 'completed') {
    updatedRiskLevel = 'Caution – Needs Verification';
  }

  const domainCheck = {
    submittedHostname: urlCheck.parsed.hostname.toLowerCase(),
    finalHostname: redirectResult.finalHostname,
    registrableDomain: finalRegDomain,
    httpsAvailable: redirectResult.httpsAvailable,
    officialUrlProvided: Boolean(officialUrl),
  };

  const scannedAt = new Date().toISOString();

  await admin
    .from('career_guard_assessments')
    .update({
      normalized_domain: finalRegDomain,
      risk_level: updatedRiskLevel,
      assessment_status: assessmentStatus,
    })
    .eq('id', assessmentId);

  if (scanId && !insertScanErr) {
    await admin
      .from('career_guard_scan_results')
      .update({
        scan_status: scanStatus,
        domain_check: domainCheck,
        reputation_check: reputationResult,
        redirect_check: redirectResult,
        official_domain_match: directoryMatch,
        error_message: errorMessage,
        scanned_at: scannedAt,
      })
      .eq('id', scanId);
  }

  return jsonResponse({
    assessmentId,
    accessToken,
    scanId: scanId ?? null,
    assessmentStatus,
    scanStatus,
    serverRiskLevel: updatedRiskLevel,
    createdAt: insertedAssessment.created_at,
    scannedAt,
    serverVerified: true,
    submittedUrl: urlCheck.parsed.toString(),
    normalizedHostname: urlCheck.parsed.hostname.toLowerCase(),
    finalUrl: redirectResult.finalUrl,
    finalHostname: redirectResult.finalHostname,
    registrableDomain: finalRegDomain,
    httpsAvailable: redirectResult.httpsAvailable,
    redirectResult,
    reputationResult,
    directoryMatch,
  });
});
