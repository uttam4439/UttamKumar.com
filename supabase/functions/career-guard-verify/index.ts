/**
 * Supabase Edge Function: career-guard-verify
 *
 * Zero-Budget Intelligent Job Verification Pipeline:
 * - Canonical URL normalization & 30s server-side request deduplication
 * - SSRF-safe DNS (`A`/`AAAA`/`MX`/`SPF`/`DMARC`), TLS/HTTPS, and redirect chain inspection
 * - Company & recognized ATS tenant matching against Supabase directory
 * - Live HTML / JSON-LD JobPosting inspection (vs generic hubs & expired listings)
 * - Zero-cost community threat intelligence (`Phishing.Database` MIT feed, optional free URLhaus / PhishTank / Google Safe Browsing v4 non-commercial)
 * - Explicit evidence source attribution & 5-tier verdict calculation
 */
import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import {
  analyzePathRoleShape,
  CHAT_REDIRECT_HOSTS,
  checkFreeThreatIntelligence,
  checkPersistentRateLimit,
  detectAtsFromUrl,
  detectServerLookalikeOrSpoof,
  generateCapabilityToken,
  getAdminClient,
  getAllowedPublicKeys,
  getRegistrableDomain,
  inspectUrlWithRedirects,
  isBlockedHostname,
  normalizeCanonicalUrl,
  normalizeCompanyToken,
  resolveDnsProfile,
  sha256Hex,
  SHORTENER_HOSTS,
  stringsMatchLoosely,
  THIRD_PARTY_FORM_HOSTS,
  validateExternalUrl,
  type CheckStatus,
  type EvidenceSourceItem,
  type EvidenceVerdict,
  type RiskLevelLabel,
} from './helpers.ts';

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

Deno.serve(async (req) => {
  const startedAt = Date.now();
  const requestId = crypto.randomUUID().slice(0, 12);

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: { ...CORS_HEADERS, ...NO_CACHE_HEADERS } });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed', requestId }, 405);
  }

  const allowedKeys = getAllowedPublicKeys();
  const sentKey = req.headers.get('apikey')?.trim() || '';
  if (allowedKeys.size > 0 && !allowedKeys.has(sentKey)) {
    console.warn(JSON.stringify({ tag: 'career-guard-verify', requestId, stage: 'auth_rejected', status: 401 }));
    return jsonResponse({ error: 'Unauthorized: valid project apikey header required.', requestId }, 401);
  }

  const admin = getAdminClient();
  if (!admin) {
    console.error(JSON.stringify({ tag: 'career-guard-verify', requestId, stage: 'config_error', status: 503 }));
    return jsonResponse({ error: 'Server database configuration unavailable.', requestId }, 503);
  }

  const forwardedFor = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'anonymous';
  if (!(await checkPersistentRateLimit(admin, forwardedFor))) {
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
  const jobTitleInput = typeof payload.jobTitle === 'string' ? payload.jobTitle.trim().slice(0, 200) : '';
  const opportunityType =
    typeof payload.opportunityType === 'string' && payload.opportunityType.trim()
      ? payload.opportunityType.trim().slice(0, 100)
      : 'Unspecified Opportunity';
  const source = typeof payload.source === 'string' ? payload.source.trim().slice(0, 100) : '';

  const urlCheck = validateExternalUrl(submittedUrl);
  if (!urlCheck.valid || !urlCheck.parsed) {
    return jsonResponse({ error: urlCheck.reason || 'Submitted URL is invalid or blocked.' }, 400);
  }

  const canonicalSubmittedUrl = normalizeCanonicalUrl(urlCheck.parsed);
  const submittedRegDomain = getRegistrableDomain(urlCheck.parsed.hostname);
  const sanitizedAnswers =
    typeof payload.sanitizedAnswers === 'object' && payload.sanitizedAnswers !== null
      ? (payload.sanitizedAnswers as Record<string, unknown>)
      : {};

  const requestHash = await sha256Hex(
    JSON.stringify({
      canonicalSubmittedUrl,
      officialUrl: officialUrl.toLowerCase(),
      companyName: companyName.toLowerCase(),
      jobTitleInput: jobTitleInput.toLowerCase(),
      opportunityType,
      sanitizedAnswers,
    })
  );

  // Server-side 30s request deduplication to avoid repeated upstream hits on burst retries
  const dedupSince = new Date(Date.now() - 30_000).toISOString();
  const { data: recentDup } = await admin
    .from('career_guard_assessments')
    .select('id, created_at, normalized_domain, risk_level, assessment_status')
    .eq('request_hash', requestHash)
    .neq('assessment_status', 'pending')
    .gte('created_at', dedupSince)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (recentDup?.id) {
    const { data: recentScan } = await admin
      .from('career_guard_scan_results')
      .select('*')
      .eq('assessment_id', recentDup.id)
      .order('scanned_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (recentScan) {
      const domCheck = (recentScan.domain_check || {}) as Record<string, unknown>;
      const redirCheck = (recentScan.redirect_check || {}) as Record<string, unknown>;
      const evSummary = (recentScan.evidence_summary || {}) as Record<string, unknown>;
      const scanStatus = (recentScan.scan_status || 'completed') as 'completed' | 'failed' | 'inconclusive';
      const verdict = (recentDup.risk_level || 'NEEDS CAUTION') as EvidenceVerdict;
      const riskLabel: RiskLevelLabel =
        verdict === 'LEGITIMATE OPPORTUNITY' || verdict === 'LIKELY LEGITIMATE'
          ? 'Low'
          : verdict === 'HIGH RISK'
          ? 'High'
          : verdict === 'UNABLE TO VERIFY'
          ? 'Inconclusive'
          : 'Medium';

      console.info(
        JSON.stringify({
          tag: 'career-guard-verify',
          requestId,
          stage: 'deduplicated_hit',
          submittedDomain: submittedRegDomain,
          classification: verdict,
          scanStatus,
          durationMs: Date.now() - startedAt,
        })
      );

      return jsonResponse({
        assessmentId: recentDup.id,
        accessToken: null,
        scanId: recentScan.id,
        deduplicated: true,
        assessmentStatus: recentDup.assessment_status,
        scanStatus,
        serverClassification: verdict,
        serverRiskLevel: riskLabel,
        cachedDomainHit: true,
        createdAt: recentDup.created_at,
        scannedAt: recentScan.scanned_at,
        serverVerified: true,
        submittedUrl: canonicalSubmittedUrl,
        normalizedHostname: urlCheck.parsed.hostname.toLowerCase(),
        finalUrl: (redirCheck.finalUrl as string) || canonicalSubmittedUrl,
        finalHostname: (redirCheck.finalHostname as string) || urlCheck.parsed.hostname.toLowerCase(),
        registrableDomain: recentDup.normalized_domain || submittedRegDomain,
        httpsAvailable: Boolean(redirCheck.httpsAvailable),
        dnsResult: domCheck.dns,
        redirectResult: redirCheck,
        companyVerification: recentScan.company_verification,
        jobPostingInspection: recentScan.job_posting_inspection,
        applicationDestination: recentScan.application_destination,
        reputationResult: recentScan.reputation_check,
        directoryMatch: recentScan.official_domain_match,
        evidenceReasons: Array.isArray(evSummary.reasons) ? evSummary.reasons : [],
        evidenceSources: Array.isArray(recentScan.evidence_sources) ? recentScan.evidence_sources : [],
        diagnostics: { requestId, durationMs: Date.now() - startedAt, deduplicated: true },
      });
    }
  }

  const accessToken = generateCapabilityToken();
  const accessTokenHash = await sha256Hex(accessToken);

  // Step 1: Create initial pending assessment + scan rows
  const { data: insertedAssessment, error: insertAssessmentErr } = await admin
    .from('career_guard_assessments')
    .insert({
      access_token_hash: accessTokenHash,
      request_hash: requestHash,
      opportunity_type: opportunityType,
      company_name: companyName || null,
      job_title: jobTitleInput || null,
      source: source || null,
      questionnaire_answers: sanitizedAnswers,
      submitted_url: canonicalSubmittedUrl,
      normalized_domain: submittedRegDomain,
      risk_level: 'UNABLE TO VERIFY',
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
    .insert({ assessment_id: assessmentId, scan_status: 'pending' })
    .select('id')
    .single();
  const scanId = insertedScan?.id as string | undefined;

  const { data: cachedDomain } = await admin
    .from('career_guard_domain_cache')
    .select('*')
    .eq('registrable_domain', submittedRegDomain)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();

  // Step 2: Run independent checks concurrently (URL/Redirects/HTML/DNS + Directory + Free Threat Feeds)
  const [inspectSettled, repSettled, companiesSettled] = await Promise.allSettled([
    inspectUrlWithRedirects(urlCheck.parsed.toString()),
    checkFreeThreatIntelligence(admin, [canonicalSubmittedUrl], [urlCheck.parsed.hostname.toLowerCase(), submittedRegDomain]),
    admin.from('companies').select('id, name, careers_url, last_verified_at').limit(1000),
  ]);

  const redirectResult =
    inspectSettled.status === 'fulfilled'
      ? inspectSettled.value
      : {
          status: 'unavailable' as CheckStatus,
          httpsAvailable: urlCheck.parsed.protocol === 'https:',
          tlsValid: undefined,
          finalUrl: urlCheck.parsed.toString(),
          finalHostname: urlCheck.parsed.hostname.toLowerCase(),
          httpStatus: undefined,
          wafProtected: false,
          redirectChain: [] as Array<{ url: string; status: number }>,
          shortenerDetected: false,
          thirdPartyFormDetected: false,
          chatRedirectDetected: false,
          pageSignals: null,
          dnsSummary: null,
          note: 'URL inspection timed out or failed unexpectedly.',
        };

  let reputationResult =
    repSettled.status === 'fulfilled'
      ? repSettled.value
      : {
          status: 'unavailable' as const,
          provider: 'unavailable',
          threats: [] as string[],
          note: 'Threat intelligence service was unavailable.',
          sources: [] as EvidenceSourceItem[],
        };

  const finalParsed = (() => {
    try {
      return new URL(redirectResult.finalUrl);
    } catch {
      return urlCheck.parsed!;
    }
  })();

  const finalHost = (redirectResult.finalHostname || finalParsed.hostname).toLowerCase();
  const finalRegDomain = getRegistrableDomain(finalHost);

  // If URL redirected across domains, also check the final destination against free feeds
  if (finalRegDomain !== submittedRegDomain && reputationResult.status !== 'failed') {
    const destRep = await checkFreeThreatIntelligence(
      admin,
      [normalizeCanonicalUrl(finalParsed)],
      [finalHost, finalRegDomain]
    );
    if (destRep.status === 'failed') {
      reputationResult = destRep;
    }
  }

  const atsInfo = !redirectResult.shortenerDetected && !redirectResult.thirdPartyFormDetected ? detectAtsFromUrl(finalParsed) : null;
  const pathShape = analyzePathRoleShape(finalParsed);

  // Step 3: Native DNS (A/AAAA/MX/SPF/DMARC) Verification Result
  const dnsCheck = redirectResult.dnsSummary ?? (await resolveDnsProfile(finalHost));
  const dnsResult = {
    status: (dnsCheck.safe && dnsCheck.resolved
      ? 'passed'
      : !dnsCheck.resolved && !isBlockedHostname(finalHost)
      ? 'unavailable'
      : 'failed') as CheckStatus,
    resolved: dnsCheck.resolved,
    hasA: dnsCheck.hasA,
    hasAAAA: dnsCheck.hasAAAA,
    hasMX: dnsCheck.hasMX,
    hasSPF: dnsCheck.hasSPF,
    hasDMARC: dnsCheck.hasDMARC,
    ipsCount: dnsCheck.ips.length,
    note: dnsCheck.resolved
      ? `DNS resolved cleanly to ${dnsCheck.ips.length} public IP record(s)${dnsCheck.hasMX ? ' with corporate MX mail routing' : ''}${dnsCheck.hasSPF ? ', SPF' : ''}${dnsCheck.hasDMARC ? ', and DMARC policy' : ''}.`
      : dnsCheck.reason || 'DNS lookup did not resolve any public records.',
  };

  // Step 4: Company & Official Portal Verification
  const dirCompanies = companiesSettled.status === 'fulfilled' && Array.isArray(companiesSettled.value.data)
    ? companiesSettled.value.data
    : [];

  let directoryMatch: {
    matched: boolean;
    status: CheckStatus;
    companyId?: string;
    companyName?: string;
    careersUrl?: string;
    lastVerified?: string;
    matchBasis?: string;
    atsProvider?: string;
    note: string;
  } = {
    matched: false,
    status: dirCompanies.length > 0 ? 'warning' : 'unavailable',
    atsProvider: atsInfo?.name,
    note: dirCompanies.length > 0
      ? `Domain (${finalRegDomain}) did not match a verified record in Opportunity Finder's directory.`
      : 'Directory lookup returned no records.',
  };

  if (!redirectResult.shortenerDetected && !redirectResult.thirdPartyFormDetected && dirCompanies.length > 0) {
    const exactMatch = dirCompanies.find((row) => {
      try {
        const dParsed = new URL(row.careers_url);
        const dHost = dParsed.hostname.toLowerCase();
        const dReg = getRegistrableDomain(dHost);
        const dAts = detectAtsFromUrl(dParsed);
        if (dAts || atsInfo) {
          return dHost === finalHost && Boolean(dAts?.tenantSlug) && dAts?.tenantSlug === atsInfo?.tenantSlug;
        }
        return dReg === finalRegDomain;
      } catch {
        return false;
      }
    });

    const tenantMatch = !exactMatch && atsInfo?.tenantSlug
      ? dirCompanies.find((row) => {
          const normTenant = normalizeCompanyToken(atsInfo.tenantSlug!);
          if (normTenant.length < 3) return false;
          const compNorm = normalizeCompanyToken(row.name);
          const firstWord = normalizeCompanyToken(row.name.split(/[\s(]+/)[0] || '');
          try {
            const dirStem = normalizeCompanyToken(getRegistrableDomain(new URL(row.careers_url).hostname).split('.')[0] || '');
            if (dirStem.length >= 3 && (normTenant === dirStem || normTenant.startsWith(dirStem))) return true;
          } catch { /* ignore */ }
          return firstWord.length >= 3 && (normTenant === firstWord || compNorm === normTenant);
        })
      : undefined;

    const matchedRow = exactMatch || tenantMatch;
    if (matchedRow) {
      directoryMatch = {
        matched: true,
        status: 'passed',
        companyId: matchedRow.id,
        companyName: matchedRow.name,
        careersUrl: matchedRow.careers_url,
        lastVerified: matchedRow.last_verified_at,
        matchBasis: tenantMatch ? 'recognized_ats_tenant' : 'official_domain',
        atsProvider: atsInfo?.name,
        note: tenantMatch
          ? `Hosted on ${atsInfo?.name} with verified employer tenant matching ${matchedRow.name} (${finalRegDomain}).`
          : `Final domain (${finalRegDomain}) matches ${matchedRow.name} in Opportunity Finder's verified directory.`,
      };
    }
  }

  let officialUrlMatchesFinal: boolean | undefined;
  if (officialUrl) {
    const offCheck = validateExternalUrl(officialUrl);
    if (offCheck.valid && offCheck.parsed) {
      officialUrlMatchesFinal = getRegistrableDomain(offCheck.parsed.hostname) === finalRegDomain;
    }
  }

  const pageSignals = redirectResult.pageSignals;
  const pageOrgName = pageSignals?.hiringOrganizationName || pageSignals?.ogSiteName;
  const pageOrgSameAsDomain = (() => {
    if (!pageSignals?.hiringOrganizationUrl) return undefined;
    try { return getRegistrableDomain(new URL(pageSignals.hiringOrganizationUrl).hostname); } catch { return undefined; }
  })();
  const userCompanyMatchedPage = companyName && (pageOrgName || directoryMatch.companyName)
    ? stringsMatchLoosely(companyName, directoryMatch.companyName || pageOrgName)
    : undefined;

  const companyVerified = Boolean(
    directoryMatch.matched ||
    (officialUrlMatchesFinal === true && dnsResult.status === 'passed') ||
    (atsInfo && pageOrgName && companyName && stringsMatchLoosely(companyName, pageOrgName) && pageOrgSameAsDomain &&
      dirCompanies.some((r) => {
        try { return getRegistrableDomain(new URL(r.careers_url).hostname) === pageOrgSameAsDomain; } catch { return false; }
      }))
  );

  const companyVerification = {
    status: (directoryMatch.matched || officialUrlMatchesFinal === true
      ? userCompanyMatchedPage === false ? 'failed' : 'passed'
      : 'warning') as CheckStatus,
    identifiedCompanyName: directoryMatch.companyName || pageOrgName || atsInfo?.tenantSlug,
    matchedDirectoryCompanyId: directoryMatch.companyId,
    matchedDirectoryCompanyName: directoryMatch.companyName,
    matchedCareersUrl: directoryMatch.careersUrl,
    authorizedPlatform: Boolean(atsInfo),
    platformName: atsInfo?.name,
    pageOrganizationName: pageOrgName,
    matchesUserCompany: userCompanyMatchedPage,
    note: directoryMatch.matched
      ? userCompanyMatchedPage === false
        ? `Page domain belongs to ${directoryMatch.companyName}, which differs from the company name "${companyName}" entered.`
        : directoryMatch.note
      : pageOrgName
      ? `Page identifies "${pageOrgName}", but domain (${finalRegDomain}) is not linked to a verified company record in our directory.`
      : `Could not independently confirm employer ownership for domain (${finalRegDomain}).`,
  };

  // Step 5: Lookalike & Job Posting Inspection
  const knownDirDomains = dirCompanies
    .map((r) => { try { return getRegistrableDomain(new URL(r.careers_url).hostname); } catch { return ''; } })
    .filter(Boolean);
  const lookalikeReason = !atsInfo ? detectServerLookalikeOrSpoof(finalHost, finalRegDomain, companyName, knownDirDomains) : null;

  let postingLifecycle: 'active' | 'expired' | 'removed' | 'restricted_by_waf' | 'unconfirmed' = 'unconfirmed';
  if (redirectResult.httpStatus === 404 || redirectResult.httpStatus === 410 || pageSignals?.isExpiredByContent) {
    postingLifecycle = redirectResult.httpStatus === 410 ? 'removed' : 'expired';
  } else if (pageSignals?.isExpiredBySchema) {
    postingLifecycle = 'expired';
  } else if (redirectResult.wafProtected && !pageSignals?.jobTitle) {
    postingLifecycle = 'restricted_by_waf';
  } else if (
    pageSignals && !pathShape.looksLikeGenericHomepage &&
    (pageSignals.structuredDataFound || (Boolean(pageSignals.jobTitle) && (pageSignals.hasPostingKeywords || pathShape.looksLikeJobPath) && pageSignals.descriptionPresent))
  ) {
    postingLifecycle = 'active';
  }

  const isHomepageOrGenericPortal = Boolean(pathShape.looksLikeGenericHomepage && !pageSignals?.structuredDataFound && !pathShape.looksLikeJobPath);
  const isActualJobPosting = postingLifecycle === 'active' && !isHomepageOrGenericPortal;
  const matchesUserJobTitle = jobTitleInput && pageSignals?.jobTitle ? stringsMatchLoosely(jobTitleInput, pageSignals.jobTitle) : undefined;

  const jobStatus: CheckStatus =
    postingLifecycle === 'active'
      ? matchesUserJobTitle === false ? 'warning' : 'passed'
      : postingLifecycle === 'expired' || postingLifecycle === 'removed' || isHomepageOrGenericPortal
      ? 'warning'
      : postingLifecycle === 'restricted_by_waf' || redirectResult.status === 'unavailable'
      ? 'unavailable'
      : 'warning';

  const jobPostingInspection = {
    status: jobStatus,
    isActualJobPosting,
    isHomepageOrGenericPortal,
    postingLifecycle,
    jobTitle: pageSignals?.jobTitle,
    companyName: directoryMatch.companyName || pageSignals?.hiringOrganizationName,
    location: pageSignals?.location,
    employmentType: pageSignals?.employmentType,
    descriptionPresent: Boolean(pageSignals?.descriptionPresent),
    structuredDataFound: Boolean(pageSignals?.structuredDataFound),
    matchesUserJobTitle,
    suspiciousContentSignals: pageSignals?.suspiciousContentSignals ?? [],
    note:
      postingLifecycle === 'active'
        ? matchesUserJobTitle === false
          ? `Found active job posting "${pageSignals?.jobTitle}", which differs from entered role "${jobTitleInput}".`
          : `Verified active job posting${pageSignals?.jobTitle ? `: "${pageSignals.jobTitle}"` : ''} with role details.`
        : postingLifecycle === 'expired' || postingLifecycle === 'removed'
        ? 'The submitted job posting appears closed, expired, or removed (HTTP 404/410 or expired notice).'
        : isHomepageOrGenericPortal
        ? 'URL points to a company or careers homepage rather than an individual job posting.'
        : redirectResult.wafProtected
        ? 'Employer firewall restricted automated HTML inspection of individual job details.'
        : 'Individual job title and full description could not be confirmed automatically (may be JavaScript-rendered).',
  };

  // Step 6: Application Destination Inspection
  const applyTargetUrl = pageSignals?.applyButtonUrl || redirectResult.finalUrl;
  let applyHost = finalHost;
  let applyRegDomain = finalRegDomain;
  let applyAts = atsInfo;
  try {
    const parsedApply = new URL(applyTargetUrl);
    applyHost = parsedApply.hostname.toLowerCase();
    applyRegDomain = getRegistrableDomain(applyHost);
    applyAts = detectAtsFromUrl(parsedApply);
  } catch { /* keep finalHost */ }

  let dirOfficialReg = '';
  if (directoryMatch.careersUrl) {
    try { dirOfficialReg = getRegistrableDomain(new URL(directoryMatch.careersUrl).hostname); } catch { dirOfficialReg = ''; }
  }
  const isApplySameOrOfficial = applyRegDomain === finalRegDomain || (Boolean(dirOfficialReg) && dirOfficialReg === applyRegDomain);
  const isApplyRecognizedAts = Boolean(applyAts);
  const unexpectedExternalRedirect = Boolean(
    redirectResult.chatRedirectDetected || CHAT_REDIRECT_HOSTS.has(applyHost) ||
    SHORTENER_HOSTS.has(applyHost) || THIRD_PARTY_FORM_HOSTS.has(applyHost) ||
    (!isApplySameOrOfficial && !isApplyRecognizedAts)
  );

  const applicationDestination = {
    status: (redirectResult.status === 'failed'
      ? 'failed'
      : unexpectedExternalRedirect
      ? (redirectResult.chatRedirectDetected || CHAT_REDIRECT_HOSTS.has(applyHost) ? 'failed' : 'warning')
      : dnsResult.status === 'passed' && redirectResult.httpsAvailable && (isApplySameOrOfficial || isApplyRecognizedAts)
      ? 'passed'
      : redirectResult.status === 'unavailable' ? 'unavailable' : 'warning') as CheckStatus,
    finalUrl: redirectResult.finalUrl,
    finalHostname: finalHost,
    registrableDomain: finalRegDomain,
    applyButtonUrl: pageSignals?.applyButtonUrl,
    applyDestinationHost: applyHost,
    isOfficialDomain: isApplySameOrOfficial,
    isRecognizedAts: isApplyRecognizedAts,
    atsName: applyAts?.name || atsInfo?.name,
    unexpectedExternalRedirect,
    wafProtected: redirectResult.wafProtected,
    note: unexpectedExternalRedirect
      ? `Destination or apply link routes externally to ${applyHost}, which could not be confirmed as an authorized employer portal.`
      : isApplyRecognizedAts
      ? `Application destination uses recognized ATS infrastructure (${applyAts?.name || atsInfo?.name}) on ${applyHost}.`
      : isApplySameOrOfficial && redirectResult.httpsAvailable
      ? `Application destination remains securely on ${finalHost} (${finalRegDomain}).`
      : 'Application destination could not be fully verified.',
  };

  if (dnsCheck.resolved && !redirectResult.shortenerDetected && !redirectResult.thirdPartyFormDetected) {
    await admin.from('career_guard_domain_cache').upsert({
      registrable_domain: finalRegDomain,
      dns_verified: dnsCheck.safe && dnsCheck.resolved,
      dns_records: { hasA: dnsCheck.hasA, hasAAAA: dnsCheck.hasAAAA, hasMX: dnsCheck.hasMX, hasSPF: dnsCheck.hasSPF, hasDMARC: dnsCheck.hasDMARC },
      https_reachable: redirectResult.httpsAvailable,
      waf_protected: redirectResult.wafProtected,
      matched_company_id: atsInfo ? null : (directoryMatch.companyId ?? null),
      matched_company_name: atsInfo ? null : (directoryMatch.companyName ?? null),
      matched_careers_url: atsInfo ? null : (directoryMatch.careersUrl ?? null),
      reputation_status: reputationResult.status,
      reputation_threats: reputationResult.threats,
      cached_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString(),
    });
  }

  // Step 7: Build Evidence Sources list (100% transparent zero-budget attribution)
  const evidenceSources: EvidenceSourceItem[] = [
    {
      id: 'native_dns_tls',
      name: 'Native DNS (A/AAAA/MX/SPF/DMARC) & TLS Validator',
      category: 'native',
      status: dnsResult.status === 'passed' && redirectResult.httpsAvailable && redirectResult.tlsValid !== false ? 'passed' : dnsResult.status,
      costTier: 'zero_cost',
      detail: dnsResult.note,
    },
    {
      id: 'html_job_inspector',
      name: 'Server Redirect, HTML & Schema.org JobPosting Inspector',
      category: 'native',
      status: jobPostingInspection.status,
      costTier: 'zero_cost',
      detail: jobPostingInspection.note,
    },
    {
      id: 'curated_directory',
      name: `Opportunity Finder Directory (${dirCompanies.length} Verified Companies)`,
      category: 'directory',
      status: directoryMatch.status,
      costTier: 'zero_cost',
      detail: directoryMatch.note,
    },
    ...reputationResult.sources,
  ];

  // Step 8: 5-Tier Evidence Classification
  const paymentRequested = typeof sanitizedAnswers.paymentRequested === 'string' ? sanitizedAnswers.paymentRequested : '';
  const hasFeeDemand = Boolean(paymentRequested && paymentRequested !== 'No payment requested');
  const requestedDocs = Array.isArray(sanitizedAnswers.requestedDocuments) ? (sanitizedAnswers.requestedDocuments as string[]) : [];
  const hasCriticalCredentials = requestedDocs.some((d) => ['OTP or UPI PIN', 'Password', 'Credit or debit card information'].includes(d));
  const hasEmailMismatch = sanitizedAnswers.emailDomainMatchesOfficial === 'No';

  let serverClassification: EvidenceVerdict = 'NEEDS CAUTION';
  let serverRiskLevel: RiskLevelLabel = 'Medium';
  let scanStatus: 'completed' | 'failed' | 'inconclusive' = 'completed';
  let errorMessage: string | null = null;

  if (
    reputationResult.status === 'failed' || redirectResult.status === 'failed' || dnsResult.status === 'failed' ||
    Boolean(lookalikeReason) || hasCriticalCredentials ||
    (hasFeeDemand && (sanitizedAnswers.paymentViaPersonalAccount === 'Yes' || !companyVerified)) ||
    Boolean(pageSignals?.suspiciousContentSignals.length) ||
    (userCompanyMatchedPage === false && Boolean(directoryMatch.companyId)) ||
    (hasEmailMismatch && !companyVerified)
  ) {
    serverClassification = 'HIGH RISK';
    serverRiskLevel = 'High';
    if (reputationResult.status === 'failed' || redirectResult.status === 'failed' || dnsResult.status === 'failed' || Boolean(lookalikeReason)) {
      scanStatus = 'failed';
      errorMessage = lookalikeReason || (reputationResult.status === 'failed' ? reputationResult.note : redirectResult.note);
    }
  } else if (!dnsCheck.resolved && redirectResult.status === 'unavailable' && !directoryMatch.matched) {
    serverClassification = 'UNABLE TO VERIFY';
    serverRiskLevel = 'Inconclusive';
    scanStatus = 'inconclusive';
    errorMessage = redirectResult.note;
  } else if (
    companyVerified && dnsResult.status === 'passed' && redirectResult.httpsAvailable &&
    isActualJobPosting && !unexpectedExternalRedirect && !hasFeeDemand && !hasCriticalCredentials &&
    !hasEmailMismatch && sanitizedAnswers.listedOnOfficialSite !== 'No' && matchesUserJobTitle !== false
  ) {
    serverClassification = 'LEGITIMATE OPPORTUNITY';
    serverRiskLevel = 'Low';
    scanStatus = 'completed';
  } else if (
    companyVerified && dnsResult.status === 'passed' && redirectResult.httpsAvailable &&
    !isHomepageOrGenericPortal && postingLifecycle !== 'expired' && postingLifecycle !== 'removed' &&
    !unexpectedExternalRedirect && !hasFeeDemand && !hasCriticalCredentials && !hasEmailMismatch &&
    sanitizedAnswers.listedOnOfficialSite !== 'No' &&
    (redirectResult.wafProtected || postingLifecycle === 'unconfirmed') && pathShape.looksLikeJobPath
  ) {
    serverClassification = 'LIKELY LEGITIMATE';
    serverRiskLevel = 'Low';
    scanStatus = 'completed';
  } else {
    serverClassification = 'NEEDS CAUTION';
    serverRiskLevel = 'Medium';
    scanStatus = redirectResult.status === 'unavailable' ? 'inconclusive' : 'completed';
  }

  const evidenceReasons: string[] = [];
  if (lookalikeReason) evidenceReasons.push(lookalikeReason);
  if (companyVerified) evidenceReasons.push(companyVerification.note);
  evidenceReasons.push(dnsResult.note, jobPostingInspection.note, applicationDestination.note);
  if (reputationResult.status !== 'unavailable') evidenceReasons.push(reputationResult.note);

  const scannedAt = new Date().toISOString();
  await admin.from('career_guard_assessments').update({
    normalized_domain: finalRegDomain,
    risk_level: serverClassification,
    assessment_status: scanStatus,
  }).eq('id', assessmentId);

  if (scanId && !insertScanErr) {
    await admin.from('career_guard_scan_results').update({
      scan_status: scanStatus,
      domain_check: {
        submittedHostname: urlCheck.parsed.hostname.toLowerCase(),
        finalHostname: finalHost,
        registrableDomain: finalRegDomain,
        httpsAvailable: redirectResult.httpsAvailable,
        tlsValid: redirectResult.tlsValid,
        officialUrlProvided: Boolean(officialUrl),
        dns: dnsResult,
      },
      reputation_check: {
        status: reputationResult.status,
        provider: reputationResult.provider,
        threats: reputationResult.threats,
        note: reputationResult.note,
      },
      redirect_check: {
        status: redirectResult.status,
        httpsAvailable: redirectResult.httpsAvailable,
        tlsValid: redirectResult.tlsValid,
        finalUrl: redirectResult.finalUrl,
        finalHostname: finalHost,
        httpStatus: redirectResult.httpStatus,
        wafProtected: redirectResult.wafProtected,
        redirectChain: redirectResult.redirectChain,
        shortenerDetected: redirectResult.shortenerDetected,
        thirdPartyFormDetected: redirectResult.thirdPartyFormDetected,
        pageTitle: pageSignals?.pageTitle,
        note: redirectResult.note,
      },
      official_domain_match: directoryMatch,
      company_verification: companyVerification,
      job_posting_inspection: jobPostingInspection,
      application_destination: applicationDestination,
      evidence_summary: { classification: serverClassification, riskLevel: serverRiskLevel, reasons: evidenceReasons },
      evidence_sources: evidenceSources,
      error_message: errorMessage,
      scanned_at: scannedAt,
    }).eq('id', scanId);
  }

  const durationMs = Date.now() - startedAt;
  console.info(
    JSON.stringify({
      tag: 'career-guard-verify',
      requestId,
      stage: 'completed',
      submittedDomain: submittedRegDomain,
      finalDomain: finalRegDomain,
      httpStatus: redirectResult.httpStatus ?? null,
      dnsResolved: dnsCheck.resolved,
      httpsAvailable: redirectResult.httpsAvailable,
      wafProtected: redirectResult.wafProtected,
      isActualJobPosting,
      classification: serverClassification,
      scanStatus,
      durationMs,
    })
  );

  return jsonResponse({
    assessmentId, accessToken, scanId: scanId ?? null,
    deduplicated: false,
    assessmentStatus: scanStatus, scanStatus,
    serverClassification, serverRiskLevel,
    cachedDomainHit: Boolean(cachedDomain),
    createdAt: insertedAssessment.created_at, scannedAt, serverVerified: true,
    submittedUrl: canonicalSubmittedUrl,
    normalizedHostname: urlCheck.parsed.hostname.toLowerCase(),
    finalUrl: redirectResult.finalUrl, finalHostname: finalHost,
    registrableDomain: finalRegDomain, httpsAvailable: redirectResult.httpsAvailable,
    dnsResult,
    redirectResult: {
      status: redirectResult.status,
      httpsAvailable: redirectResult.httpsAvailable,
      tlsValid: redirectResult.tlsValid,
      finalUrl: redirectResult.finalUrl,
      finalHostname: finalHost,
      httpStatus: redirectResult.httpStatus,
      wafProtected: redirectResult.wafProtected,
      redirectChain: redirectResult.redirectChain,
      shortenerDetected: redirectResult.shortenerDetected,
      thirdPartyFormDetected: redirectResult.thirdPartyFormDetected,
      pageTitle: pageSignals?.pageTitle,
      note: redirectResult.note,
    },
    companyVerification, jobPostingInspection, applicationDestination,
    reputationResult: {
      status: reputationResult.status,
      provider: reputationResult.provider,
      threats: reputationResult.threats,
      note: reputationResult.note,
    },
    directoryMatch, evidenceReasons, evidenceSources,
    diagnostics: { requestId, durationMs, deduplicated: false },
  });
});
