import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

export type CheckStatus = 'passed' | 'warning' | 'failed' | 'unavailable';
export type EvidenceVerdict =
  | 'VERIFIED LEGITIMATE'
  | 'LIKELY LEGITIMATE'
  | 'NEEDS MANUAL VERIFICATION'
  | 'SUSPICIOUS / POTENTIALLY UNSAFE';
export type RiskLevelLabel = 'Low' | 'Medium' | 'High' | 'Inconclusive';
export type VerificationConfidence = 'High' | 'Moderate' | 'Low';
export type AccessibilityStatus =
  | 'accessible'
  | 'redirect'
  | 'restricted_403'
  | 'captcha_protected'
  | 'rate_limited_429'
  | 'service_unavailable_503'
  | 'timeout'
  | 'not_found'
  | 'network_error'
  | 'skipped_test_host';

export interface EvidenceSourceItem {
  id: string;
  name: string;
  category: 'native' | 'directory' | 'community_feed' | 'free_api';
  status: CheckStatus;
  costTier: 'zero_cost';
  detail: string;
}

export type EvidencePolarity = 'positive' | 'negative' | 'missing';
export type EvidenceCategoryKey =
  | 'official_company_domain'
  | 'verified_ats_relationship'
  | 'redirect_consistency'
  | 'domain_identity'
  | 'security_reputation'
  | 'job_information_consistency'
  | 'impersonation_indicators';

export interface EvidenceItem {
  id: string;
  category: EvidenceCategoryKey;
  categoryLabel: string;
  polarity: EvidencePolarity;
  weight: number;
  criticalDisqualifier?: boolean;
  title: string;
  detail: string;
}

export interface EvidenceBreakdown {
  positiveScore: number;
  negativeScore: number;
  missingEvidenceCount: number;
  netScore: number;
  confidence: VerificationConfidence;
  confidenceReason: string;
  items: EvidenceItem[];
}

export interface RdapInfoResult {
  status: CheckStatus;
  domain: string;
  registeredAt?: string;
  domainAgeDays?: number;
  registrar?: string;
  note: string;
}

export const RESTRICTED_ACCESS_MESSAGE =
  'Automated access was restricted. This does not necessarily indicate an unsafe website.';

export const REQUEST_TIMEOUT_MS = 4200;
export const TOTAL_FETCH_BUDGET_MS = 9500;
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

const TRACKING_QUERY_PARAMS = new Set([
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
  'fbclid', 'gclid', 'dclid', 'msclkid', 'mc_cid', 'mc_eid', '_hsenc', 'mkt_tok',
]);

const ICANN_MULTI_PART_SUFFIXES = new Set([
  'co.in', 'org.in', 'net.in', 'ac.in', 'edu.in', 'gov.in', 'firm.in', 'gen.in', 'ind.in', 'res.in',
  'co.uk', 'org.uk', 'me.uk', 'ltd.uk', 'plc.uk', 'ac.uk', 'gov.uk', 'net.uk',
  'com.au', 'net.au', 'org.au', 'edu.au', 'gov.au', 'asn.au', 'id.au',
  'co.nz', 'org.nz', 'net.nz', 'ac.nz', 'govt.nz',
  'co.jp', 'ne.jp', 'or.jp', 'ac.jp', 'go.jp', 'ed.jp',
  'com.sg', 'org.sg', 'edu.sg', 'gov.sg',
  'com.cn', 'net.cn', 'org.cn', 'gov.cn', 'edu.cn',
  'com.tw', 'org.tw', 'net.tw',
  'com.hk', 'org.hk', 'edu.hk',
  'co.kr', 'or.kr', 'ne.kr',
  'com.my', 'org.my', 'gov.my',
  'co.id', 'or.id', 'ac.id', 'web.id', 'go.id',
  'com.ph', 'org.ph', 'com.vn', 'org.vn', 'co.th', 'in.th', 'or.th',
  'com.pk', 'org.pk', 'com.bd', 'org.bd',
  'com.br', 'org.br', 'net.br', 'gov.br',
  'com.mx', 'org.mx', 'com.ar', 'com.co', 'com.pe',
  'co.za', 'org.za', 'net.za', 'gov.za',
  'co.ke', 'com.ng', 'com.eg',
  'com.tr', 'org.tr', 'co.il', 'org.il', 'com.sa', 'com.ae', 'co.ae',
  'com.ua', 'org.ua', 'com.pl', 'waw.pl', 'net.pl',
  'eu.com', 'uk.com', 'us.com', 'de.com', 'gb.net',
]);

const PRIVATE_MULTI_TENANT_SUFFIXES = new Set([
  'github.io', 'gitlab.io', 'bitbucket.io',
  'pages.dev', 'workers.dev', 'vercel.app', 'netlify.app',
  'herokuapp.com', 'firebaseapp.com', 'web.app', 'appspot.com',
  'blogspot.com', 'wordpress.com', 'wixsite.com', 'webflow.io',
  'notion.site', 'myshopify.com', 'azurewebsites.net',
  's3.amazonaws.com', 'cloudfront.net',
]);

export interface ParsedPslDomain {
  hostname: string;
  publicSuffix: string;
  registrableDomain: string;
  domainStem: string;
  subdomain: string;
  isPrivateSuffixHosting: boolean;
  isIpLiteral: boolean;
}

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
  'jobs.gem.com': 'Gem',
  'app.dover.com': 'Dover',
  'ats.rippling.com': 'Rippling',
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
  { suffix: '.pinpointhq.com', name: 'Pinpoint' },
  { suffix: '.turbohire.co', name: 'TurboHire' },
  { suffix: '.teamtailor.com', name: 'Teamtailor' },
  { suffix: '.breezy.hr', name: 'Breezy HR' },
  { suffix: '.applytojob.com', name: 'JazzHR' },
  { suffix: '.jazzhr.com', name: 'JazzHR' },
  { suffix: '.rippling.com', name: 'Rippling' },
  { suffix: '.comeet.co', name: 'Comeet' },
  { suffix: '.recruiterflow.com', name: 'Recruiterflow' },
  { suffix: '.gem.com', name: 'Gem' },
  { suffix: '.dover.com', name: 'Dover' },
  { suffix: '.dayforcehcm.com', name: 'Dayforce' },
  { suffix: '.paylocity.com', name: 'Paylocity' },
  { suffix: '.ultipro.com', name: 'UKG Pro' },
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

const SHARED_ATS_REG_DOMAINS = new Set([
  'greenhouse.io', 'lever.co', 'ashbyhq.com', 'smartrecruiters.com', 'workable.com',
  'jobvite.com', 'myworkdayjobs.com', 'myworkdaysite.com', 'icims.com',
  'zohorecruit.in', 'zohorecruit.com', 'bamboohr.com', 'recruitee.com',
  'pinpointhq.com', 'turbohire.co', 'teamtailor.com', 'breezy.hr',
  'applytojob.com', 'jazzhr.com', 'rippling.com', 'comeet.co',
  'recruiterflow.com', 'gem.com', 'dover.com', 'dayforcehcm.com',
  'paylocity.com', 'ultipro.com', 'darwinbox.in', 'keka.com',
  'freshteam.com', 'taleo.net', 'oraclecloud.com', 'successfactors.com',
  'successfactors.eu', 'eightfold.ai', 'phenompeople.com', 'brassring.com',
]);

const RISKY_TLDS = new Set(['tk', 'ml', 'ga', 'cf', 'gq', 'top', 'xyz', 'click', 'zip', 'mov', 'work', 'buzz']);
const KNOWN_BRAND_DOMAINS = [
  'google.com', 'microsoft.com', 'amazon.jobs', 'amazon.com', 'tcs.com', 'infosys.com',
  'wipro.com', 'accenture.com', 'flipkart.com', 'swiggy.com', 'zomato.com', 'phonepe.com',
  'razorpay.com', 'paytm.com', 'zoho.com', 'ibm.com', 'deloitte.com', 'oracle.com',
  'openai.com', 'anthropic.com', 'meta.com', 'apple.com', 'adobe.com', 'salesforce.com',
];

export function isAccessRestrictedStatus(status?: AccessibilityStatus): boolean {
  return (
    status === 'restricted_403' ||
    status === 'captcha_protected' ||
    status === 'rate_limited_429' ||
    status === 'service_unavailable_503' ||
    status === 'timeout'
  );
}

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

export function normalizeCanonicalUrl(parsedUrl: URL): string {
  const clone = new URL(parsedUrl.toString());
  clone.hash = '';
  clone.hostname = clone.hostname.toLowerCase().replace(/\.+$/, '');
  for (const key of Array.from(clone.searchParams.keys())) {
    if (TRACKING_QUERY_PARAMS.has(key.toLowerCase())) {
      clone.searchParams.delete(key);
    }
  }
  if (clone.pathname.length > 1) {
    clone.pathname = clone.pathname.replace(/\/+$/, '');
  }
  return clone.toString();
}

function isIpv4Literal(host: string): boolean {
  return /^\d+\.\d+\.\d+\.\d+$/.test(host);
}

function isIpv6Literal(host: string): boolean {
  const clean = host.replace(/^\[|\]$/g, '');
  return clean.includes(':') && /^[0-9a-f:]+(?:\.\d+\.\d+\.\d+)?$/i.test(clean);
}

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b, c] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
  if (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) return true;
  if (a === 203 && b === 0 && c === 113) return true;
  return a >= 224;
}

function isPrivateOrReservedIpv6(ip: string): boolean {
  const norm = ip.toLowerCase().replace(/^\[|\]$/g, '');
  if (norm === '::' || norm === '::1' || norm === '0:0:0:0:0:0:0:1' || norm === '0:0:0:0:0:0:0:0') return true;
  if (/^fe[89ab][0-9a-f]:/i.test(norm)) return true;
  if (/^(fc|fd)[0-9a-f]{2}:/i.test(norm)) return true;
  if (norm.startsWith('64:ff9b:') || norm.startsWith('100::') || norm.startsWith('2001:db8:')) return true;
  if (norm.startsWith('::ffff:')) {
    const mapped = norm.slice('::ffff:'.length);
    if (isIpv4Literal(mapped)) return isPrivateOrReservedIpv4(mapped);
    return true;
  }
  return false;
}

export function isBlockedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.+$/, '').replace(/^\[|\]$/g, '');
  if (!host || host === 'localhost' || host.endsWith('.localhost')) return true;
  if (host.endsWith('.local') || host.endsWith('.internal') || host.endsWith('.arpa') || host.endsWith('.home')) return true;
  if (/^(?:\d+|0x[0-9a-f]+|0[0-7]+)(?:\.(?:\d+|0x[0-9a-f]+|0[0-7]+)){0,3}$/i.test(host)) {
    if (!isIpv4Literal(host)) return true;
    return isPrivateOrReservedIpv4(host);
  }
  if (host.includes(':')) return isPrivateOrReservedIpv6(host);
  return false;
}

export function parseDomainWithPsl(hostname: string): ParsedPslDomain {
  const host = hostname.trim().toLowerCase().replace(/\.+$/, '').replace(/^\[|\]$/g, '');
  const ipLiteral = isIpv4Literal(host) || isIpv6Literal(host);
  if (ipLiteral) {
    return {
      hostname: host,
      publicSuffix: '',
      registrableDomain: host,
      domainStem: host,
      subdomain: '',
      isPrivateSuffixHosting: false,
      isIpLiteral: true,
    };
  }

  const parts = host.split('.').filter(Boolean);
  if (parts.length <= 1) {
    return {
      hostname: host,
      publicSuffix: host,
      registrableDomain: host,
      domainStem: host,
      subdomain: '',
      isPrivateSuffixHosting: false,
      isIpLiteral: false,
    };
  }

  const lastThree = parts.length >= 3 ? parts.slice(-3).join('.') : '';
  const lastTwo = parts.slice(-2).join('.');

  let suffixLabelCount = 1;
  let isPrivateSuffixHosting = false;

  if (lastThree && PRIVATE_MULTI_TENANT_SUFFIXES.has(lastThree) && parts.length >= 4) {
    suffixLabelCount = 3;
    isPrivateSuffixHosting = true;
  } else if (PRIVATE_MULTI_TENANT_SUFFIXES.has(lastTwo) && parts.length >= 3) {
    suffixLabelCount = 2;
    isPrivateSuffixHosting = true;
  } else if (lastThree && ICANN_MULTI_PART_SUFFIXES.has(lastThree) && parts.length >= 4) {
    suffixLabelCount = 3;
  } else if (ICANN_MULTI_PART_SUFFIXES.has(lastTwo) && parts.length >= 3) {
    suffixLabelCount = 2;
  }

  const publicSuffix = parts.slice(-suffixLabelCount).join('.');
  const registrableLabelCount = Math.min(parts.length, suffixLabelCount + 1);
  const registrableDomain = parts.slice(-registrableLabelCount).join('.');
  const domainStem = parts[parts.length - registrableLabelCount] || registrableDomain;
  const subdomain =
    parts.length > registrableLabelCount
      ? parts.slice(0, parts.length - registrableLabelCount).join('.')
      : '';

  return {
    hostname: host,
    publicSuffix,
    registrableDomain,
    domainStem,
    subdomain,
    isPrivateSuffixHosting,
    isIpLiteral: false,
  };
}

export function getRegistrableDomain(hostname: string): string {
  return parseDomainWithPsl(hostname).registrableDomain;
}

export function isSharedAtsHost(host: string, regDomain: string): boolean {
  return Boolean(PATH_TENANT_ATS_HOSTS[host]) || SHARED_ATS_REG_DOMAINS.has(regDomain);
}

export function detectAtsFromUrl(parsedUrl: URL): { name: string; tenantSlug?: string } | null {
  const host = parsedUrl.hostname.toLowerCase().replace(/\.+$/, '');
  const segments = parsedUrl.pathname.split('/').filter(Boolean);
  if (PATH_TENANT_ATS_HOSTS[host]) {
    const slug = segments[0]?.toLowerCase();
    return {
      name: PATH_TENANT_ATS_HOSTS[host],
      tenantSlug: slug && !['jobs', 'careers', 'apply', 'embed', 'job_board'].includes(slug) ? slug : undefined,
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

const HUB_SECOND_SEGMENTS = new Set([
  'search', 'results', 'filter', 'all', 'explore', 'index', 'home',
  'browse', 'list', 'category', 'categories', 'team', 'teams', 'location', 'locations',
  'publicjobs', 'posting', 'details', 'apply',
]);

export function extractJobIdFromUrl(parsedUrl: URL): string | undefined {
  for (const key of ['jobId', 'jobid', 'jid', 'gh_jid', 'pid', 'positionId', 'reqId', 'reqid', 'id']) {
    const val = parsedUrl.searchParams.get(key) || parsedUrl.searchParams.get(key.toLowerCase());
    if (val && val.trim().length >= 2 && val.trim().length <= 64) {
      return val.trim();
    }
  }
  const reqMatch = parsedUrl.pathname.match(/\/(?:reqid|jobs|job|postings)\/([a-z0-9_-]{3,48})(?:\/|$)/i);
  if (reqMatch && !HUB_SECOND_SEGMENTS.has(reqMatch[1].toLowerCase()) && /\d/.test(reqMatch[1])) {
    return reqMatch[1];
  }
  const suffixCodeMatch = parsedUrl.pathname.match(/[_-]([A-Z]?\d{4,12})$/);
  return suffixCodeMatch?.[1];
}

export function analyzePathRoleShape(parsedUrl: URL): { looksLikeJobPath: boolean; looksLikeGenericHomepage: boolean } {
  const path = parsedUrl.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  const search = parsedUrl.search.toLowerCase();
  const segments = path.split('/').filter(Boolean);
  const lastSeg = segments[segments.length - 1] ?? '';

  const hasJobQuery = /(?:^|[?&])(jobid|jid|gh_jid|pid|positionid|roleid|openingid|postingid|reqid|requisitionid|reqno|vacancyid|posting|req|id|job_id|job)=[a-z0-9_.-]{2,}/i.test(search);

  const jobSegMatch = path.match(/\/(?:job|jobs|company-job|jobdetails|job-details|job-detail|job-description|reqid|position|positions|requisition|vacancy|vacancies|opening|openings|role|roles|posting|postings|details|career-opportunity)\/([^/]+)(?:\/([^/]+))?/i);
  const hasConcreteSegTarget = Boolean(
    jobSegMatch && (!HUB_SECOND_SEGMENTS.has(jobSegMatch[1]) || Boolean(jobSegMatch[2]))
  );

  const hasJobSeg =
    hasConcreteSegTarget ||
    /\/jobdetails(?:\/|$)/i.test(path) ||
    /\/reqid\/[a-z0-9_-]{3,}/i.test(path) ||
    (hasJobQuery && /(?:^|\/)(?:job|jobs|career|careers)(?:\/|$)/i.test(path)) ||
    /\/jobs\/view\/\d+/i.test(path);

  const hubTokens = new Set([
    'careers', 'career', 'jobs', 'joblist', 'jobsearch', 'about', 'in-en', 'en-us', 'us-en',
    'global', 'india', 'home', 'openings', 'opportunities', 'applications', 'results', 'search',
  ]);
  const isGenericHub =
    !hasJobQuery && !hasJobSeg &&
    (path === '/' ||
      HUB_SECOND_SEGMENTS.has(lastSeg) ||
      (segments.length <= 5 && segments.every((s) => hubTokens.has(s) || /^[a-z]{2}-[a-z]{2}$/i.test(s))));

  return { looksLikeJobPath: hasJobQuery || hasJobSeg, looksLikeGenericHomepage: isGenericHub };
}

export function detectServerLookalikeOrSpoof(
  psl: ParsedPslDomain,
  companyNameInput: string,
  knownDomains: string[]
): string | null {
  if (psl.isIpLiteral) return null;
  const hostname = psl.hostname;
  const regDomain = psl.registrableDomain;
  if (isSharedAtsHost(hostname, regDomain)) return null;

  const labels = hostname.split('.');
  if (labels.some((l) => l.startsWith('xn--'))) {
    return `Hostname "${hostname}" uses Punycode (xn--) characters that can spoof legitimate domains.`;
  }
  const stem = psl.domainStem;
  const normStem = stem.replace(/0/g, 'o').replace(/1/g, 'l').replace(/rn/g, 'm').replace(/vv/g, 'w').replace(/3/g, 'e').replace(/5/g, 's');
  const candidates = new Set<string>([...KNOWN_BRAND_DOMAINS, ...knownDomains]);

  for (const brand of candidates) {
    if (regDomain === brand) continue;
    const brandStem = parseDomainWithPsl(brand).domainStem;
    if (brandStem.length < 3) continue;
    if (
      (psl.subdomain && psl.subdomain.includes(brandStem)) ||
      (psl.isPrivateSuffixHosting && stem.includes(brandStem))
    ) {
      return psl.isPrivateSuffixHosting
        ? `Hosted on shared suffix "${psl.publicSuffix}" while mimicking "${brandStem}".`
        : `Subdomain "${psl.subdomain}" references "${brandStem}" while hosted on unrelated domain "${regDomain}".`;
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
    if (stem.includes(tok) && stem !== tok && (/(career|job|hire|hiring|apply|portal|intern|offer|verify|hr)/i.test(stem) || RISKY_TLDS.has(tld) || psl.isPrivateSuffixHosting)) {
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
  const cleanHost = parsed.hostname.toLowerCase().replace(/\.+$/, '');
  if (!cleanHost || (!cleanHost.includes('.') && !cleanHost.includes(':'))) {
    return { valid: false, reason: 'URL must contain a valid public domain name.' };
  }
  if (isBlockedHostname(cleanHost)) {
    return { valid: false, reason: 'Internal, localhost, or private/reserved IP targets are blocked (SSRF protection).' };
  }
  return { valid: true, parsed };
}

async function queryGoogleDoH(name: string, type: 'A' | 'AAAA' | 'MX' | 'TXT'): Promise<string[]> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    const url = `https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`;
    const res = await fetch(url, {
      headers: { Accept: 'application/dns-json' },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const data = (await res.json()) as {
      Status?: number;
      Answer?: Array<{ data?: string; type?: number }>;
    };
    if (data.Status !== 0 || !Array.isArray(data.Answer)) return [];
    return data.Answer
      .map((a) => (typeof a.data === 'string' ? a.data.replace(/^"|"$/g, '').trim() : ''))
      .filter(Boolean);
  } catch {
    return [];
  }
}

export async function resolveDnsProfile(hostname: string) {
  if (isBlockedHostname(hostname)) {
    return {
      safe: false, resolved: false, resolverUsed: 'blocked' as const,
      hasA: false, hasAAAA: false, hasMX: false, hasSPF: false, hasDMARC: false,
      ips: [] as string[], reason: 'Blocked localhost, local network, or private/reserved IP destination.',
    };
  }

  const psl = parseDomainWithPsl(hostname);
  if (psl.isIpLiteral) {
    const cleanIp = hostname.replace(/^\[|\]$/g, '');
    const unsafeIp = isIpv4Literal(cleanIp) ? isPrivateOrReservedIpv4(cleanIp) : isPrivateOrReservedIpv6(cleanIp);
    return {
      safe: !unsafeIp, resolved: !unsafeIp, resolverUsed: 'native' as const,
      hasA: isIpv4Literal(cleanIp), hasAAAA: isIpv6Literal(cleanIp), hasMX: false, hasSPF: false, hasDMARC: false,
      ips: unsafeIp ? [] : [cleanIp],
      reason: unsafeIp ? `Blocked private or reserved IP address (${cleanIp}).` : undefined,
    };
  }

  const regDomain = psl.registrableDomain;
  const dmarcHost = `_dmarc.${regDomain}`;

  // Combine native Deno.resolveDns and Google DNS-over-HTTPS concurrently for resilience
  const [nativeRes, dohA, dohAAAA, dohMx, dohTxt, dohDmarc] = await Promise.all([
    (async () => {
      const [aRes, aaaaRes, mxRes, txtRes, dmarcRes] = await Promise.allSettled([
        Deno.resolveDns(hostname, 'A'),
        Deno.resolveDns(hostname, 'AAAA'),
        Deno.resolveDns(regDomain, 'MX'),
        Deno.resolveDns(regDomain, 'TXT'),
        Deno.resolveDns(dmarcHost, 'TXT'),
      ]);
      return {
        aRecords: aRes.status === 'fulfilled' ? aRes.value : ([] as string[]),
        aaaaRecords: aaaaRes.status === 'fulfilled' ? aaaaRes.value : ([] as string[]),
        mxRecords: mxRes.status === 'fulfilled' ? mxRes.value : ([] as Array<{ exchange: string }>),
        txtRecords: txtRes.status === 'fulfilled' ? txtRes.value : ([] as string[][]),
        dmarcRecords: dmarcRes.status === 'fulfilled' ? dmarcRes.value : ([] as string[][]),
      };
    })(),
    queryGoogleDoH(hostname, 'A'),
    queryGoogleDoH(hostname, 'AAAA'),
    queryGoogleDoH(regDomain, 'MX'),
    queryGoogleDoH(regDomain, 'TXT'),
    queryGoogleDoH(dmarcHost, 'TXT'),
  ]);

  const dohAIps = dohA.filter((v) => isIpv4Literal(v));
  const dohAAAAIps = dohAAAA.filter((v) => isIpv6Literal(v));

  const allARecords = Array.from(new Set([...nativeRes.aRecords, ...dohAIps]));
  const allAAAARecords = Array.from(new Set([...nativeRes.aaaaRecords, ...dohAAAAIps]));
  const hasNativeIps = nativeRes.aRecords.length > 0 || nativeRes.aaaaRecords.length > 0;
  const hasDohIps = dohAIps.length > 0 || dohAAAAIps.length > 0;
  const resolverUsed: 'native_and_doh' | 'doh' | 'native' | 'none' =
    hasNativeIps && hasDohIps ? 'native_and_doh' : hasDohIps ? 'doh' : hasNativeIps ? 'native' : 'none';

  const ips: string[] = [];
  for (const ip of allARecords) {
    if (isPrivateOrReservedIpv4(ip)) {
      return {
        safe: false, resolved: false, resolverUsed: 'blocked' as const,
        hasA: true, hasAAAA: false, hasMX: nativeRes.mxRecords.length > 0 || dohMx.length > 0, hasSPF: false, hasDMARC: false,
        ips, reason: `DNS resolved to private/reserved IPv4 (${ip}).`,
      };
    }
    ips.push(ip);
  }
  for (const ip of allAAAARecords) {
    if (isPrivateOrReservedIpv6(ip)) {
      return {
        safe: false, resolved: false, resolverUsed: 'blocked' as const,
        hasA: allARecords.length > 0, hasAAAA: true, hasMX: nativeRes.mxRecords.length > 0 || dohMx.length > 0, hasSPF: false, hasDMARC: false,
        ips, reason: `DNS resolved to private/reserved IPv6 (${ip}).`,
      };
    }
    ips.push(ip);
  }

  const txtJoined = [...nativeRes.txtRecords.flat(), ...dohTxt].join(' ');
  const dmarcJoined = [...nativeRes.dmarcRecords.flat(), ...dohDmarc].join(' ');
  const hasMX = nativeRes.mxRecords.length > 0 || dohMx.length > 0;
  const hasSPF = /v=spf1/i.test(txtJoined);
  const hasDMARC = /v=dmarc1/i.test(dmarcJoined);

  if (ips.length === 0) {
    return {
      safe: false, resolved: false, resolverUsed,
      hasA: false, hasAAAA: false, hasMX, hasSPF, hasDMARC,
      ips: [] as string[], reason: 'No public DNS A/AAAA records resolved via native DNS or Google DoH.',
    };
  }

  return {
    safe: true,
    resolved: true,
    resolverUsed,
    hasA: allARecords.length > 0,
    hasAAAA: allAAAARecords.length > 0,
    hasMX,
    hasSPF,
    hasDMARC,
    ips,
  };
}

/**
 * Queries public RDAP bootstrap (no API key) for domain registration age & registrar metadata.
 */
export async function lookupRdapInfo(regDomain: string, isIpLiteral: boolean): Promise<RdapInfoResult> {
  if (!regDomain || isIpLiteral) {
    return {
      status: 'unavailable',
      domain: regDomain,
      note: 'RDAP registration check skipped for non-domain host.',
    };
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2200);
    const res = await fetch(`https://rdap.org/domain/${encodeURIComponent(regDomain)}`, {
      headers: { Accept: 'application/rdap+json, application/json' },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      return {
        status: 'unavailable',
        domain: regDomain,
        note: `RDAP lookup returned HTTP ${res.status}; treated as unavailable.`,
      };
    }
    const data = (await res.json()) as {
      events?: Array<{ eventAction?: string; eventDate?: string }>;
      entities?: Array<{ roles?: string[]; vcardArray?: unknown[] }>;
    };
    const regEvent = Array.isArray(data.events)
      ? data.events.find((e) => e.eventAction?.toLowerCase() === 'registration')
      : undefined;

    let registrar: string | undefined;
    if (Array.isArray(data.entities)) {
      const regEntity = data.entities.find((en) => Array.isArray(en.roles) && en.roles.includes('registrar'));
      const vcard = regEntity?.vcardArray;
      if (Array.isArray(vcard) && Array.isArray(vcard[1])) {
        const fnField = (vcard[1] as unknown[][]).find((item) => Array.isArray(item) && item[0] === 'fn');
        if (fnField && typeof fnField[3] === 'string') {
          registrar = fnField[3].trim().slice(0, 120);
        }
      }
    }

    let registeredAt: string | undefined;
    let domainAgeDays: number | undefined;
    if (regEvent?.eventDate) {
      const ts = Date.parse(regEvent.eventDate);
      if (Number.isFinite(ts)) {
        registeredAt = new Date(ts).toISOString().slice(0, 10);
        domainAgeDays = Math.max(0, Math.floor((Date.now() - ts) / (24 * 60 * 60 * 1000)));
      }
    }

    if (typeof domainAgeDays === 'number') {
      const isNew = domainAgeDays < 45;
      return {
        status: isNew ? 'warning' : 'passed',
        domain: regDomain,
        registeredAt,
        domainAgeDays,
        registrar,
        note: isNew
          ? `RDAP shows newly registered domain (${domainAgeDays} days old${registrar ? `, registrar: ${registrar}` : ''}).`
          : `RDAP confirms domain registered on ${registeredAt} (${domainAgeDays} days old${registrar ? `, registrar: ${registrar}` : ''}).`,
      };
    }

    return {
      status: 'unavailable',
      domain: regDomain,
      registrar,
      note: 'RDAP record returned without explicit registration creation date.',
    };
  } catch {
    return {
      status: 'unavailable',
      domain: regDomain,
      note: 'RDAP lookup timed out cleanly.',
    };
  }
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
  jobId?: string;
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
  externalLinksOnPage: string[];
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
        let jobId: string | undefined;
        if (typeof obj.identifier === 'string') jobId = sanitizeText(obj.identifier, 64);
        else if (obj.identifier && typeof obj.identifier === 'object') {
          const idObj = obj.identifier as Record<string, unknown>;
          if (typeof idObj.value === 'string' || typeof idObj.value === 'number') {
            jobId = String(idObj.value).trim().slice(0, 64);
          }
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
          found: true, title, jobId, orgName, orgUrl, descriptionPresent: desc.length >= 40, location, employmentType,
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
    /\b(responsibilities|key responsibilities|what you will do|role overview|job description|about the role)\b/i.test(visibleText),
    /\b(qualifications|requirements|required skills|preferred qualifications|must have|basic qualifications|experience)\b/i.test(visibleText),
    /\b(apply now|apply for this job|submit application|apply online|apply)\b/i.test(visibleText),
    /\b(full[- ]time|part[- ]time|internship|hybrid|remote|job id|requisition|job code|job number)\b/i.test(visibleText),
  ].filter(Boolean).length;

  let applyButtonUrl: string | undefined;
  const externalLinksOnPage: string[] = [];
  const anchorRegex = /<a\b([^>]*)href=["']([^"'#]{4,500})["']([^>]*)>([\s\S]{0,180}?)<\/a>/gi;
  let aMatch: RegExpExecArray | null;
  while ((aMatch = anchorRegex.exec(html)) !== null) {
    const attrs = `${aMatch[1]} ${aMatch[3]}`.toLowerCase();
    const text = sanitizeText(aMatch[4], 100).toLowerCase();
    try {
      const resolved = new URL(decodeHtmlEntities(aMatch[2]), baseUrl);
      if (resolved.protocol === 'https:' || resolved.protocol === 'http:') {
        if (externalLinksOnPage.length < 35) externalLinksOnPage.push(resolved.toString());
        if (!applyButtonUrl && (/\bapply\b/.test(text) || attrs.includes('apply-btn') || attrs.includes('applybutton') || attrs.includes('apply_now'))) {
          applyButtonUrl = resolved.toString();
        }
      }
    } catch { /* ignore */ }
  }

  let extractedTextJobId = jsonLdResult?.jobId;
  if (!extractedTextJobId) {
    const idTextMatch = visibleText.match(/(?:Job\s*(?:ID|Code|Number)|Requisition\s*(?:ID|No))\s*[:#-]\s*([A-Z0-9_-]{3,40})/i);
    if (idTextMatch) extractedTextJobId = idTextMatch[1];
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
    if (h1Text && h1Text.length >= 4 && !/^(welcome|careers|home|about|404|access denied|just a moment|jobs)$/i.test(h1Text)) candidateTitle = h1Text;
    else if (ogTitle && !/^(careers|jobs|home|404|access denied)/i.test(ogTitle)) candidateTitle = ogTitle.split(/\s[|\-–—]\s/)[0]?.trim();
    else if (pageTitle && !/^(careers|home|404|access denied|just a moment|jobs)/i.test(pageTitle)) candidateTitle = pageTitle.split(/\s[|\-–—]\s/)[0]?.trim();
  }

  return {
    pageTitle, ogTitle, ogSiteName, h1Text,
    structuredDataFound: Boolean(jsonLdResult?.found),
    jobTitle: candidateTitle,
    jobId: extractedTextJobId,
    hiringOrganizationName: jsonLdResult?.orgName || ogSiteName,
    hiringOrganizationUrl: jsonLdResult?.orgUrl,
    descriptionPresent: Boolean(jsonLdResult?.descriptionPresent || (metaDescription && metaDescription.length >= 35) || visibleText.length >= 300),
    location: jsonLdResult?.location,
    employmentType: jsonLdResult?.employmentType,
    validThrough: jsonLdResult?.validThrough,
    isExpiredBySchema, isExpiredByContent,
    hasPostingKeywords: postingSignalsCount >= 2,
    applyButtonUrl: applyButtonUrl || jsonLdResult?.url,
    externalLinksOnPage,
    suspiciousContentSignals,
  };
}

function classifyAccessibilityResponse(status: number, headers: Headers, htmlSnippet = ''): {
  accessibilityStatus: AccessibilityStatus;
  wafProtected: boolean;
  captchaDetected: boolean;
} {
  const server = (headers.get('server') || '').toLowerCase();
  const cfMitigated = (headers.get('cf-mitigated') || '').toLowerCase();
  const hasWafHeader = Boolean(
    headers.get('cf-ray') || headers.get('x-akamai-request-id') || headers.get('x-akamai-transformed') ||
    server.includes('cloudflare') || server.includes('akamai') || server.includes('imperva') || server.includes('incapsula') || server.includes('datadome')
  );
  const captchaDetected = Boolean(
    cfMitigated === 'challenge' ||
    /g-recaptcha|h-captcha|cf-turnstile|arkoselabs|verify you are human|complete the captcha|cf-browser-verification|just a moment\.\.\./i.test(htmlSnippet)
  );
  const wafBodyDetected = /just a moment|attention required|access denied|enable javascript and cookies|cloudflare ray id|bot protection/i.test(htmlSnippet);

  if (status === 404 || status === 410) {
    return { accessibilityStatus: 'not_found', wafProtected: false, captchaDetected: false };
  }
  if (status === 429) {
    return { accessibilityStatus: 'rate_limited_429', wafProtected: true, captchaDetected };
  }
  if (captchaDetected && (status === 403 || status === 503 || status === 200 || status === 429)) {
    return { accessibilityStatus: 'captcha_protected', wafProtected: true, captchaDetected: true };
  }
  if (status === 403 || status === 406) {
    return { accessibilityStatus: 'restricted_403', wafProtected: true, captchaDetected };
  }
  if (status === 503 && (hasWafHeader || wafBodyDetected)) {
    return { accessibilityStatus: 'service_unavailable_503', wafProtected: true, captchaDetected };
  }
  if (status === 503) {
    return { accessibilityStatus: 'service_unavailable_503', wafProtected: false, captchaDetected: false };
  }
  if (status === 202 && (hasWafHeader || wafBodyDetected)) {
    return { accessibilityStatus: 'captcha_protected', wafProtected: true, captchaDetected: true };
  }
  if (status >= 200 && status < 300) {
    if (hasWafHeader && wafBodyDetected) {
      return { accessibilityStatus: 'captcha_protected', wafProtected: true, captchaDetected: true };
    }
    return { accessibilityStatus: 'accessible', wafProtected: false, captchaDetected: false };
  }
  if (status >= 300 && status < 400) {
    return { accessibilityStatus: 'redirect', wafProtected: hasWafHeader, captchaDetected };
  }
  return { accessibilityStatus: 'accessible', wafProtected: hasWafHeader, captchaDetected };
}

async function fetchWithControlledRetry(targetUrl: string, method: 'GET' | 'HEAD' = 'GET', maxTimeoutMs = REQUEST_TIMEOUT_MS) {
  let lastError = 'Network request timed out';
  let tlsError = false;
  let timedOut = false;

  for (let attempt = 0; attempt < 2; attempt++) {
    const remainingMs = attempt === 0 ? maxTimeoutMs : Math.min(2400, maxTimeoutMs);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), remainingMs);
    try {
      const res = await fetch(targetUrl, {
        method, redirect: 'manual', signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36 OpportunityFinder-CareerGuard/3.0',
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
      if (err instanceof Error && (err.name === 'AbortError' || /abort|timed out|timeout/i.test(lastError))) {
        timedOut = true;
      }
      if (/certificate|tls|ssl|handshake/i.test(lastError)) {
        tlsError = true;
        break;
      }
    }
  }
  return { ok: false as const, error: lastError, tlsError, timedOut };
}

export async function inspectUrlWithRedirects(startUrl: string) {
  const startedAt = Date.now();
  let currentUrl = startUrl;
  const redirectChain: Array<{ url: string; hostname: string; registrableDomain: string; status: number }> = [];
  let httpsAvailable = startUrl.startsWith('https://');
  let tlsValid: boolean | undefined = httpsAvailable ? undefined : false;
  let shortenerDetected = false;
  let thirdPartyFormDetected = false;
  let chatRedirectDetected = false;
  let finalDns: Awaited<ReturnType<typeof resolveDnsProfile>> | null = null;

  for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
    const remainingBudget = TOTAL_FETCH_BUDGET_MS - (Date.now() - startedAt);
    if (remainingBudget <= 700) {
      const host = new URL(currentUrl).hostname.toLowerCase();
      return {
        status: 'unavailable' as CheckStatus, accessibilityStatus: 'timeout' as AccessibilityStatus,
        httpsAvailable, tlsValid, finalUrl: currentUrl, finalHostname: host,
        wafProtected: true, captchaDetected: false, redirectChain,
        shortenerDetected, thirdPartyFormDetected, chatRedirectDetected,
        pageSignals: null, dnsSummary: finalDns,
        note: `Request budget exceeded across redirects. ${RESTRICTED_ACCESS_MESSAGE}`,
      };
    }

    const validated = validateExternalUrl(currentUrl);
    if (!validated.valid || !validated.parsed) {
      return {
        status: 'failed' as CheckStatus, accessibilityStatus: 'network_error' as AccessibilityStatus,
        httpsAvailable: false, tlsValid: false, finalUrl: currentUrl, finalHostname: '',
        wafProtected: false, captchaDetected: false, redirectChain,
        shortenerDetected, thirdPartyFormDetected, chatRedirectDetected,
        pageSignals: null, dnsSummary: finalDns,
        note: validated.reason || 'Redirect destination failed SSRF/security validation.',
      };
    }
    const psl = parseDomainWithPsl(validated.parsed.hostname);
    const host = psl.hostname;
    const regDomain = psl.registrableDomain;
    if (SHORTENER_HOSTS.has(host) || SHORTENER_HOSTS.has(regDomain)) shortenerDetected = true;
    if (CHAT_REDIRECT_HOSTS.has(host)) chatRedirectDetected = true;
    if (THIRD_PARTY_FORM_HOSTS.has(host) || THIRD_PARTY_FORM_HOSTS.has(regDomain) || (host === 'docs.google.com' && validated.parsed.pathname.toLowerCase().includes('/forms'))) {
      thirdPartyFormDetected = true;
    }
    if (TEST_THREAT_HOSTS.has(host)) {
      return {
        status: 'failed' as CheckStatus, accessibilityStatus: 'skipped_test_host' as AccessibilityStatus,
        httpsAvailable: currentUrl.startsWith('https://'), tlsValid, finalUrl: currentUrl, finalHostname: host,
        wafProtected: false, captchaDetected: false, redirectChain,
        shortenerDetected, thirdPartyFormDetected, chatRedirectDetected,
        pageSignals: null, dnsSummary: null,
        note: `Skipped live HTTP fetch for controlled security test host (${host}).`,
      };
    }

    // Recheck DNS resolved IP addresses immediately before every outbound hop to block SSRF & DNS rebinding
    finalDns = await resolveDnsProfile(host);
    if (!finalDns.safe) {
      return {
        status: (finalDns.resolved === false && !isBlockedHostname(host) ? 'unavailable' : 'failed') as CheckStatus,
        accessibilityStatus: 'network_error' as AccessibilityStatus,
        httpsAvailable: currentUrl.startsWith('https://'), tlsValid: isBlockedHostname(host) ? false : tlsValid,
        finalUrl: currentUrl, finalHostname: host, wafProtected: false, captchaDetected: false,
        redirectChain, shortenerDetected, thirdPartyFormDetected, chatRedirectDetected,
        pageSignals: null, dnsSummary: finalDns,
        note: finalDns.reason || 'Destination blocked by SSRF/DNS policy.',
      };
    }

    const perAttemptTimeout = Math.min(REQUEST_TIMEOUT_MS, Math.max(1500, remainingBudget));
    const fetched = await fetchWithControlledRetry(currentUrl, 'GET', perAttemptTimeout);
    if (!fetched.ok) {
      if (fetched.tlsError) {
        return {
          status: 'failed' as CheckStatus, accessibilityStatus: 'network_error' as AccessibilityStatus,
          httpsAvailable: false, tlsValid: false, finalUrl: currentUrl, finalHostname: host,
          wafProtected: false, captchaDetected: false, redirectChain,
          shortenerDetected, thirdPartyFormDetected, chatRedirectDetected,
          pageSignals: null, dnsSummary: finalDns,
          note: `TLS/SSL certificate validation failed on ${host} (${fetched.error}).`,
        };
      }
      return {
        status: 'unavailable' as CheckStatus,
        accessibilityStatus: (fetched.timedOut ? 'timeout' : 'network_error') as AccessibilityStatus,
        httpsAvailable: currentUrl.startsWith('https://'), tlsValid,
        finalUrl: currentUrl, finalHostname: host, wafProtected: fetched.timedOut, captchaDetected: false,
        redirectChain, shortenerDetected, thirdPartyFormDetected, chatRedirectDetected,
        pageSignals: null, dnsSummary: finalDns,
        note: fetched.timedOut
          ? `Server request timed out on ${host}. ${RESTRICTED_ACCESS_MESSAGE}`
          : `Live HTTP inspection unavailable (${fetched.error}).`,
      };
    }

    const res = fetched.response;
    tlsValid = validated.parsed.protocol === 'https:';

    if (res.status >= 300 && res.status < 400) {
      const locationHeader = res.headers.get('location');
      await res.body?.cancel();
      if (!locationHeader) {
        return {
          status: 'passed' as CheckStatus, accessibilityStatus: 'redirect' as AccessibilityStatus,
          httpsAvailable, tlsValid, finalUrl: currentUrl, finalHostname: host, httpStatus: res.status,
          wafProtected: false, captchaDetected: false, redirectChain,
          shortenerDetected, thirdPartyFormDetected, chatRedirectDetected,
          pageSignals: null, dnsSummary: finalDns,
          note: `HTTP ${res.status} redirect without target header on ${host}.`,
        };
      }
      let resolvedNext: string;
      try {
        resolvedNext = new URL(locationHeader, currentUrl).toString();
      } catch {
        break;
      }
      if (resolvedNext === currentUrl) {
        return {
          status: 'passed' as CheckStatus, accessibilityStatus: 'restricted_403' as AccessibilityStatus,
          httpsAvailable, tlsValid, finalUrl: currentUrl, finalHostname: host, httpStatus: res.status,
          wafProtected: true, captchaDetected: false, redirectChain,
          shortenerDetected, thirdPartyFormDetected, chatRedirectDetected,
          pageSignals: null, dnsSummary: finalDns,
          note: `HTTPS server reachable on ${host} (HTTP ${res.status} session loop restricted automated parsing). ${RESTRICTED_ACCESS_MESSAGE}`,
        };
      }
      redirectChain.push({ url: currentUrl, hostname: host, registrableDomain: regDomain, status: res.status });
      currentUrl = resolvedNext;
      httpsAvailable = currentUrl.startsWith('https://');
      if (hop === MAX_REDIRECT_HOPS) {
        const finPsl = parseDomainWithPsl(new URL(currentUrl).hostname);
        return {
          status: 'warning' as CheckStatus, accessibilityStatus: 'redirect' as AccessibilityStatus,
          httpsAvailable, tlsValid, finalUrl: currentUrl, finalHostname: finPsl.hostname,
          httpStatus: res.status, wafProtected: false, captchaDetected: false, redirectChain,
          shortenerDetected, thirdPartyFormDetected, chatRedirectDetected,
          pageSignals: null, dnsSummary: finalDns,
          note: `Exceeded maximum redirect limit (${MAX_REDIRECT_HOPS} hops).`,
        };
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
    tlsValid = httpsAvailable;
    const accessInfo = classifyAccessibilityResponse(res.status, res.headers, htmlText);
    const pageSignals =
      htmlText && accessInfo.accessibilityStatus === 'accessible'
        ? inspectHtmlContentSafely(htmlText, currentUrl)
        : null;

    const restricted = isAccessRestrictedStatus(accessInfo.accessibilityStatus);
    const isNotFound = accessInfo.accessibilityStatus === 'not_found';
    // Critical: 403/CAPTCHA/429/503 returns status 'passed' on transport reachability so firewalls NEVER generate suspicious flags
    const status: CheckStatus = !httpsAvailable || isNotFound || redirectChain.length > 5 ? 'warning' : 'passed';

    const note = accessInfo.accessibilityStatus === 'captcha_protected'
      ? `HTTPS server reachable on ${finalHost} (CAPTCHA/bot challenge detected). ${RESTRICTED_ACCESS_MESSAGE}`
      : restricted
      ? `HTTPS server reachable on ${finalHost} (HTTP ${res.status} firewall restriction). ${RESTRICTED_ACCESS_MESSAGE}`
      : isNotFound
      ? `Server responded with HTTP ${res.status} (page not found or expired).`
      : redirectChain.length > 0
      ? `Resolved safely through ${redirectChain.length} redirect hop(s) to ${finalHost} (HTTP ${res.status}).`
      : `Responded directly from ${finalHost} (HTTP ${res.status}).`;

    return {
      status,
      accessibilityStatus: accessInfo.accessibilityStatus,
      httpsAvailable,
      tlsValid,
      finalUrl: currentUrl,
      finalHostname: finalHost,
      httpStatus: res.status,
      wafProtected: accessInfo.wafProtected,
      captchaDetected: accessInfo.captchaDetected,
      redirectChain,
      shortenerDetected,
      thirdPartyFormDetected,
      chatRedirectDetected,
      pageSignals,
      dnsSummary: finalDns,
      note,
    };
  }

  return {
    status: 'unavailable' as CheckStatus,
    accessibilityStatus: 'network_error' as AccessibilityStatus,
    httpsAvailable,
    tlsValid,
    finalUrl: currentUrl,
    finalHostname: new URL(currentUrl).hostname.toLowerCase(),
    wafProtected: false,
    captchaDetected: false,
    redirectChain,
    shortenerDetected,
    thirdPartyFormDetected,
    chatRedirectDetected,
    pageSignals: null,
    dnsSummary: finalDns,
    note: 'Redirect inspection did not complete.',
  };
}

/**
 * Layer B: Verifies whether an official employer website explicitly links out to an external ATS host/tenant.
 */
export async function verifyCompanyWebsiteToAtsLink(
  candidateOfficialUrls: string[],
  atsHost: string,
  atsTenantSlug?: string
): Promise<{ verified: boolean; sourceUrl?: string; officialRegDomain?: string }> {
  const expandedCandidates: string[] = [];
  for (const rawUrl of candidateOfficialUrls) {
    if (!rawUrl) continue;
    expandedCandidates.push(rawUrl);
    try {
      const parsed = new URL(rawUrl);
      if (parsed.pathname === '/' || parsed.pathname === '') {
        expandedCandidates.push(`${parsed.origin}/careers`);
      }
    } catch { /* ignore */ }
  }
  const uniqueUrls = Array.from(new Set(expandedCandidates)).slice(0, 3);
  for (const candidateUrl of uniqueUrls) {
    const check = validateExternalUrl(candidateUrl);
    if (!check.valid || !check.parsed) continue;
    const psl = parseDomainWithPsl(check.parsed.hostname);
    if (isSharedAtsHost(psl.hostname, psl.registrableDomain) || psl.isIpLiteral) continue;

    // SSRF guard before fetching candidate corporate homepage
    const dns = await resolveDnsProfile(psl.hostname);
    if (!dns.safe || !dns.resolved) continue;

    const fetched = await fetchWithControlledRetry(check.parsed.toString(), 'GET', 2300);
    if (!fetched.ok) continue;

    const res = fetched.response;
    const html = res.status >= 200 && res.status < 300 ? (await res.text()).slice(0, 180_000).toLowerCase() : '';
    if (!html) {
      await res.body?.cancel().catch(() => {});
      continue;
    }

    const atsReg = getRegistrableDomain(atsHost);
    const hasExactAtsHost = html.includes(atsHost.toLowerCase());
    const hasTenantLink = Boolean(
      atsTenantSlug &&
      atsTenantSlug.length >= 3 &&
      html.includes(atsReg) &&
      html.includes(atsTenantSlug.toLowerCase())
    );
    if (hasExactAtsHost || hasTenantLink) {
      return {
        verified: true,
        sourceUrl: check.parsed.toString(),
        officialRegDomain: psl.registrableDomain,
      };
    }
  }
  return { verified: false };
}

/**
 * Layer E: Free Security Intelligence + Public APIs:
 * - Controlled test dataset
 * - Local Postgres feed store (`Phishing.Database` MIT + synced exports)
 * - URLhaus Community API (`URLHAUS_AUTH_KEY`)
 * - Google Web Risk Lookup API (`GOOGLE_WEB_RISK_API_KEY`, free tier 100k calls/mo) + fallback Safe Browsing
 * - urlscan.io Public Search API (`URLSCAN_API_KEY`)
 */
export async function checkFreeThreatIntelligence(
  admin: ReturnType<typeof getAdminClient>,
  urlsToCheck: string[],
  domainsToCheck: string[]
) {
  const uniqueUrls = Array.from(new Set(urlsToCheck.filter(Boolean)));
  const uniqueHosts = Array.from(new Set(domainsToCheck.filter(Boolean).map((d) => d.toLowerCase())));
  const sources: EvidenceSourceItem[] = [];

  for (const u of uniqueUrls) {
    try {
      const h = new URL(u).hostname.toLowerCase();
      if (TEST_THREAT_HOSTS.has(h)) {
        sources.push({
          id: 'controlled_test_dataset',
          name: 'Controlled Security Test Dataset',
          category: 'community_feed',
          status: 'failed',
          costTier: 'zero_cost',
          detail: `Matched controlled malicious test host (${h}).`,
        });
        return {
          status: 'failed' as const,
          provider: 'controlled_security_test_dataset',
          threats: ['SOCIAL_ENGINEERING / TEST_THREAT_INDICATOR'],
          note: `Matched controlled malicious test indicator (${h}).`,
          sources,
        };
      }
    } catch { /* ignore */ }
  }

  let dbFeedHit: { source: string; threat_label: string; indicator_value: string } | null = null;
  let dbFeedCountAvailable = false;
  if (admin) {
    const candidatesToHash: string[] = [];
    for (const u of uniqueUrls) {
      try { candidatesToHash.push(normalizeCanonicalUrl(new URL(u)).toLowerCase()); }
      catch { candidatesToHash.push(u.trim().toLowerCase()); }
    }
    for (const h of uniqueHosts) {
      candidatesToHash.push(h);
      candidatesToHash.push(getRegistrableDomain(h));
    }
    const hashes = await Promise.all(Array.from(new Set(candidatesToHash)).map((c) => sha256Hex(c)));
    const [matchRes, countRes] = await Promise.allSettled([
      hashes.length > 0
        ? admin.from('career_guard_threat_feeds').select('source, threat_label, indicator_value')
            .in('indicator_hash', hashes).gt('expires_at', new Date().toISOString()).limit(1)
        : Promise.resolve({ data: [], error: null }),
      admin.from('career_guard_threat_feeds').select('id', { count: 'exact', head: true }),
    ]);
    if (countRes.status === 'fulfilled' && !countRes.value.error && (countRes.value.count ?? 0) > 0) dbFeedCountAvailable = true;
    if (matchRes.status === 'fulfilled' && Array.isArray(matchRes.value.data) && matchRes.value.data.length > 0) {
      dbFeedHit = matchRes.value.data[0] as { source: string; threat_label: string; indicator_value: string };
    }
  }

  sources.push({
    id: 'phishing_database_mit',
    name: 'Phishing.Database (MIT Open Feed) & Local Store',
    category: 'community_feed',
    status: dbFeedHit ? 'failed' : dbFeedCountAvailable ? 'passed' : 'unavailable',
    costTier: 'zero_cost',
    detail: dbFeedHit
      ? `Matched synced ${dbFeedHit.source} threat indicator (${dbFeedHit.threat_label}).`
      : dbFeedCountAvailable
      ? 'Checked synced local community threat store with zero matches.'
      : 'Local community feed cache is currently empty.',
  });

  if (dbFeedHit) {
    return {
      status: 'failed' as const,
      provider: dbFeedHit.source,
      threats: [dbFeedHit.threat_label.toUpperCase()],
      note: `Flagged in synced ${dbFeedHit.source} threat feed (${dbFeedHit.threat_label}).`,
      sources,
    };
  }

  const urlhausKey = Deno.env.get('URLHAUS_AUTH_KEY')?.trim();
  const webRiskKey = Deno.env.get('GOOGLE_WEB_RISK_API_KEY')?.trim();
  const safeBrowsingKey = Deno.env.get('GOOGLE_SAFE_BROWSING_API_KEY')?.trim();
  const urlscanKey = Deno.env.get('URLSCAN_API_KEY')?.trim();

  const urlhausCheck = async () => {
    if (!urlhausKey) {
      return {
        source: {
          id: 'urlhaus_community',
          name: 'URLhaus (abuse.ch Community API)',
          category: 'free_api' as const,
          status: 'unavailable' as CheckStatus,
          costTier: 'zero_cost' as const,
          detail: 'Optional `URLHAUS_AUTH_KEY` not configured; skipped cleanly.',
        },
        matched: false,
        threat: '',
      };
    }
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2400);
      const res = await fetch('https://urlhaus-api.abuse.ch/v1/url/', {
        method: 'POST',
        headers: {
          'Auth-Key': urlhausKey,
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'OpportunityFinder-CareerGuard/3.0',
        },
        body: new URLSearchParams({ url: uniqueUrls[0] }).toString(),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) {
        return {
          source: {
            id: 'urlhaus_community', name: 'URLhaus (abuse.ch Community API)',
            category: 'free_api' as const, status: 'unavailable' as CheckStatus, costTier: 'zero_cost' as const,
            detail: `URLhaus API returned HTTP ${res.status}; treated as unavailable.`,
          },
          matched: false, threat: '',
        };
      }
      const data = await res.json();
      if (data?.query_status === 'ok') {
        const threatName = String(data.threat || 'malware_download');
        return {
          source: {
            id: 'urlhaus_community', name: 'URLhaus (abuse.ch Community API)',
            category: 'free_api' as const, status: 'failed' as CheckStatus, costTier: 'zero_cost' as const,
            detail: `Flagged by URLhaus (${threatName}).`,
          },
          matched: true, threat: `URLHAUS:${threatName.toUpperCase()}`,
        };
      }
      return {
        source: {
          id: 'urlhaus_community', name: 'URLhaus (abuse.ch Community API)',
          category: 'free_api' as const, status: 'passed' as CheckStatus, costTier: 'zero_cost' as const,
          detail: 'No malware match returned by URLhaus live query.',
        },
        matched: false, threat: '',
      };
    } catch {
      return {
        source: {
          id: 'urlhaus_community', name: 'URLhaus (abuse.ch Community API)',
          category: 'free_api' as const, status: 'unavailable' as CheckStatus, costTier: 'zero_cost' as const,
          detail: 'URLhaus lookup timed out cleanly.',
        },
        matched: false, threat: '',
      };
    }
  };

  const webRiskCheck = async () => {
    if (webRiskKey) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 2400);
        const params = new URLSearchParams();
        params.set('key', webRiskKey);
        params.append('threatTypes', 'MALWARE');
        params.append('threatTypes', 'SOCIAL_ENGINEERING');
        params.append('threatTypes', 'UNWANTED_SOFTWARE');
        params.set('uri', uniqueUrls[0]);
        const res = await fetch(`https://webrisk.googleapis.com/v1/uris:search?${params.toString()}`, {
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (!res.ok) {
          return {
            source: {
              id: 'google_web_risk_lookup', name: 'Google Web Risk Lookup API (Free 100k/mo)',
              category: 'free_api' as const, status: 'unavailable' as CheckStatus, costTier: 'zero_cost' as const,
              detail: `Google Web Risk returned HTTP ${res.status}; treated as unavailable.`,
            },
            matched: false, threat: '',
          };
        }
        const data = (await res.json()) as { threat?: { threatTypes?: string[] } };
        if (Array.isArray(data?.threat?.threatTypes) && data.threat.threatTypes.length > 0) {
          const types = data.threat.threatTypes.join(', ');
          return {
            source: {
              id: 'google_web_risk_lookup', name: 'Google Web Risk Lookup API (Free 100k/mo)',
              category: 'free_api' as const, status: 'failed' as CheckStatus, costTier: 'zero_cost' as const,
              detail: `Flagged by Google Web Risk (${types}).`,
            },
            matched: true, threat: `WEB_RISK:${types}`,
          };
        }
        return {
          source: {
            id: 'google_web_risk_lookup', name: 'Google Web Risk Lookup API (Free 100k/mo)',
            category: 'free_api' as const, status: 'passed' as CheckStatus, costTier: 'zero_cost' as const,
            detail: 'Clean lookup in Google Web Risk Lookup API.',
          },
          matched: false, threat: '',
        };
      } catch {
        return {
          source: {
            id: 'google_web_risk_lookup', name: 'Google Web Risk Lookup API (Free 100k/mo)',
            category: 'free_api' as const, status: 'unavailable' as CheckStatus, costTier: 'zero_cost' as const,
            detail: 'Google Web Risk lookup timed out cleanly.',
          },
          matched: false, threat: '',
        };
      }
    }

    if (safeBrowsingKey) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 2400);
        const res = await fetch(
          `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(safeBrowsingKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              client: { clientId: 'opportunityfinder-careerguard', clientVersion: '3.0' },
              threatInfo: {
                threatTypes: ['MALWARE', 'SOCIAL_ENGINEERING', 'UNWANTED_SOFTWARE'],
                platformTypes: ['ANY_PLATFORM'],
                threatEntryTypes: ['URL'],
                threatEntries: uniqueUrls.slice(0, 5).map((u) => ({ url: u })),
              },
            }),
            signal: controller.signal,
          }
        );
        clearTimeout(timer);
        if (!res.ok) {
          return {
            source: {
              id: 'google_web_risk_lookup', name: 'Google Safe Browsing / Web Risk Fallback',
              category: 'free_api' as const, status: 'unavailable' as CheckStatus, costTier: 'zero_cost' as const,
              detail: `Safe Browsing returned HTTP ${res.status}; treated as unavailable.`,
            },
            matched: false, threat: '',
          };
        }
        const data = await res.json();
        if (Array.isArray(data?.matches) && data.matches.length > 0) {
          const types = Array.from(new Set(data.matches.map((m: { threatType?: string }) => m.threatType || 'THREAT'))).join(', ');
          return {
            source: {
              id: 'google_web_risk_lookup', name: 'Google Safe Browsing / Web Risk Fallback',
              category: 'free_api' as const, status: 'failed' as CheckStatus, costTier: 'zero_cost' as const,
              detail: `Flagged by Safe Browsing (${types}).`,
            },
            matched: true, threat: types,
          };
        }
        return {
          source: {
            id: 'google_web_risk_lookup', name: 'Google Safe Browsing / Web Risk Fallback',
            category: 'free_api' as const, status: 'passed' as CheckStatus, costTier: 'zero_cost' as const,
            detail: 'Clean lookup in Safe Browsing v4.',
          },
          matched: false, threat: '',
        };
      } catch {
        // ignore
      }
    }

    return {
      source: {
        id: 'google_web_risk_lookup',
        name: 'Google Web Risk Lookup API (Free 100k/mo)',
        category: 'free_api' as const,
        status: 'unavailable' as CheckStatus,
        costTier: 'zero_cost' as const,
        detail: 'Optional `GOOGLE_WEB_RISK_API_KEY` not configured; skipped cleanly.',
      },
      matched: false,
      threat: '',
    };
  };

  const urlscanCheck = async () => {
    const targetDomain = getRegistrableDomain(uniqueHosts[0] || '');
    if (!urlscanKey || !targetDomain) {
      return {
        source: {
          id: 'urlscan_public_search',
          name: 'urlscan.io Public Threat Search (Optional Free API)',
          category: 'free_api' as const,
          status: 'unavailable' as CheckStatus,
          costTier: 'zero_cost' as const,
          detail: 'Optional `URLSCAN_API_KEY` not configured; skipped cleanly without submitting private URLs.',
        },
        matched: false,
        threat: '',
      };
    }
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2400);
      const res = await fetch(
        `https://urlscan.io/api/v1/search/?q=domain:${encodeURIComponent(targetDomain)}&size=5`,
        {
          headers: { 'API-Key': urlscanKey, Accept: 'application/json' },
          signal: controller.signal,
        }
      );
      clearTimeout(timer);
      if (!res.ok) {
        return {
          source: {
            id: 'urlscan_public_search', name: 'urlscan.io Public Threat Search (Optional Free API)',
            category: 'free_api' as const, status: 'unavailable' as CheckStatus, costTier: 'zero_cost' as const,
            detail: `urlscan.io returned HTTP ${res.status}; treated as unavailable.`,
          },
          matched: false, threat: '',
        };
      }
      const data = (await res.json()) as {
        results?: Array<{ verdicts?: { overall?: { malicious?: boolean; tags?: string[] } } }>;
      };
      const maliciousScan = Array.isArray(data?.results)
        ? data.results.find((r) => r?.verdicts?.overall?.malicious === true)
        : undefined;
      if (maliciousScan) {
        const tags = maliciousScan.verdicts?.overall?.tags?.join(', ') || 'malicious';
        return {
          source: {
            id: 'urlscan_public_search', name: 'urlscan.io Public Threat Search (Optional Free API)',
            category: 'free_api' as const, status: 'failed' as CheckStatus, costTier: 'zero_cost' as const,
            detail: `Public urlscan.io history flagged domain (${tags}).`,
          },
          matched: true, threat: `URLSCAN:${tags.toUpperCase()}`,
        };
      }
      return {
        source: {
          id: 'urlscan_public_search', name: 'urlscan.io Public Threat Search (Optional Free API)',
          category: 'free_api' as const, status: 'passed' as CheckStatus, costTier: 'zero_cost' as const,
          detail: `No malicious verdicts on domain ${targetDomain} in public urlscan.io records.`,
        },
        matched: false, threat: '',
      };
    } catch {
      return {
        source: {
          id: 'urlscan_public_search', name: 'urlscan.io Public Threat Search (Optional Free API)',
          category: 'free_api' as const, status: 'unavailable' as CheckStatus, costTier: 'zero_cost' as const,
          detail: 'urlscan.io query timed out cleanly.',
        },
        matched: false, threat: '',
      };
    }
  };

  const [uhRes, wrRes, usRes] = await Promise.all([urlhausCheck(), webRiskCheck(), urlscanCheck()]);
  sources.push(uhRes.source, wrRes.source, usRes.source);

  const threats: string[] = [];
  if (uhRes.matched) threats.push(uhRes.threat);
  if (wrRes.matched) threats.push(wrRes.threat);
  if (usRes.matched) threats.push(usRes.threat);

  if (threats.length > 0) {
    return {
      status: 'failed' as const,
      provider: threats.join(' + '),
      threats,
      note: `Flagged by security reputation source(s): ${threats.join(', ')}.`,
      sources,
    };
  }

  const hasAnyPassedFeed = sources.some((s) => s.status === 'passed');
  return {
    status: (hasAnyPassedFeed ? 'passed' : 'unavailable') as 'passed' | 'unavailable',
    provider: hasAnyPassedFeed ? 'zero_cost_reputation_apis' : 'optional_reputation_unconfigured',
    threats: [] as string[],
    note: hasAnyPassedFeed
      ? 'No threat matches returned in configured free security feeds (clean reputation alone does not establish legitimacy).'
      : 'External reputation APIs are optional or unconfigured; evaluated cleanly via native DNS, TLS, RDAP, ATS, and directory verification.',
    sources,
  };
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
  const tokensA = na.split(/\s+/).filter((t) => t.length >= 2);
  const tokensB = nb.split(/\s+/).filter((t) => t.length >= 2);
  if (tokensA.some((t) => t.length >= 3 && tokensB.includes(t))) return true;
  const initialsA = tokensA.map((t) => t[0]).join('');
  const initialsB = tokensB.map((t) => t[0]).join('');
  const compactA = na.replace(/\s+/g, '');
  const compactB = nb.replace(/\s+/g, '');
  return (
    (initialsB.length >= 3 && initialsB === compactA) ||
    (initialsA.length >= 3 && initialsA === compactB)
  );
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
