import type { Company } from '../types/company';
import type { DirectoryMatchResult, UrlAnalysisSummary } from '../types/careerGuard';

const MULTI_PART_TLDS = new Set([
  'co.in', 'org.in', 'net.in', 'ac.in', 'gov.in', 'edu.in', 'firm.in',
  'co.uk', 'org.uk', 'ac.uk', 'com.au', 'com.sg', 'co.jp', 'com.br',
]);

const SHARED_ATS_HOSTS = new Set([
  'greenhouse.io',
  'boards.greenhouse.io',
  'job-boards.greenhouse.io',
  'lever.co',
  'jobs.lever.co',
  'ashbyhq.com',
  'jobs.ashbyhq.com',
  'smartrecruiters.com',
  'jobs.smartrecruiters.com',
  'careers.smartrecruiters.com',
  'workable.com',
  'apply.workable.com',
  'zohorecruit.in',
  'zohorecruit.com',
  'bamboohr.com',
  'recruitee.com',
  'darwinbox.in',
  'keka.com',
  'freshteam.com',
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

function hasUnusualQueryParameters(parsed: URL): boolean {
  const suspiciousParamKeys = ['token', 'redirect', 'next', 'upi', 'pay', 'fee', 'otp', 'passwd', 'cmd', 'verify_acc'];
  for (const [key, val] of parsed.searchParams.entries()) {
    const lk = key.toLowerCase();
    if (suspiciousParamKeys.includes(lk)) return true;
    if (val.length > 180) return true;
    if (/^https?:\/\//i.test(val) && !val.includes(parsed.hostname)) return true;
  }
  return parsed.search.length > 260;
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
  return SHARED_ATS_HOSTS.has(host) || SHARED_ATS_HOSTS.has(regDomain);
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

  // Third-party forms (e.g., docs.google.com/forms) and URL shorteners must never match a hosting provider's corporate entry
  if (!isShortener && !formMatch) {
    // If the submitted URL uses a shared ATS (e.g. greenhouse/lever/ashby), require matching both host and company slug
    const submittedIsSharedAts = isSharedAtsHost(host, regDomain);

    for (const company of companies) {
      try {
        const dirParsed = new URL(company.careersUrl);
        const dirHost = normalizeHostname(dirParsed.hostname);
        const dirReg = getRegistrableDomain(dirHost);

        if (isSharedAtsHost(dirHost, dirReg) || submittedIsSharedAts) {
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
                note: `URL matches verified ATS portal for ${company.name} in the Opportunity Finder directory (checked ${company.lastVerified}).`,
              };
            }
          }
          continue;
        }

        if (dirReg === regDomain) {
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
    note: `Domain (${regDomain}) was not found in Opportunity Finder's curated directory.`,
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

  const brandCandidates = new Set<string>(COMMON_BRAND_DOMAINS);
  if (officialDomainInput) brandCandidates.add(officialDomainInput);

  // Add matching company domains from directory + top featured directory domains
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

  // Also check explicit company name tokens when user didn't supply official URL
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
      // Hyphenated career/jobs spoofing domain: brand-careers.com, brandjobs.xyz
      if (
        stem.includes(brandStem) &&
        /(career|job|hire|hiring|apply|portal|intern|offer|verify|hr)/i.test(stem)
      ) {
        return {
          lookalikeTarget: brandDomain,
        };
      }
    }
  }

  // Check if user-entered company name token appears inside an unrelated domain with hiring/career spoofing words or risky TLD
  if (!isSharedAtsHost(hostname, regDomain)) {
    for (const token of companyTokens) {
      if (stem.includes(token) && stem !== token) {
        if (/(career|job|hire|hiring|apply|portal|intern|offer|verify|hr)/i.test(stem) || RISKY_TLDS.has(tld)) {
          return {
            lookalikeTarget: `${token} (company name mismatch)`,
          };
        }
      }
    }
  }

  if (RISKY_TLDS.has(tld) && (parts.length >= 4 || /(career|job|offer|verify|intern|hr)/i.test(hostname))) {
    return {
      suspiciousSubdomainReason: `Uses a high-abuse top-level domain (.${tld}) combined with recruitment-themed keywords.`,
    };
  }

  if (parts.length >= 5 && !isSharedAtsHost(hostname, regDomain)) {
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
    isTestMaliciousHost,
    lookalikeTarget: lookalike.lookalikeTarget,
    suspiciousSubdomainReason: lookalike.suspiciousSubdomainReason,
    officialUrlValid,
    officialRegistrableDomain,
    matchesUserOfficialUrl,
    directoryMatch,
  };
}
