import type { Company } from '../types/company';
import type { DirectoryMatchResult, UrlAnalysisSummary } from '../types/careerGuard';

const MULTI_PART_TLDS = new Set([
  'co.in', 'org.in', 'net.in', 'ac.in', 'gov.in', 'edu.in', 'firm.in',
  'co.uk', 'org.uk', 'ac.uk', 'com.au', 'com.sg', 'co.jp', 'com.br',
]);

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

const SHARED_ATS_REG_DOMAINS = new Set([
  'greenhouse.io',
  'lever.co',
  'ashbyhq.com',
  'smartrecruiters.com',
  'workable.com',
  'jobvite.com',
  'myworkdayjobs.com',
  'myworkdaysite.com',
  'icims.com',
  'zohorecruit.in',
  'zohorecruit.com',
  'bamboohr.com',
  'recruitee.com',
  'darwinbox.in',
  'keka.com',
  'freshteam.com',
  'taleo.net',
  'oraclecloud.com',
  'successfactors.com',
  'successfactors.eu',
  'eightfold.ai',
  'phenompeople.com',
  'brassring.com',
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

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

export function isBlockedLocalOrPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.+$/, '').replace(/^\[|\]$/g, '');
  if (!host || host === 'localhost' || host.endsWith('.localhost')) return true;
  if (host.endsWith('.local') || host.endsWith('.internal') || host.endsWith('.arpa')) return true;
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) return true;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) return isPrivateOrReservedIpv4(host);
  if (host.includes(':')) {
    return host === '::' || host === '::1' || host.startsWith('fe80:') || host.startsWith('fc') || host.startsWith('fd') || host.startsWith('::ffff:127.') || host.startsWith('::ffff:10.') || host.startsWith('::ffff:192.168.');
  }
  return false;
}

export function normalizeHostname(hostname: string): string {
  return hostname.trim().toLowerCase().replace(/\.+$/, '');
}

export function getRegistrableDomain(hostname: string): string {
  const host = normalizeHostname(hostname);
  const parts = host.split('.').filter(Boolean);
  if (parts.length <= 2) return host;
  const lastTwo = `${parts[parts.length - 2]}.${parts[parts.length - 1]}`;
  if (MULTI_PART_TLDS.has(lastTwo) && parts.length >= 3) {
    return `${parts[parts.length - 3]}.${lastTwo}`;
  }
  return lastTwo;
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
        tenantSlug = undefined as unknown as string;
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
    /\/(?:job|jobs|company-job|jobdetails|job-details|job-detail|job-description|reqid|position|positions|requisition|vacancy|vacancies|opening|openings|role|roles|posting|career-opportunity)\/([^/]+)(?:\/([^/]+))?/i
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

function extractBrandStem(regDomain: string): string {
  return regDomain.split('.')[0] || regDomain;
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
    const dirStem = extractBrandStem(getRegistrableDomain(new URL(company.careersUrl).hostname));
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
  if (!host || !host.includes('.') || host.startsWith('.') || host.endsWith('.')) {
    return { valid: false, error: 'Please enter a valid public domain name (e.g., https://company.com/careers).' };
  }

  if (isBlockedLocalOrPrivateHost(host)) {
    return { valid: false, error: 'Localhost, internal network names, and private IP addresses cannot be verified.' };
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
  const regDomain = getRegistrableDomain(host);
  const pathname = parsedUrl.pathname.toLowerCase();
  const slug = extractFirstPathSlug(parsedUrl.pathname);

  const isShortener = SHORTENER_HOSTS.has(host) || SHORTENER_HOSTS.has(regDomain);
  const formMatch = THIRD_PARTY_FORM_PATTERNS.find((p) => p.match(host, pathname, regDomain));
  const atsInfo = detectRecognizedAts(parsedUrl);

  // Third-party forms (e.g., docs.google.com/forms) and URL shorteners must never match a hosting provider's corporate entry
  if (!isShortener && !formMatch) {
    const submittedIsSharedAts = isSharedAtsHost(host, regDomain);

    for (const company of companies) {
      try {
        const dirParsed = new URL(company.careersUrl);
        const dirHost = normalizeHostname(dirParsed.hostname);
        const dirReg = getRegistrableDomain(dirHost);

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

    // Check recognized ATS tenant portal against curated company records (e.g., accenture.wd3.myworkdayjobs.com or greenhouse slug)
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

  // If user typed a company name that exists in our directory, highlight mismatch context
  if (companyNameInput && companyNameInput.trim().length >= 2) {
    const q = companyNameInput.trim().toLowerCase();
    const candidate = companies.find(
      (c) => c.name.toLowerCase() === q || c.name.toLowerCase().includes(q)
    );
    if (candidate) {
      let candidateDomain = '';
      try {
        candidateDomain = getRegistrableDomain(new URL(candidate.careersUrl).hostname);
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
      ? `Hosted on recognized ATS platform (${atsInfo.name}), though this tenant was not found in Opportunity Finder's curated directory.`
      : `Domain (${regDomain}) was not found in Opportunity Finder's curated directory.`,
  };
}

export function detectLookalikeAgainstKnownBrands(
  hostname: string,
  regDomain: string,
  companyNameInput: string | undefined,
  officialDomainInput: string | undefined,
  directoryCompanies: Company[]
): { lookalikeTarget?: string; suspiciousSubdomainReason?: string } {
  const parts = hostname.split('.');
  const tld = parts[parts.length - 1] ?? '';
  const stem = extractBrandStem(regDomain);
  const normStem = normalizeHomoglyphs(stem);

  if (isSharedAtsHost(hostname, regDomain)) {
    return {};
  }

  const brandCandidates = new Set<string>(COMMON_BRAND_DOMAINS);
  if (officialDomainInput) brandCandidates.add(officialDomainInput);

  const companyNorm = companyNameInput?.trim().toLowerCase() ?? '';
  for (const c of directoryCompanies) {
    try {
      const d = getRegistrableDomain(new URL(c.careersUrl).hostname);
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
    const brandStem = extractBrandStem(brandDomain);
    if (brandStem.length < 3) continue;

    // 1. Subdomain impersonation (e.g., tcs.careers-verify.xyz or infosys-jobs.portal.top)
    const subdomainPart = parts.slice(0, Math.max(0, parts.length - 2)).join('.');
    if (subdomainPart && subdomainPart.includes(brandStem) && regDomain !== brandDomain) {
      return {
        lookalikeTarget: brandDomain,
        suspiciousSubdomainReason: `Subdomain "${subdomainPart}" references "${brandStem}" while hosted on unrelated domain "${regDomain}".`,
      };
    }

    // 2. Typosquatting or homoglyph substitution (e.g., inf0sys.com, tc5-careers.com, goog1e.com)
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
      if (/(career|job|hire|hiring|apply|portal|intern|offer|verify|hr)/i.test(stem) || RISKY_TLDS.has(tld)) {
        return {
          lookalikeTarget: `${token} (company name mismatch)`,
        };
      }
    }
  }

  if (RISKY_TLDS.has(tld) && (parts.length >= 4 || /(career|job|offer|verify|intern|hr)/i.test(hostname))) {
    return {
      suspiciousSubdomainReason: `Uses a high-abuse top-level domain (.${tld}) combined with recruitment-themed keywords.`,
    };
  }

  if (parts.length >= 5) {
    return {
      suspiciousSubdomainReason: `Unusually deep subdomain chain (${parts.length} DNS labels) detected on "${hostname}".`,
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
      submittedUrl: rawSubmittedUrl.trim(),
      normalizedHostname: '',
      registrableDomain: '',
      scheme: '',
      hasPunycode: false,
      hasUserinfo: rawSubmittedUrl.includes('@'),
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
  const normalizedHostname = normalizeHostname(parsed.hostname);
  const registrableDomain = getRegistrableDomain(normalizedHostname);
  const hasPunycode = normalizedHostname.split('.').some((label) => label.startsWith('xn--'));
  const hasUnusualParameters = hasUnusualQueryParameters(parsed);

  const isShortener = SHORTENER_HOSTS.has(normalizedHostname) || SHORTENER_HOSTS.has(registrableDomain);
  const formMatch = THIRD_PARTY_FORM_PATTERNS.find((p) =>
    p.match(normalizedHostname, parsed.pathname.toLowerCase(), registrableDomain)
  );
  const isThirdPartyForm = Boolean(formMatch);
  const atsInfo = !isShortener && !isThirdPartyForm ? detectRecognizedAts(parsed) : null;
  const pathSignals = analyzeUrlPathRoleSignals(parsed);
  const isTestMaliciousHost = CONTROLLED_TEST_THREAT_HOSTS.has(normalizedHostname);

  let officialUrlValid: boolean | undefined;
  let officialRegistrableDomain: string | undefined;
  let matchesUserOfficialUrl: boolean | undefined;

  if (rawOfficialUrl && rawOfficialUrl.trim()) {
    const officialCheck = validateExternalUrlSyntax(rawOfficialUrl);
    officialUrlValid = officialCheck.valid;
    if (officialCheck.valid && officialCheck.parsed) {
      officialRegistrableDomain = getRegistrableDomain(officialCheck.parsed.hostname);
      matchesUserOfficialUrl = registrableDomain === officialRegistrableDomain;
    }
  }

  const directoryMatch = matchOpportunityDirectory(parsed, companyNameInput, directoryCompanies);
  const lookalike = detectLookalikeAgainstKnownBrands(
    normalizedHostname,
    registrableDomain,
    companyNameInput,
    officialRegistrableDomain,
    directoryCompanies
  );

  return {
    valid: true,
    submittedUrl: parsed.toString(),
    normalizedHostname,
    registrableDomain,
    scheme: parsed.protocol,
    hasPunycode,
    hasUserinfo: false,
    hasUnusualParameters,
    isShortener,
    isThirdPartyForm,
    thirdPartyServiceName: formMatch?.label,
    recognizedAtsName: atsInfo?.name,
    atsTenantSlug: atsInfo?.tenantSlug,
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
