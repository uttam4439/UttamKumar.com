import type { Company } from '../types/company';
import type { DirectoryMatchResult, UrlAnalysisSummary } from '../types/careerGuard';

const ICANN_MULTI_PART_SUFFIXES = new Set([
  // India
  'co.in', 'org.in', 'net.in', 'ac.in', 'edu.in', 'gov.in', 'firm.in', 'gen.in', 'ind.in', 'res.in',
  // UK
  'co.uk', 'org.uk', 'me.uk', 'ltd.uk', 'plc.uk', 'ac.uk', 'gov.uk', 'net.uk',
  // Australia & NZ
  'com.au', 'net.au', 'org.au', 'edu.au', 'gov.au', 'asn.au', 'id.au',
  'co.nz', 'org.nz', 'net.nz', 'ac.nz', 'govt.nz',
  // Asia-Pacific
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
  // Europe / Americas / Africa / Middle East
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

export interface RecognizedAtsInfo {
  name: string;
  tenantSlug?: string;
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

const SHORTENER_HOSTS = new Set([
  'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'buff.ly',
  'cutt.ly', 'rb.gy', 'shorturl.at', 'tiny.cc', 'rebrand.ly', 'short.io', 'clk.sh',
]);

const THIRD_PARTY_FORM_PATTERNS: Array<{ match: (host: string, path: string, reg: string) => boolean; label: string }> = [
  { match: (h, p) => (h === 'docs.google.com' && p.includes('/forms')) || h === 'forms.gle', label: 'Google Forms' },
  { match: (h) => h === 'forms.office.com' || h === 'forms.cloud.microsoft', label: 'Microsoft Forms' },
  { match: (_h, _p, reg) => reg === 'typeform.com', label: 'Typeform' },
  { match: (_h, _p, reg) => reg === 'jotform.com', label: 'Jotform' },
  { match: (_h, _p, reg) => reg === 'tally.so', label: 'Tally Forms' },
  { match: (_h, _p, reg) => reg === 'airtable.com', label: 'Airtable Form' },
  { match: (_h, _p, reg) => reg === 'surveymonkey.com', label: 'SurveyMonkey' },
];

const CONTROLLED_TEST_THREAT_HOSTS = new Set([
  'testsafebrowsing.appspot.com',
  'malware.testing.google.test',
  'ianfette.org',
  'phishing.testing.google.test',
]);

const RISKY_TLDS = new Set(['tk', 'ml', 'ga', 'cf', 'gq', 'top', 'xyz', 'click', 'zip', 'mov', 'work', 'buzz']);

const COMMON_BRAND_DOMAINS = [
  'google.com', 'microsoft.com', 'amazon.jobs', 'amazon.com', 'tcs.com', 'infosys.com',
  'wipro.com', 'accenture.com', 'flipkart.com', 'swiggy.com', 'zomato.com', 'phonepe.com',
  'razorpay.com', 'paytm.com', 'zoho.com', 'ibm.com', 'deloitte.com', 'oracle.com',
  'openai.com', 'anthropic.com', 'meta.com', 'apple.com', 'adobe.com', 'salesforce.com',
];

function isIpv4Literal(host: string): boolean {
  return /^\d+\.\d+\.\d+\.\d+$/.test(host);
}

function isIpv6Literal(host: string): boolean {
  const clean = host.replace(/^\[|\]$/g, '');
  return clean.includes(':') && /^[0-9a-f:]+(?:\.\d+\.\d+\.\d+)?$/i.test(clean);
}

export function isPrivateOrReservedIpv4(ip: string): boolean {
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

export function isPrivateOrReservedIpv6(ip: string): boolean {
  const norm = ip.toLowerCase().replace(/^\[|\]$/g, '');
  if (norm === '::' || norm === '::1' || norm === '0:0:0:0:0:0:0:1' || norm === '0:0:0:0:0:0:0:0') return true;
  if (/^fe[89ab][0-9a-f]:/i.test(norm)) return true;
  if (/^(fc|fd)[0-9a-f]{2}:/i.test(norm)) return true;
  if (norm.startsWith('64:ff9b:')) return true;
  if (norm.startsWith('100::')) return true;
  if (norm.startsWith('2001:db8:')) return true;
  if (norm.startsWith('::ffff:')) {
    const mapped = norm.slice('::ffff:'.length);
    if (isIpv4Literal(mapped)) return isPrivateOrReservedIpv4(mapped);
    return true;
  }
  return false;
}

export function isBlockedLocalOrPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.+$/, '').replace(/^\[|\]$/g, '');
  if (!host || host === 'localhost' || host.endsWith('.localhost')) return true;
  if (host.endsWith('.local') || host.endsWith('.internal') || host.endsWith('.arpa') || host.endsWith('.home')) return true;
  if (/^(?:\d+|0x[0-9a-f]+|0[0-7]+)(?:\.(?:\d+|0x[0-9a-f]+|0[0-7]+)){0,3}$/i.test(host)) {
    if (!isIpv4Literal(host)) return true; // Block bare integer / hex / octal IP representations
    return isPrivateOrReservedIpv4(host);
  }
  if (host.includes(':')) {
    return isPrivateOrReservedIpv6(host);
  }
  return false;
}

export function normalizeHostname(hostname: string): string {
  return hostname.trim().toLowerCase().replace(/\.+$/, '');
}

/**
 * PSL-aware domain parser separating ICANN & private multi-tenant public suffixes cleanly.
 */
export function parseDomainWithPsl(hostname: string): ParsedPslDomain {
  const host = normalizeHostname(hostname).replace(/^\[|\]$/g, '');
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

  // Check longest matching public suffix rule (3 labels, then 2 labels)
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

export function detectRecognizedAts(parsedUrl: URL): RecognizedAtsInfo | null {
  const host = normalizeHostname(parsedUrl.hostname);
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
      return {
        name: entry.name,
        tenantSlug: tenantSlug || undefined,
      };
    }
  }

  return null;
}

const HUB_SECOND_SEGMENTS = new Set([
  'search', 'results', 'filter', 'all', 'explore', 'index', 'home',
  'browse', 'list', 'category', 'categories', 'team', 'teams', 'location', 'locations',
  'publicjobs', 'posting', 'details', 'apply',
]);

const TRACKING_QUERY_PARAMS = new Set([
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
  'fbclid', 'gclid', 'dclid', 'msclkid', 'mc_cid', 'mc_eid', '_hsenc', 'mkt_tok',
]);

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

export function analyzeUrlPathRoleSignals(parsedUrl: URL): {
  looksLikeJobDetailPath: boolean;
  looksLikeGenericHomepagePath: boolean;
} {
  const path = parsedUrl.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  const search = parsedUrl.search.toLowerCase();
  const segments = path.split('/').filter(Boolean);
  const lastSeg = segments[segments.length - 1] ?? '';

  const hasJobQueryParam = /(?:^|[?&])(jobid|jid|gh_jid|pid|positionid|roleid|openingid|postingid|reqid|requisitionid|reqno|vacancyid|posting|req|id|job_id|job)=[a-z0-9_.-]{2,}/i.test(
    search
  );

  const jobSegMatch = path.match(
    /\/(?:job|jobs|company-job|jobdetails|job-details|job-detail|job-description|reqid|position|positions|requisition|vacancy|vacancies|opening|openings|role|roles|posting|postings|details|career-opportunity)\/([^/]+)(?:\/([^/]+))?/i
  );
  const hasConcreteSegTarget = Boolean(
    jobSegMatch && (!HUB_SECOND_SEGMENTS.has(jobSegMatch[1]) || Boolean(jobSegMatch[2]))
  );

  const hasJobSegment =
    hasConcreteSegTarget ||
    /\/jobdetails(?:\/|$)/i.test(path) ||
    /\/reqid\/[a-z0-9_-]{3,}/i.test(path) ||
    (hasJobQueryParam && /(?:^|\/)(?:job|jobs|career|careers)(?:\/|$)/i.test(path)) ||
    /\/jobs\/view\/\d+/i.test(path);

  const hubTokens = new Set([
    'careers', 'career', 'jobs', 'joblist', 'jobsearch', 'about', 'in-en', 'en-us', 'us-en',
    'global', 'india', 'home', 'openings', 'opportunities', 'applications', 'results', 'search',
  ]);
  const isGenericHub =
    !hasJobQueryParam &&
    !hasJobSegment &&
    (path === '/' ||
      HUB_SECOND_SEGMENTS.has(lastSeg) ||
      (segments.length <= 5 &&
        segments.every((s) => hubTokens.has(s) || /^[a-z]{2}-[a-z]{2}$/i.test(s))));

  return {
    looksLikeJobDetailPath: hasJobQueryParam || hasJobSegment,
    looksLikeGenericHomepagePath: isGenericHub,
  };
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = i - 1;
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

function normalizeHomoglyphs(input: string): string {
  return input
    .replace(/0/g, 'o')
    .replace(/1/g, 'l')
    .replace(/rn/g, 'm')
    .replace(/vv/g, 'w')
    .replace(/3/g, 'e')
    .replace(/5/g, 's');
}

function slugifyCompanyName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function doesTenantMatchCompany(tenantSlug: string | undefined, company: Company): boolean {
  if (!tenantSlug) return false;
  const normTenant = tenantSlug.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (normTenant.length < 3) return false;

  const compCompact = slugifyCompanyName(company.name);
  const firstWord = company.name.toLowerCase().split(/[\s(]+/)[0]?.replace(/[^a-z0-9]/g, '') ?? '';

  if (compCompact.includes(normTenant) || normTenant.includes(firstWord)) {
    return firstWord.length >= 3 && (normTenant === firstWord || compCompact.includes(normTenant) || normTenant.includes(compCompact));
  }

  try {
    const dirStem = parseDomainWithPsl(new URL(company.careersUrl).hostname).domainStem;
    if (dirStem.length >= 3 && (normTenant === dirStem || normTenant.startsWith(dirStem))) {
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

function hasUnusualQueryParameters(parsed: URL): boolean {
  const suspiciousParamKeys = ['redirect', 'next', 'upi', 'pay', 'fee', 'otp', 'passwd', 'cmd', 'verify_acc'];
  for (const [key, val] of parsed.searchParams.entries()) {
    const lk = key.toLowerCase();
    if (suspiciousParamKeys.includes(lk)) return true;
    if (val.length > 260) return true;
    if (/^https?:\/\//i.test(val) && !val.includes(parsed.hostname)) return true;
  }
  return parsed.search.length > 420;
}

export function validateExternalUrlSyntax(rawUrl: string): {
  valid: boolean;
  parsed?: URL;
  error?: string;
} {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return { valid: false, error: 'Please enter the opportunity URL to verify.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Invalid URL syntax. Include https:// or http:// followed by a valid domain.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, error: `Unsupported protocol "${parsed.protocol}". Only HTTP and HTTPS links are accepted.` };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, error: 'URL contains embedded credentials (@), which can disguise the real destination host.' };
  }

  if (parsed.port && parsed.port !== '80' && parsed.port !== '443') {
    return { valid: false, error: `Non-standard port (${parsed.port}) is blocked for security verification.` };
  }

  const host = normalizeHostname(parsed.hostname);
  if (!host || (!host.includes('.') && !host.includes(':')) || host.startsWith('.') || host.endsWith('.')) {
    return { valid: false, error: 'Please enter a valid public domain name (e.g., https://company.com/careers).' };
  }

  if (isBlockedLocalOrPrivateHost(host)) {
    return { valid: false, error: 'Localhost, internal network names, and private/reserved IP addresses cannot be verified.' };
  }

  return { valid: true, parsed };
}

function isSharedAtsHost(host: string, regDomain: string): boolean {
  return Boolean(PATH_TENANT_ATS_HOSTS[host]) || SHARED_ATS_REG_DOMAINS.has(regDomain);
}

function extractFirstPathSlug(pathname: string): string {
  return pathname.split('/').filter(Boolean)[0]?.toLowerCase() ?? '';
}

export function matchOpportunityDirectory(
  parsedUrl: URL,
  companyNameInput: string | undefined,
  companies: Company[]
): DirectoryMatchResult {
  const host = normalizeHostname(parsedUrl.hostname);
  const psl = parseDomainWithPsl(host);
  const regDomain = psl.registrableDomain;
  const pathname = parsedUrl.pathname.toLowerCase();
  const slug = extractFirstPathSlug(parsedUrl.pathname);

  const isShortener = SHORTENER_HOSTS.has(host) || SHORTENER_HOSTS.has(regDomain);
  const formMatch = THIRD_PARTY_FORM_PATTERNS.find((p) => p.match(host, pathname, regDomain));
  const atsInfo = detectRecognizedAts(parsedUrl);

  if (!isShortener && !formMatch && !psl.isIpLiteral) {
    const submittedIsSharedAts = isSharedAtsHost(host, regDomain);

    for (const company of companies) {
      try {
        const dirParsed = new URL(company.careersUrl);
        const dirHost = normalizeHostname(dirParsed.hostname);
        const dirReg = parseDomainWithPsl(dirHost).registrableDomain;

        if (isSharedAtsHost(dirHost, dirReg)) {
          if (dirReg === regDomain && dirHost === host) {
            const dirSlug = extractFirstPathSlug(dirParsed.pathname);
            if (dirSlug && slug && dirSlug === slug) {
              return {
                matched: true,
                companyId: company.id,
                companyName: company.name,
                careersUrl: company.careersUrl,
                lastVerified: company.lastVerified,
                matchBasis: 'official_ats_portal',
                atsProvider: atsInfo?.name,
                note: `URL matches verified ATS portal for ${company.name} in the Opportunity Finder directory (checked ${company.lastVerified}).`,
              };
            }
          }
          continue;
        }

        if (!submittedIsSharedAts && dirReg === regDomain) {
          return {
            matched: true,
            companyId: company.id,
            companyName: company.name,
            careersUrl: company.careersUrl,
            lastVerified: company.lastVerified,
            matchBasis: 'official_domain',
            note: `Domain (${regDomain}) matches ${company.name} in the Opportunity Finder directory (last verified ${company.lastVerified}).`,
          };
        }
      } catch {
        // skip invalid url in data
      }
    }

    if (submittedIsSharedAts && atsInfo?.tenantSlug) {
      const matchedTenantCompany = companies.find((c) => doesTenantMatchCompany(atsInfo.tenantSlug, c));
      if (matchedTenantCompany) {
        return {
          matched: true,
          companyId: matchedTenantCompany.id,
          companyName: matchedTenantCompany.name,
          careersUrl: matchedTenantCompany.careersUrl,
          lastVerified: matchedTenantCompany.lastVerified,
          matchBasis: 'recognized_ats_tenant',
          atsProvider: atsInfo.name,
          note: `Hosted on recognized recruitment platform ${atsInfo.name} with verified employer tenant "${atsInfo.tenantSlug}" matching ${matchedTenantCompany.name}.`,
        };
      }
    }
  }

  if (companyNameInput && companyNameInput.trim().length >= 2) {
    const q = companyNameInput.trim().toLowerCase();
    const candidate = companies.find(
      (c) => c.name.toLowerCase() === q || c.name.toLowerCase().includes(q)
    );
    if (candidate) {
      let candidateDomain = '';
      try {
        candidateDomain = parseDomainWithPsl(new URL(candidate.careersUrl).hostname).registrableDomain;
      } catch {
        candidateDomain = '';
      }
      if (formMatch) {
        return {
          matched: false,
          companyId: candidate.id,
          companyName: candidate.name,
          careersUrl: candidate.careersUrl,
          lastVerified: candidate.lastVerified,
          matchBasis: 'none',
          note: `Submitted link uses ${formMatch.label} (${host}), not ${candidate.name}'s official verified portal (${candidateDomain || candidate.careersUrl}).`,
        };
      }
      return {
        matched: false,
        companyId: candidate.id,
        companyName: candidate.name,
        careersUrl: candidate.careersUrl,
        lastVerified: candidate.lastVerified,
        matchBasis: 'none',
        atsProvider: atsInfo?.name,
        note: candidateDomain
          ? `Submitted domain (${regDomain}) does not match ${candidate.name}'s verified directory domain (${candidateDomain}).`
          : `Submitted domain (${regDomain}) could not be matched to ${candidate.name}'s verified directory entry.`,
      };
    }
  }

  if (formMatch) {
    return {
      matched: false,
      matchBasis: 'none',
      note: `Submitted link is hosted on third-party service ${formMatch.label} (${host}), not an official corporate career portal.`,
    };
  }

  return {
    matched: false,
    matchBasis: 'none',
    atsProvider: atsInfo?.name,
    note: atsInfo
      ? `Hosted on recognized ATS platform (${atsInfo.name}); tenant was not found in Opportunity Finder's curated directory.`
      : `Domain (${regDomain}) was not found in Opportunity Finder's curated directory.`,
  };
}

export function detectLookalikeAgainstKnownBrands(
  psl: ParsedPslDomain,
  companyNameInput: string | undefined,
  officialDomainInput: string | undefined,
  directoryCompanies: Company[]
): { lookalikeTarget?: string; suspiciousSubdomainReason?: string } {
  if (psl.isIpLiteral) {
    return {};
  }

  const host = psl.hostname;
  const regDomain = psl.registrableDomain;
  const parts = host.split('.');
  const tld = parts[parts.length - 1] ?? '';
  const stem = psl.domainStem;
  const normStem = normalizeHomoglyphs(stem);

  if (isSharedAtsHost(host, regDomain)) {
    return {};
  }

  const brandCandidates = new Set<string>(COMMON_BRAND_DOMAINS);
  if (officialDomainInput) brandCandidates.add(officialDomainInput);

  const companyNorm = companyNameInput?.trim().toLowerCase() ?? '';
  for (const c of directoryCompanies) {
    try {
      const d = parseDomainWithPsl(new URL(c.careersUrl).hostname).registrableDomain;
      if (
        c.featured ||
        (companyNorm.length >= 2 && c.name.toLowerCase().includes(companyNorm))
      ) {
        if (!isSharedAtsHost(d, d)) {
          brandCandidates.add(d);
        }
      }
    } catch {
      // ignore
    }
  }

  const companyTokens = companyNorm
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 4 && !['india', 'tech', 'technologies', 'services', 'solutions', 'global', 'group', 'private', 'limited', 'labs'].includes(t));

  for (const brandDomain of brandCandidates) {
    if (regDomain === brandDomain) {
      return {};
    }
    const brandStem = parseDomainWithPsl(brandDomain).domainStem;
    if (brandStem.length < 3) continue;

    // 1. Subdomain impersonation (including private-suffix hosting like tcs-careers.github.io)
    if (
      (psl.subdomain && psl.subdomain.includes(brandStem) && regDomain !== brandDomain) ||
      (psl.isPrivateSuffixHosting && stem.includes(brandStem))
    ) {
      return {
        lookalikeTarget: brandDomain,
        suspiciousSubdomainReason: psl.isPrivateSuffixHosting
          ? `Hosted on shared hosting suffix (${psl.publicSuffix}) with brand keyword "${brandStem}".`
          : `Subdomain "${psl.subdomain}" references "${brandStem}" while hosted on unrelated domain "${regDomain}".`,
      };
    }

    // 2. Typosquatting or homoglyph substitution
    if (stem !== brandStem) {
      const distRaw = levenshtein(stem, brandStem);
      const distHomo = levenshtein(normStem, brandStem);
      if ((brandStem.length >= 4 && distRaw <= 1) || (brandStem.length >= 5 && distHomo <= 1) || (brandStem.length >= 6 && distHomo <= 2)) {
        return {
          lookalikeTarget: brandDomain,
        };
      }
      const brandBoundaryRx = new RegExp(`(^|[^a-z0-9])${brandStem}([^a-z0-9]|$)`, 'i');
      const hasBrandStem = brandStem.length >= 4 ? stem.includes(brandStem) : brandBoundaryRx.test(stem);
      if (
        hasBrandStem &&
        /(career|job|hire|hiring|apply|portal|intern|offer|verify|hr)/i.test(stem)
      ) {
        return {
          lookalikeTarget: brandDomain,
        };
      }
    }
  }

  for (const token of companyTokens) {
    if (stem.includes(token) && stem !== token) {
      if (/(career|job|hire|hiring|apply|portal|intern|offer|verify|hr)/i.test(stem) || RISKY_TLDS.has(tld) || psl.isPrivateSuffixHosting) {
        return {
          lookalikeTarget: `${token} (company name mismatch)`,
        };
      }
    }
  }

  if (RISKY_TLDS.has(tld) && (parts.length >= 4 || /(career|job|offer|verify|intern|hr)/i.test(host))) {
    return {
      suspiciousSubdomainReason: `Uses a high-abuse top-level domain (.${tld}) combined with recruitment-themed keywords.`,
    };
  }

  if (parts.length >= 5) {
    return {
      suspiciousSubdomainReason: `Unusually deep subdomain chain (${parts.length} DNS labels) detected on "${host}".`,
    };
  }

  return {};
}

export function analyzeOpportunityUrl(
  rawSubmittedUrl: string,
  rawOfficialUrl: string | undefined,
  companyNameInput: string | undefined,
  directoryCompanies: Company[]
): UrlAnalysisSummary {
  const check = validateExternalUrlSyntax(rawSubmittedUrl);
  if (!check.valid || !check.parsed) {
    return {
      valid: false,
      validationError: check.error || 'Invalid URL.',
      submittedUrl: (rawSubmittedUrl || '').trim(),
      normalizedHostname: '',
      publicSuffix: '',
      registrableDomain: '',
      subdomain: '',
      isPrivateSuffixHosting: false,
      isIpLiteral: false,
      scheme: '',
      hasPunycode: false,
      hasUserinfo: (rawSubmittedUrl || '').includes('@'),
      hasUnusualParameters: false,
      isShortener: false,
      isThirdPartyForm: false,
      looksLikeJobDetailPath: false,
      looksLikeGenericHomepagePath: false,
      isTestMaliciousHost: false,
      directoryMatch: {
        matched: false,
        matchBasis: 'none',
        note: 'URL validation failed before directory comparison.',
      },
    };
  }

  const parsed = check.parsed;
  const psl = parseDomainWithPsl(parsed.hostname);
  const normalizedHostname = psl.hostname;
  const registrableDomain = psl.registrableDomain;
  const hasPunycode = normalizedHostname.split('.').some((label) => label.startsWith('xn--'));
  const hasUnusualParameters = hasUnusualQueryParameters(parsed);

  const isShortener = SHORTENER_HOSTS.has(normalizedHostname) || SHORTENER_HOSTS.has(registrableDomain);
  const formMatch = THIRD_PARTY_FORM_PATTERNS.find((p) =>
    p.match(normalizedHostname, parsed.pathname.toLowerCase(), registrableDomain)
  );
  const isThirdPartyForm = Boolean(formMatch);
  const atsInfo = !isShortener && !isThirdPartyForm ? detectRecognizedAts(parsed) : null;
  const pathSignals = analyzeUrlPathRoleSignals(parsed);
  const extractedJobId = extractJobIdFromUrl(parsed);
  const isTestMaliciousHost = CONTROLLED_TEST_THREAT_HOSTS.has(normalizedHostname);

  let officialUrlValid: boolean | undefined;
  let officialRegistrableDomain: string | undefined;
  let matchesUserOfficialUrl: boolean | undefined;

  if (rawOfficialUrl && rawOfficialUrl.trim()) {
    const officialCheck = validateExternalUrlSyntax(rawOfficialUrl);
    officialUrlValid = officialCheck.valid;
    if (officialCheck.valid && officialCheck.parsed) {
      officialRegistrableDomain = parseDomainWithPsl(officialCheck.parsed.hostname).registrableDomain;
      matchesUserOfficialUrl = registrableDomain === officialRegistrableDomain;
    }
  }

  const directoryMatch = matchOpportunityDirectory(parsed, companyNameInput, directoryCompanies);
  const lookalike = detectLookalikeAgainstKnownBrands(
    psl,
    companyNameInput,
    officialRegistrableDomain,
    directoryCompanies
  );

  return {
    valid: true,
    submittedUrl: parsed.toString(),
    normalizedHostname,
    publicSuffix: psl.publicSuffix,
    registrableDomain,
    subdomain: psl.subdomain,
    isPrivateSuffixHosting: psl.isPrivateSuffixHosting,
    isIpLiteral: psl.isIpLiteral,
    scheme: parsed.protocol,
    hasPunycode,
    hasUserinfo: false,
    hasUnusualParameters,
    isShortener,
    isThirdPartyForm,
    thirdPartyServiceName: formMatch?.label,
    recognizedAtsName: atsInfo?.name,
    atsTenantSlug: atsInfo?.tenantSlug,
    extractedJobId,
    looksLikeJobDetailPath: pathSignals.looksLikeJobDetailPath,
    looksLikeGenericHomepagePath: pathSignals.looksLikeGenericHomepagePath,
    isTestMaliciousHost,
    lookalikeTarget: lookalike.lookalikeTarget,
    suspiciousSubdomainReason: lookalike.suspiciousSubdomainReason,
    officialUrlValid,
    officialRegistrableDomain,
    matchesUserOfficialUrl,
    directoryMatch,
  };
}
