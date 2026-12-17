import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

export type CheckStatus = 'passed' | 'warning' | 'failed' | 'unavailable';
export type EvidenceVerdict =
  | 'LEGITIMATE OPPORTUNITY'
  | 'LIKELY LEGITIMATE'
  | 'NEEDS CAUTION'
  | 'HIGH RISK'
  | 'UNABLE TO VERIFY';
export type RiskLevelLabel = 'Low' | 'Medium' | 'High' | 'Inconclusive';

export const REQUEST_TIMEOUT_MS = 4500;
export const MAX_REDIRECT_HOPS = 8;
export const MAX_BODY_BYTES = 384 * 1024;
export const RATE_LIMIT_WINDOW_MS = 60_000;
export const RATE_LIMIT_MAX_REQUESTS = 20;

export const SHORTENER_HOSTS = new Set([
  'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'buff.ly',
  'cutt.ly', 'rb.gy', 'shorturl.at', 'tiny.cc', 'rebrand.ly', 'short.io', 'clk.sh',
]);

export const THIRD_PARTY_FORM_HOSTS = new Set([
  'forms.gle', 'forms.office.com', 'forms.cloud.microsoft', 'typeform.com',
  'jotform.com', 'form.jotform.com', 'tally.so', 'airtable.com', 'wufoo.com',
  'cognitoforms.com', 'surveymonkey.com', 'smartsheet.com',
]);

export const CHAT_REDIRECT_HOSTS = new Set(['wa.me', 'api.whatsapp.com', 't.me', 'telegram.me']);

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

const PATH_TENANT_ATS_HOSTS: Record<string, string> = {
  'boards.greenhouse.io': 'Greenhouse',
  'job-boards.greenhouse.io': 'Greenhouse',
  'boards.eu.greenhouse.io': 'Greenhouse',
  'jobs.lever.co': 'Lever',
  'jobs.eu.lever.co': 'Lever',
  'jobs.ashbyhq.com': 'Ashby',
  'jobs.smartrecruiters.com': 'SmartRecruiters',
  'careers.smartrecruiters.com': 'SmartRecruiters',
  'apply.workable.com': 'Workable',
  'jobs.workable.com': 'Workable',
  'jobs.jobvite.com': 'Jobvite',
};

const SUBDOMAIN_TENANT_ATS_SUFFIXES: Array<{ suffix: string; name: string }> = [
  { suffix: '.myworkdayjobs.com', name: 'Workday' },
  { suffix: '.myworkdaysite.com', name: 'Workday' },
  { suffix: '.greenhouse.io', name: 'Greenhouse' },
  { suffix: '.lever.co', name: 'Lever' },
  { suffix: '.ashbyhq.com', name: 'Ashby' },
  { suffix: '.smartrecruiters.com', name: 'SmartRecruiters' },
  { suffix: '.workable.com', name: 'Workable' },
  { suffix: '.icims.com', name: 'iCIMS' },
  { suffix: '.bamboohr.com', name: 'BambooHR' },
  { suffix: '.recruitee.com', name: 'Recruitee' },
  { suffix: '.darwinbox.in', name: 'Darwinbox' },
  { suffix: '.keka.com', name: 'Keka' },
  { suffix: '.freshteam.com', name: 'Freshteam' },
  { suffix: '.zohorecruit.in', name: 'Zoho Recruit' },
  { suffix: '.zohorecruit.com', name: 'Zoho Recruit' },
  { suffix: '.taleo.net', name: 'Oracle Taleo' },
  { suffix: '.oraclecloud.com', name: 'Oracle Recruiting Cloud' },
  { suffix: '.successfactors.com', name: 'SAP SuccessFactors' },
  { suffix: '.successfactors.eu', name: 'SAP SuccessFactors' },
  { suffix: '.eightfold.ai', name: 'Eightfold AI' },
  { suffix: '.phenompeople.com', name: 'Phenom' },
  { suffix: '.brassring.com', name: 'BrassRing' },
];

const RISKY_TLDS = new Set(['tk', 'ml', 'ga', 'cf', 'gq', 'top', 'xyz', 'click', 'zip', 'mov', 'work', 'buzz']);
const KNOWN_BRAND_DOMAINS = [
  'google.com', 'microsoft.com', 'amazon.jobs', 'amazon.com', 'tcs.com', 'infosys.com',
  'wipro.com', 'accenture.com', 'flipkart.com', 'swiggy.com', 'zomato.com', 'phonepe.com',
  'razorpay.com', 'paytm.com', 'zoho.com', 'ibm.com', 'deloitte.com', 'oracle.com',
  'openai.com', 'anthropic.com', 'meta.com', 'apple.com', 'adobe.com', 'salesforce.com',
];

export function getAllowedPublicKeys(): Set<string> {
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

export function getAdminClient() {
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

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function generateCapabilityToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 192 && b === 0 && (parts[2] === 0 || parts[2] === 2)) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  return a >= 224;
}

function isPrivateOrReservedIpv6(ip: string): boolean {
  const norm = ip.toLowerCase();
  if (norm === '::' || norm === '::1') return true;
  if (norm.startsWith('fe80:') || norm.startsWith('fc') || norm.startsWith('fd')) return true;
  if (norm.startsWith('::ffff:')) return isPrivateOrReservedIpv4(norm.slice('::ffff:'.length));
  return false;
}

export function isBlockedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.+$/, '');
  if (!host || host === 'localhost' || host.endsWith('.localhost')) return true;
  if (host.endsWith('.local') || host.endsWith('.internal') || host.endsWith('.arpa')) return true;
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) return true;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) return isPrivateOrReservedIpv4(host);
  if (host.includes(':')) return isPrivateOrReservedIpv6(host.replace(/^\[|\]$/g, ''));
  return false;
}

export function getRegistrableDomain(hostname: string): string {
  const host = hostname.toLowerCase().replace(/\.+$/, '');
  const parts = host.split('.').filter(Boolean);
  if (parts.length <= 2) return host;
  const lastTwo = `${parts[parts.length - 2]}.${parts[parts.length - 1]}`;
  if (MULTI_PART_TLDS.has(lastTwo) && parts.length >= 3) return `${parts[parts.length - 3]}.${lastTwo}`;
  return lastTwo;
}

export function detectAtsFromUrl(parsedUrl: URL): { name: string; tenantSlug?: string } | null {
  const host = parsedUrl.hostname.toLowerCase().replace(/\.+$/, '');
  const segments = parsedUrl.pathname.split('/').filter(Boolean);
  if (PATH_TENANT_ATS_HOSTS[host]) {
    const slug = segments[0]?.toLowerCase();
    return {
      name: PATH_TENANT_ATS_HOSTS[host],
      tenantSlug: slug && !['jobs', 'careers', 'apply', 'embed'].includes(slug) ? slug : undefined,
    };
  }
  for (const entry of SUBDOMAIN_TENANT_ATS_SUFFIXES) {
    if (host.endsWith(entry.suffix)) {
      const sub = host.slice(0, -entry.suffix.length);
      const firstLabel = sub.split('.')[0]?.toLowerCase() ?? '';
      let tenantSlug = firstLabel.replace(/^careers-/, '').replace(/-careers$/, '');
      if (!tenantSlug || /^wd\d+$/.test(tenantSlug) || tenantSlug === 'jobs' || tenantSlug === 'careers') {
        tenantSlug = '';
      }
      if (!tenantSlug && segments[0]) {
        const seg0 = segments[0].toLowerCase();
        if (!['en-us', 'en', 'us-en', 'in-en', 'job', 'jobs', 'careers', 'search'].includes(seg0)) {
          tenantSlug = seg0;
        }
      }
      return { name: entry.name, tenantSlug: tenantSlug || undefined };
    }
  }
  return null;
}

export function analyzePathRoleShape(parsedUrl: URL): { looksLikeJobPath: boolean; looksLikeGenericHomepage: boolean } {
  const path = parsedUrl.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  const search = parsedUrl.search.toLowerCase();
  const segments = path.split('/').filter(Boolean);
  const hasJobQuery = /(?:^|[?&])(jobid|jid|gh_jid|postingid|reqid|requisitionid|vacancyid|id|job_id|job)=[a-z0-9_-]{2,}/i.test(search);
  const hasJobSeg =
    /\/(job|jobs|jobdetails|job-details|position|positions|requisition|vacancy|vacancies|opening|openings|role|roles|posting|career-opportunity)\/[a-z0-9_.-]{2,}/i.test(path) ||
    /\/jobdetails(?:\/|$)/i.test(path) ||
    /\/jobs\/view\/\d+/i.test(path) ||
    /\/job\/[^/]+/i.test(path);
  const hubTokens = new Set(['careers', 'career', 'jobs', 'about', 'in-en', 'en-us', 'us-en', 'global', 'india', 'home', 'openings', 'opportunities', 'applications', 'results']);
  const isGenericHub =
    !hasJobQuery && !hasJobSeg &&
    (path === '/' || (segments.length <= 4 && segments.every((s) => hubTokens.has(s) || /^[a-z]{2}-[a-z]{2}$/i.test(s))));
  return { looksLikeJobPath: hasJobQuery || hasJobSeg, looksLikeGenericHomepage: isGenericHub };
}

export function detectServerLookalikeOrSpoof(
  hostname: string,
  regDomain: string,
  companyNameInput: string,
  knownDomains: string[]
): string | null {
  const labels = hostname.split('.');
  if (labels.some((l) => l.startsWith('xn--'))) {
    return `Hostname "${hostname}" uses Punycode (xn--) characters that can spoof legitimate domains.`;
  }
  const stem = regDomain.split('.')[0] || regDomain;
  const normStem = stem.replace(/0/g, 'o').replace(/1/g, 'l').replace(/rn/g, 'm').replace(/vv/g, 'w').replace(/3/g, 'e').replace(/5/g, 's');
  const candidates = new Set<string>([...KNOWN_BRAND_DOMAINS, ...knownDomains]);

  for (const brand of candidates) {
    if (regDomain === brand) continue;
    const brandStem = brand.split('.')[0] || brand;
    if (brandStem.length < 3) continue;
    const subPart = labels.slice(0, Math.max(0, labels.length - 2)).join('.');
    if (subPart && subPart.includes(brandStem)) {
      return `Subdomain "${subPart}" references "${brandStem}" while hosted on unrelated domain "${regDomain}".`;
    }
    const brandBoundaryRx = new RegExp(`(^|[^a-z0-9])${brandStem}([^a-z0-9]|$)`, 'i');
    const hasBrandStem = brandStem.length >= 4 ? normStem.includes(brandStem) : brandBoundaryRx.test(normStem);
    if (
      normStem !== brandStem &&
      ((hasBrandStem && /(career|job|hire|hiring|apply|portal|intern|offer|verify|hr)/i.test(normStem)) ||
        (brandStem.length >= 4 && Math.abs(normStem.length - brandStem.length) <= 1 && normStem.replace(/[0-9]/g, '') === brandStem))
    ) {
      return `Domain "${regDomain}" closely resembles or impersonates "${brand}".`;
    }
  }

  const tld = labels[labels.length - 1] ?? '';
  const tokens = companyNameInput
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 4 && !['india', 'tech', 'technologies', 'services', 'solutions', 'global', 'group', 'private', 'limited', 'labs'].includes(t));

  for (const tok of tokens) {
    if (stem.includes(tok) && stem !== tok && (/(career|job|hire|hiring|apply|portal|intern|offer|verify|hr)/i.test(stem) || RISKY_TLDS.has(tld))) {
      return `Domain "${regDomain}" embeds company name "${tok}" in an unverified hiring/risky domain pattern.`;
    }
  }
  return null;
}

export function validateExternalUrl(rawUrl: string): { valid: boolean; parsed?: URL; reason?: string } {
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

export async function resolveDnsProfile(hostname: string) {
  if (isBlockedHostname(hostname)) {
    return { safe: false, resolved: false, hasA: false, hasAAAA: false, hasMX: false, hasSPF: false, ips: [] as string[], reason: 'Blocked localhost, local network, or private IP destination.' };
  }
  const attempt = async () => {
    const [aRes, aaaaRes, mxRes, txtRes] = await Promise.allSettled([
      Deno.resolveDns(hostname, 'A'),
      Deno.resolveDns(hostname, 'AAAA'),
      Deno.resolveDns(hostname, 'MX'),
      Deno.resolveDns(hostname, 'TXT'),
    ]);
    return {
      aRecords: aRes.status === 'fulfilled' ? aRes.value : [],
      aaaaRecords: aaaaRes.status === 'fulfilled' ? aaaaRes.value : [],
      mxRecords: mxRes.status === 'fulfilled' ? mxRes.value : [],
      txtRecords: txtRes.status === 'fulfilled' ? txtRes.value : [],
    };
  };

  let { aRecords, aaaaRecords, mxRecords, txtRecords } = await attempt();
  if (aRecords.length === 0 && aaaaRecords.length === 0) {
    ({ aRecords, aaaaRecords, mxRecords, txtRecords } = await attempt());
  }

  const ips: string[] = [];
  for (const ip of aRecords) {
    if (isPrivateOrReservedIpv4(ip)) {
      return { safe: false, resolved: false, hasA: true, hasAAAA: false, hasMX: mxRecords.length > 0, hasSPF: false, ips, reason: `DNS resolved to private/reserved IPv4 (${ip}).` };
    }
    ips.push(ip);
  }
  for (const ip of aaaaRecords) {
    if (isPrivateOrReservedIpv6(ip)) {
      return { safe: false, resolved: false, hasA: aRecords.length > 0, hasAAAA: true, hasMX: mxRecords.length > 0, hasSPF: false, ips, reason: `DNS resolved to private/reserved IPv6 (${ip}).` };
    }
    ips.push(ip);
  }
  const hasSPF = /v=spf1/i.test(txtRecords.flat().join(' '));
  if (ips.length === 0) {
    return { safe: false, resolved: false, hasA: false, hasAAAA: false, hasMX: mxRecords.length > 0, hasSPF, ips: [] as string[], reason: 'No public DNS A/AAAA records found for hostname.' };
  }
  return { safe: true, resolved: true, hasA: aRecords.length > 0, hasAAAA: aaaaRecords.length > 0, hasMX: mxRecords.length > 0, hasSPF, ips };
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'").replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_m, d) => {
      const code = Number(d);
      return Number.isFinite(code) && code >= 32 && code <= 126 ? String.fromCharCode(code) : ' ';
    });
}

function sanitizeText(input: string, maxLen = 200): string {
  return decodeHtmlEntities(input.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

export interface ParsedPageSignals {
  pageTitle?: string;
  ogTitle?: string;
  ogSiteName?: string;
  h1Text?: string;
  structuredDataFound: boolean;
  jobTitle?: string;
  hiringOrganizationName?: string;
  hiringOrganizationUrl?: string;
  descriptionPresent: boolean;
  location?: string;
  employmentType?: string;
  validThrough?: string;
  isExpiredBySchema: boolean;
  isExpiredByContent: boolean;
  hasPostingKeywords: boolean;
  applyButtonUrl?: string;
  suspiciousContentSignals: string[];
}

function extractJobPostingFromJsonLd(rawJson: string) {
  try {
    const parsed = JSON.parse(rawJson);
    const queue: unknown[] = Array.isArray(parsed) ? [...parsed] : [parsed];
    while (queue.length > 0) {
      const node = queue.shift();
      if (!node || typeof node !== 'object') continue;
      const obj = node as Record<string, unknown>;
      if (Array.isArray(obj['@graph'])) queue.push(...obj['@graph']);
      const types = Array.isArray(obj['@type']) ? obj['@type'] : [obj['@type']];
      if (types.some((t) => typeof t === 'string' && t.toLowerCase().includes('jobposting'))) {
        const title = typeof obj.title === 'string' ? sanitizeText(obj.title, 160) : typeof obj.name === 'string' ? sanitizeText(obj.name, 160) : undefined;
        let orgName: string | undefined;
        let orgUrl: string | undefined;
        if (typeof obj.hiringOrganization === 'string') orgName = sanitizeText(obj.hiringOrganization, 120);
        else if (obj.hiringOrganization && typeof obj.hiringOrganization === 'object') {
          const ho = obj.hiringOrganization as Record<string, unknown>;
          if (typeof ho.name === 'string') orgName = sanitizeText(ho.name, 120);
          if (typeof ho.sameAs === 'string') orgUrl = ho.sameAs.trim();
          else if (typeof ho.url === 'string') orgUrl = ho.url.trim();
        }
        let location: string | undefined;
        const jobLoc = Array.isArray(obj.jobLocation) ? obj.jobLocation[0] : obj.jobLocation;
        if (jobLoc && typeof jobLoc === 'object') {
          const addr = (jobLoc as Record<string, unknown>).address;
          if (typeof addr === 'string') location = sanitizeText(addr, 120);
          else if (addr && typeof addr === 'object') {
            const aObj = addr as Record<string, unknown>;
            const locParts = [aObj.addressLocality, aObj.addressRegion, aObj.addressCountry]
              .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
              .map((v) => sanitizeText(v, 40));
            if (locParts.length > 0) location = locParts.join(', ');
          }
        } else if (typeof obj.jobLocationType === 'string') location = sanitizeText(obj.jobLocationType, 60);

        const employmentType = Array.isArray(obj.employmentType)
          ? obj.employmentType.filter((v): v is string => typeof v === 'string').join(', ').slice(0, 80)
          : typeof obj.employmentType === 'string' ? sanitizeText(obj.employmentType, 80) : undefined;
        const desc = typeof obj.description === 'string' ? obj.description.trim() : '';
        return {
          found: true, title, orgName, orgUrl, descriptionPresent: desc.length >= 40, location, employmentType,
          validThrough: typeof obj.validThrough === 'string' ? obj.validThrough.trim() : undefined,
          url: typeof obj.url === 'string' ? obj.url.trim() : undefined,
        };
      }
    }
  } catch { /* ignore malformed json-ld */ }
  return null;
}

function inspectHtmlContentSafely(html: string, baseUrl: string): ParsedPageSignals {
  const titleMatch = html.match(/<title[^>]*>([\s\S]{1,220}?)<\/title>/i);
  const pageTitle = titleMatch ? sanitizeText(titleMatch[1], 180) : undefined;
  const getMeta = (attr: string, val: string): string | undefined => {
    const re = new RegExp(`<meta[^>]+(?:${attr})=["']${val}["'][^>]+content=["']([\\s\\S]{1,350}?)["'][^>]*>|<meta[^>]+content=["']([\\s\\S]{1,350}?)["'][^>]+(?:${attr})=["']${val}["'][^>]*>`, 'i');
    const m = html.match(re);
    const raw = m?.[1] || m?.[2];
    return raw ? sanitizeText(raw, 220) : undefined;
  };
  const ogTitle = getMeta('property|name', 'og:title') || getMeta('name', 'twitter:title');
  const ogSiteName = getMeta('property', 'og:site_name');
  const metaDescription = getMeta('name|property', 'description') || getMeta('property', 'og:description');
  const h1Match = html.match(/<h1[^>]*>([\s\S]{1,220}?)<\/h1>/i);
  const h1Text = h1Match ? sanitizeText(h1Match[1], 180) : undefined;

  let jsonLdResult: ReturnType<typeof extractJobPostingFromJsonLd> = null;
  const ldRegex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]{10,45000}?)<\/script>/gi;
  let ldMatch: RegExpExecArray | null;
  while ((ldMatch = ldRegex.exec(html)) !== null) {
    const candidate = extractJobPostingFromJsonLd(ldMatch[1]);
    if (candidate?.found) { jsonLdResult = candidate; break; }
  }

  let isExpiredBySchema = false;
  if (jsonLdResult?.validThrough) {
    const ts = Date.parse(jsonLdResult.validThrough);
    if (Number.isFinite(ts) && ts < Date.now()) isExpiredBySchema = true;
  }

  const visibleText = decodeHtmlEntities(
    html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<svg[\s\S]*?<\/svg>/gi, ' ').replace(/<[^>]+>/g, ' ')
  ).replace(/\s+/g, ' ').trim().slice(0, 32_000);

  const isExpiredByContent = [
    /\bthis (?:job|position|role|posting|opening) (?:is no longer available|has been filled|has expired|is closed)\b/i,
    /\bno longer accepting applications\b/i, /\bjob posting not found\b/i,
    /\bthe job you are looking for does not exist\b/i, /\bthis requisition has closed\b/i,
  ].some((rx) => rx.test(visibleText));

  const postingSignalsCount = [
    /\b(responsibilities|key responsibilities|what you will do|role overview)\b/i.test(visibleText),
    /\b(qualifications|requirements|required skills|preferred qualifications|must have)\b/i.test(visibleText),
    /\b(apply now|apply for this job|submit application|apply online)\b/i.test(visibleText),
    /\b(full[- ]time|part[- ]time|internship|hybrid|remote|job id|requisition)\b/i.test(visibleText),
  ].filter(Boolean).length;

  let applyButtonUrl: string | undefined;
  const anchorRegex = /<a\b([^>]*)href=["']([^"'#]{4,500})["']([^>]*)>([\s\S]{0,180}?)<\/a>/gi;
  let aMatch: RegExpExecArray | null;
  while ((aMatch = anchorRegex.exec(html)) !== null) {
    const attrs = `${aMatch[1]} ${aMatch[3]}`.toLowerCase();
    const text = sanitizeText(aMatch[4], 100).toLowerCase();
    if (/\bapply\b/.test(text) || attrs.includes('apply-btn') || attrs.includes('applybutton') || attrs.includes('apply_now')) {
      try {
        const resolved = new URL(decodeHtmlEntities(aMatch[2]), baseUrl);
        if (resolved.protocol === 'https:' || resolved.protocol === 'http:') { applyButtonUrl = resolved.toString(); break; }
      } catch { /* ignore */ }
    }
  }

  const suspiciousContentSignals: string[] = [];
  if (/\b(registration fee|security deposit|processing fee|pay via upi|joining fee|refundable deposit)\b/i.test(visibleText)) {
    suspiciousContentSignals.push('Page content mentions upfront registration, security, or processing fee terms.');
  }
  if (/\b(enter otp|upi pin|card cvv|atm pin|netbanking password)\b/i.test(visibleText)) {
    suspiciousContentSignals.push('Page content asks for OTP, UPI PIN, CVV, or banking password details.');
  }

  let candidateTitle = jsonLdResult?.title;
  if (!candidateTitle) {
    if (h1Text && h1Text.length >= 4 && !/^(welcome|careers|home|about|404|access denied|just a moment)/i.test(h1Text)) candidateTitle = h1Text;
    else if (ogTitle && !/^(careers|jobs|home|404|access denied)/i.test(ogTitle)) candidateTitle = ogTitle;
    else if (pageTitle && !/^(careers|home|404|access denied|just a moment)/i.test(pageTitle)) candidateTitle = pageTitle.split(/\s[|\-–—]\s/)[0]?.trim();
  }

  return {
    pageTitle, ogTitle, ogSiteName, h1Text,
    structuredDataFound: Boolean(jsonLdResult?.found),
    jobTitle: candidateTitle,
    hiringOrganizationName: jsonLdResult?.orgName || ogSiteName,
    hiringOrganizationUrl: jsonLdResult?.orgUrl,
    descriptionPresent: Boolean(jsonLdResult?.descriptionPresent || (metaDescription && metaDescription.length >= 40) || visibleText.length >= 350),
    location: jsonLdResult?.location,
    employmentType: jsonLdResult?.employmentType,
    validThrough: jsonLdResult?.validThrough,
    isExpiredBySchema, isExpiredByContent,
    hasPostingKeywords: postingSignalsCount >= 2,
    applyButtonUrl: applyButtonUrl || jsonLdResult?.url,
    suspiciousContentSignals,
  };
}

function isWafChallengeResponse(status: number, headers: Headers, htmlSnippet = ''): boolean {
  if (status === 403 || status === 406 || status === 429 || status === 202 || status === 503) {
    const server = (headers.get('server') || '').toLowerCase();
    const hasWafHeader = Boolean(headers.get('cf-ray')) || Boolean(headers.get('x-akamai-request-id')) || Boolean(headers.get('x-akamai-transformed')) || server.includes('cloudflare') || server.includes('akamai') || server.includes('imperva') || server.includes('incapsula');
    const hasChallengeBody = /just a moment|attention required|access denied|enable javascript and cookies|cf-browser-verification/i.test(htmlSnippet);
    return hasWafHeader || hasChallengeBody || status === 403 || status === 429;
  }
  return false;
}

async function fetchWithControlledRetry(targetUrl: string, method: 'GET' | 'HEAD' = 'GET') {
  let lastError = 'Network request timed out';
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(targetUrl, {
        method, redirect: 'manual', signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; OpportunityFinder-CareerGuard/2.0; +https://opportunityfinder.tech/career-guard)',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      });
      clearTimeout(timer);
      if ((res.status === 502 || res.status === 503 || res.status === 429) && attempt === 0) {
        await res.body?.cancel();
        continue;
      }
      return { ok: true as const, response: res };
    } catch (err) {
      clearTimeout(timer);
      lastError = err instanceof Error ? err.message : 'Network error';
    }
  }
  return { ok: false as const, error: lastError };
}

export async function inspectUrlWithRedirects(startUrl: string) {
  let currentUrl = startUrl;
  const redirectChain: Array<{ url: string; status: number }> = [];
  let httpsAvailable = startUrl.startsWith('https://');
  let shortenerDetected = false;
  let thirdPartyFormDetected = false;
  let chatRedirectDetected = false;
  let finalDns: Awaited<ReturnType<typeof resolveDnsProfile>> | null = null;

  for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
    const validated = validateExternalUrl(currentUrl);
    if (!validated.valid || !validated.parsed) {
      return { status: 'failed' as CheckStatus, httpsAvailable: false, finalUrl: currentUrl, finalHostname: '', wafProtected: false, redirectChain, shortenerDetected, thirdPartyFormDetected, chatRedirectDetected, pageSignals: null, dnsSummary: finalDns, note: validated.reason || 'Redirect destination failed security validation.' };
    }
    const host = validated.parsed.hostname.toLowerCase();
    const regDomain = getRegistrableDomain(host);
    if (SHORTENER_HOSTS.has(host) || SHORTENER_HOSTS.has(regDomain)) shortenerDetected = true;
    if (CHAT_REDIRECT_HOSTS.has(host)) chatRedirectDetected = true;
    if (THIRD_PARTY_FORM_HOSTS.has(host) || THIRD_PARTY_FORM_HOSTS.has(regDomain) || (host === 'docs.google.com' && validated.parsed.pathname.toLowerCase().includes('/forms'))) {
      thirdPartyFormDetected = true;
    }
    if (TEST_THREAT_HOSTS.has(host)) {
      return { status: 'failed' as CheckStatus, httpsAvailable: currentUrl.startsWith('https://'), finalUrl: currentUrl, finalHostname: host, wafProtected: false, redirectChain, shortenerDetected, thirdPartyFormDetected, chatRedirectDetected, pageSignals: null, dnsSummary: null, note: `Skipped live HTTP fetch for controlled security test host (${host}).` };
    }

    finalDns = await resolveDnsProfile(host);
    if (!finalDns.safe) {
      return { status: (finalDns.resolved === false && !isBlockedHostname(host) ? 'unavailable' : 'failed') as CheckStatus, httpsAvailable: false, finalUrl: currentUrl, finalHostname: host, wafProtected: false, redirectChain, shortenerDetected, thirdPartyFormDetected, chatRedirectDetected, pageSignals: null, dnsSummary: finalDns, note: finalDns.reason || 'Destination blocked by SSRF/DNS policy.' };
    }

    const fetched = await fetchWithControlledRetry(currentUrl, 'GET');
    if (!fetched.ok) {
      return { status: 'unavailable' as CheckStatus, httpsAvailable: currentUrl.startsWith('https://'), finalUrl: currentUrl, finalHostname: host, wafProtected: false, redirectChain, shortenerDetected, thirdPartyFormDetected, chatRedirectDetected, pageSignals: null, dnsSummary: finalDns, note: `Live HTTP inspection unavailable (${fetched.error}).` };
    }

    const res = fetched.response;
    if (res.status >= 300 && res.status < 400) {
      const locationHeader = res.headers.get('location');
      await res.body?.cancel();
      if (!locationHeader) break;
      const resolvedNext = new URL(locationHeader, currentUrl).toString();
      redirectChain.push({ url: currentUrl, status: res.status });
      currentUrl = resolvedNext;
      httpsAvailable = currentUrl.startsWith('https://');
      if (hop === MAX_REDIRECT_HOPS) {
        return { status: 'warning' as CheckStatus, httpsAvailable, finalUrl: currentUrl, finalHostname: new URL(currentUrl).hostname.toLowerCase(), wafProtected: false, redirectChain, shortenerDetected, thirdPartyFormDetected, chatRedirectDetected, pageSignals: null, dnsSummary: finalDns, note: `Exceeded maximum redirect limit (${MAX_REDIRECT_HOPS} hops).` };
      }
      continue;
    }

    let htmlText = '';
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if ((ct.includes('text/html') || ct.includes('application/xhtml+xml') || ct === '') && res.body) {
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
      const combined = new Uint8Array(Math.min(total, MAX_BODY_BYTES));
      let offset = 0;
      for (const c of chunks) {
        const sliceLen = Math.min(c.length, combined.length - offset);
        combined.set(c.slice(0, sliceLen), offset);
        offset += sliceLen;
      }
      htmlText = new TextDecoder().decode(combined);
    } else {
      await res.body?.cancel();
    }

    const finalHost = validated.parsed.hostname.toLowerCase();
    httpsAvailable = validated.parsed.protocol === 'https:';
    const wafDetected = isWafChallengeResponse(res.status, res.headers, htmlText);
    const pageSignals = htmlText ? inspectHtmlContentSafely(htmlText, currentUrl) : null;
    if (wafDetected) {
      const headProbe = await fetchWithControlledRetry(currentUrl, 'HEAD');
      if (headProbe.ok) await headProbe.response.body?.cancel();
    }
    const isNotFound = res.status === 404 || res.status === 410;
    const status: CheckStatus = !httpsAvailable || isNotFound || redirectChain.length > 5 ? 'warning' : 'passed';
    return {
      status, httpsAvailable, finalUrl: currentUrl, finalHostname: finalHost, httpStatus: res.status, wafProtected: wafDetected, redirectChain, shortenerDetected, thirdPartyFormDetected, chatRedirectDetected, pageSignals, dnsSummary: finalDns,
      note: wafDetected ? `TLS/HTTPS server reachable on ${finalHost} (HTTP ${res.status}); anti-bot WAF restricted automated HTML parsing.` : isNotFound ? `Server responded with HTTP ${res.status} (page missing or expired).` : redirectChain.length > 0 ? `Resolved safely through ${redirectChain.length} redirect hop(s) to ${finalHost} (HTTP ${res.status}).` : `Responded directly from ${finalHost} (HTTP ${res.status}).`,
    };
  }
  return { status: 'unavailable' as CheckStatus, httpsAvailable, finalUrl: currentUrl, finalHostname: new URL(currentUrl).hostname.toLowerCase(), wafProtected: false, redirectChain, shortenerDetected, thirdPartyFormDetected, chatRedirectDetected, pageSignals: null, dnsSummary: finalDns, note: 'Redirect inspection did not complete.' };
}

export async function checkThreatReputation(urlsToCheck: string[]) {
  const uniqueUrls = Array.from(new Set(urlsToCheck));
  for (const u of uniqueUrls) {
    try {
      const h = new URL(u).hostname.toLowerCase();
      if (TEST_THREAT_HOSTS.has(h)) {
        return { status: 'failed' as const, provider: 'controlled_security_test_dataset', threats: ['SOCIAL_ENGINEERING / TEST_THREAT_INDICATOR'], note: `Matched controlled malicious test dataset (${h}).` };
      }
    } catch { /* ignore */ }
  }
  const webRiskKey = Deno.env.get('GOOGLE_WEB_RISK_API_KEY')?.trim();
  if (!webRiskKey) {
    return { status: 'unavailable' as const, provider: 'google_web_risk_unconfigured', threats: [] as string[], note: 'External threat-intelligence API is optional and not configured; evaluated via DNS, TLS, and official domain checks.' };
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const query = new URLSearchParams();
    for (const t of ['MALWARE', 'SOCIAL_ENGINEERING', 'UNWANTED_SOFTWARE']) query.append('threatTypes', t);
    query.set('uri', uniqueUrls[0]);
    query.set('key', webRiskKey);
    const res = await fetch(`https://webrisk.googleapis.com/v1/uris:search?${query.toString()}`, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return { status: 'unavailable' as const, provider: 'google_web_risk', threats: [] as string[], note: `Threat intelligence check returned HTTP ${res.status}; marked unavailable without penalizing verified signals.` };
    const data = await res.json();
    if (data?.threat?.threatTypes?.length > 0) return { status: 'failed' as const, provider: 'google_web_risk', threats: data.threat.threatTypes as string[], note: `Flagged by Google Web Risk (${(data.threat.threatTypes as string[]).join(', ')}).` };
    return { status: 'passed' as const, provider: 'google_web_risk', threats: [] as string[], note: 'No known threats reported by Google Web Risk at scan time.' };
  } catch {
    return { status: 'unavailable' as const, provider: 'google_web_risk', threats: [] as string[], note: 'Threat intelligence lookup timed out cleanly; marked unavailable without penalizing verified signals.' };
  }
}

export function normalizeCompanyToken(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function stringsMatchLoosely(a: string | undefined, b: string | undefined): boolean {
  if (!a || !b) return false;
  const na = a.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').trim();
  const nb = b.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').trim();
  if (!na || !nb) return false;
  if (na.includes(nb) || nb.includes(na)) return true;
  const tokensA = na.split(/\s+/).filter((t) => t.length >= 3);
  const tokensB = nb.split(/\s+/).filter((t) => t.length >= 3);
  return tokensA.some((t) => tokensB.includes(t));
}

export async function checkPersistentRateLimit(admin: ReturnType<typeof getAdminClient>, clientIp: string): Promise<boolean> {
  if (!admin) return true;
  const windowBucket = Math.floor(Date.now() / RATE_LIMIT_WINDOW_MS);
  const bucketKey = (await sha256Hex(`verify:${clientIp}:${windowBucket}`)).slice(0, 32);
  const { data: existing } = await admin.from('career_guard_rate_limits').select('request_count').eq('bucket_key', bucketKey).maybeSingle();
  if (!existing) {
    await admin.from('career_guard_rate_limits').insert({ bucket_key: bucketKey, request_count: 1, window_started_at: new Date().toISOString() });
    return true;
  }
  if (existing.request_count >= RATE_LIMIT_MAX_REQUESTS) return false;
  await admin.from('career_guard_rate_limits').update({ request_count: existing.request_count + 1 }).eq('bucket_key', bucketKey);
  return true;
}
