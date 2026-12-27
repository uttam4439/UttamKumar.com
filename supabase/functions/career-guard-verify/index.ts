/**
 * Supabase Edge Function: career-guard-verify
 *
 * Evidence-Based 6-Layer Job URL Verification Pipeline:
 * - Layer A: URL validation, canonical normalization, PSL-aware domain parsing, & SSRF IP blocking
 * - Layer B: Company identity & recognized ATS verification (+ reverse corporate website backlink check)
 * - Layer C: SSRF-rechecked multi-hop redirect chain & destination inspection
 * - Layer D: Granular accessibility classification (200, redirect, 403, CAPTCHA, 429, 503, timeout, 404, network_error)
 * - Layer E: Free reputation & infrastructure APIs (URLhaus, Google Web Risk, urlscan.io search, Google DoH DNS, RDAP)
 * - Layer F: Job-page metadata extraction (Job Title, Job ID, Hiring Organization, Apply CTA)
 * - Separated transparent positive/negative/missing evidence scoring & 4-verdict decision engine
 */
import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import {
  analyzePathRoleShape,
  CHAT_REDIRECT_HOSTS,
  checkFreeThreatIntelligence,
  checkPersistentRateLimit,
  detectAtsFromUrl,
  detectServerLookalikeOrSpoof,
  extractJobIdFromUrl,
  generateCapabilityToken,
  getAdminClient,
  getAllowedPublicKeys,
  inspectUrlWithRedirects,
  isAccessRestrictedStatus,
  isBlockedHostname,
  isSharedAtsHost,
  lookupRdapInfo,
  normalizeCanonicalUrl,
  normalizeCompanyToken,
  parseDomainWithPsl,
  resolveDnsProfile,
  RESTRICTED_ACCESS_MESSAGE,
  sha256Hex,
  SHORTENER_HOSTS,
  stringsMatchLoosely,
  THIRD_PARTY_FORM_HOSTS,
  validateExternalUrl,
  verifyCompanyWebsiteToAtsLink,
  type AccessibilityStatus,
  type CheckStatus,
  type EvidenceBreakdown,
  type EvidenceItem,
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

function normalizeStoredVerdict(raw?: string | null): EvidenceVerdict {
  switch (raw) {
    case 'VERIFIED LEGITIMATE':
    case 'LEGITIMATE OPPORTUNITY':
    case 'Lower Risk – Verified Source':
      return 'VERIFIED LEGITIMATE';
    case 'LIKELY LEGITIMATE':
      return 'LIKELY LEGITIMATE';
    case 'SUSPICIOUS / POTENTIALLY UNSAFE':
    case 'HIGH RISK':
    case 'High Risk – Suspicious Activity':
      return 'SUSPICIOUS / POTENTIALLY UNSAFE';
    default:
      return 'NEEDS MANUAL VERIFICATION';
  }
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

  // Layer A: Strict URL validation & PSL domain parsing
  const urlCheck = validateExternalUrl(submittedUrl);
  if (!urlCheck.valid || !urlCheck.parsed) {
    return jsonResponse({ error: urlCheck.reason || 'Submitted URL is invalid or blocked.' }, 400);
  }

  const canonicalSubmittedUrl = normalizeCanonicalUrl(urlCheck.parsed);
  const submittedPsl = parseDomainWithPsl(urlCheck.parsed.hostname);
  const submittedRegDomain = submittedPsl.registrableDomain;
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

  // Server-side 30s request deduplication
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
      const verdict = normalizeStoredVerdict(recentDup.risk_level);
      const accessibilityStatus = (recentScan.accessibility_status || redirCheck.accessibilityStatus || 'accessible') as AccessibilityStatus;
      const riskLabel: RiskLevelLabel =
        verdict === 'VERIFIED LEGITIMATE' || verdict === 'LIKELY LEGITIMATE'
          ? 'Low'
          : verdict === 'SUSPICIOUS / POTENTIALLY UNSAFE'
          ? 'High'
          : accessibilityStatus === 'timeout' || accessibilityStatus === 'network_error'
          ? 'Inconclusive'
          : 'Medium';

      return jsonResponse({
        assessmentId: recentDup.id,
        accessToken: null,
        scanId: recentScan.id,
        deduplicated: true,
        assessmentStatus: recentDup.assessment_status,
        scanStatus,
        serverClassification: verdict,
        serverRiskLevel: riskLabel,
        verificationConfidence: recentScan.verification_confidence || 'Moderate',
        accessibilityStatus,
        accessibilityRestricted: isAccessRestrictedStatus(accessibilityStatus),
        accessibilityNote: isAccessRestrictedStatus(accessibilityStatus) ? RESTRICTED_ACCESS_MESSAGE : undefined,
        cachedDomainHit: true,
        createdAt: recentDup.created_at,
        scannedAt: recentScan.scanned_at,
        serverVerified: true,
        submittedUrl: canonicalSubmittedUrl,
        normalizedHostname: urlCheck.parsed.hostname.toLowerCase(),
        publicSuffix: submittedPsl.publicSuffix,
        finalUrl: (redirCheck.finalUrl as string) || canonicalSubmittedUrl,
        finalHostname: (redirCheck.finalHostname as string) || urlCheck.parsed.hostname.toLowerCase(),
        registrableDomain: recentDup.normalized_domain || submittedRegDomain,
        httpsAvailable: Boolean(redirCheck.httpsAvailable),
        dnsResult: domCheck.dns,
        rdapInfo: recentScan.rdap_info,
        redirectResult: redirCheck,
        companyVerification: recentScan.company_verification,
        jobPostingInspection: recentScan.job_posting_inspection,
        applicationDestination: recentScan.application_destination,
        reputationResult: recentScan.reputation_check,
        directoryMatch: recentScan.official_domain_match,
        evidenceBreakdown: recentScan.evidence_breakdown,
        evidenceReasons: Array.isArray(evSummary.reasons) ? evSummary.reasons : [],
        evidenceSources: Array.isArray(recentScan.evidence_sources) ? recentScan.evidence_sources : [],
        diagnostics: { requestId, durationMs: Date.now() - startedAt, deduplicated: true },
      });
    }
  }

  const accessToken = generateCapabilityToken();
  const accessTokenHash = await sha256Hex(accessToken);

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
      risk_level: 'NEEDS MANUAL VERIFICATION',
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

  // Execute Layer C/D (Redirects+HTML+DNS), Layer E (Reputation & RDAP), and Layer B (Directory) concurrently
  const [inspectSettled, repSettled, rdapSettled, companiesSettled] = await Promise.allSettled([
    inspectUrlWithRedirects(urlCheck.parsed.toString()),
    checkFreeThreatIntelligence(admin, [canonicalSubmittedUrl], [urlCheck.parsed.hostname.toLowerCase(), submittedRegDomain]),
    lookupRdapInfo(submittedRegDomain, submittedPsl.isIpLiteral),
    admin.from('companies').select('id, name, careers_url, last_verified_at').limit(1000),
  ]);

  const redirectResult =
    inspectSettled.status === 'fulfilled'
      ? inspectSettled.value
      : {
          status: 'unavailable' as CheckStatus,
          accessibilityStatus: 'timeout' as AccessibilityStatus,
          httpsAvailable: urlCheck.parsed.protocol === 'https:',
          tlsValid: undefined,
          finalUrl: urlCheck.parsed.toString(),
          finalHostname: urlCheck.parsed.hostname.toLowerCase(),
          httpStatus: undefined,
          wafProtected: true,
          captchaDetected: false,
          redirectChain: [] as Array<{ url: string; hostname: string; registrableDomain: string; status: number }>,
          shortenerDetected: false,
          thirdPartyFormDetected: false,
          chatRedirectDetected: false,
          pageSignals: null,
          dnsSummary: null,
          note: `URL inspection timed out. ${RESTRICTED_ACCESS_MESSAGE}`,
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
    try { return new URL(redirectResult.finalUrl); }
    catch { return urlCheck.parsed!; }
  })();
  const finalPsl = parseDomainWithPsl(redirectResult.finalHostname || finalParsed.hostname);
  const finalHost = finalPsl.hostname;
  const finalRegDomain = finalPsl.registrableDomain;
  const accessibilityStatus = redirectResult.accessibilityStatus;
  const accessibilityRestricted = isAccessRestrictedStatus(accessibilityStatus);

  // If URL redirected across domains, run RDAP & Reputation on destination domain too
  let rdapInfo =
    rdapSettled.status === 'fulfilled'
      ? rdapSettled.value
      : { status: 'unavailable' as CheckStatus, domain: finalRegDomain, note: 'RDAP lookup unavailable.' };

  if (finalRegDomain !== submittedRegDomain) {
    const [destRep, destRdap] = await Promise.allSettled([
      reputationResult.status !== 'failed'
        ? checkFreeThreatIntelligence(admin, [normalizeCanonicalUrl(finalParsed)], [finalHost, finalRegDomain])
        : Promise.resolve(reputationResult),
      lookupRdapInfo(finalRegDomain, finalPsl.isIpLiteral),
    ]);
    if (destRep.status === 'fulfilled' && destRep.value.status === 'failed') reputationResult = destRep.value;
    if (destRdap.status === 'fulfilled' && destRdap.value.status !== 'unavailable') rdapInfo = destRdap.value;
  }

  const atsInfo = !redirectResult.shortenerDetected && !redirectResult.thirdPartyFormDetected ? detectAtsFromUrl(finalParsed) : null;
  const pathShape = analyzePathRoleShape(finalParsed);
  const urlJobId = extractJobIdFromUrl(finalParsed);

  // DNS verification via Google DoH & Native
  const dnsCheck = redirectResult.dnsSummary ?? (await resolveDnsProfile(finalHost));
  const dnsResult = {
    status: (dnsCheck.safe && dnsCheck.resolved
      ? 'passed'
      : !dnsCheck.resolved && !isBlockedHostname(finalHost)
      ? 'unavailable'
      : 'failed') as CheckStatus,
    resolved: dnsCheck.resolved,
    resolverUsed: dnsCheck.resolverUsed,
    hasA: dnsCheck.hasA,
    hasAAAA: dnsCheck.hasAAAA,
    hasMX: dnsCheck.hasMX,
    hasSPF: dnsCheck.hasSPF,
    hasDMARC: dnsCheck.hasDMARC,
    ipsCount: dnsCheck.ips.length,
    note: dnsCheck.resolved
      ? `DNS resolved via ${dnsCheck.resolverUsed === 'doh' ? 'Google DoH' : 'Native DNS & Google DoH'} to ${dnsCheck.ips.length} public IP(s)${dnsCheck.hasMX ? ', MX' : ''}${dnsCheck.hasSPF ? ', SPF' : ''}${dnsCheck.hasDMARC ? ', DMARC' : ''}.`
      : dnsCheck.reason || 'DNS lookup did not resolve any public records.',
  };

  // Layer B: Company & Verified ATS Verification
  const dirCompanies =
    companiesSettled.status === 'fulfilled' && Array.isArray(companiesSettled.value.data)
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
      ? `Domain (${finalRegDomain}) did not match a curated record in Opportunity Finder's directory.`
      : 'Directory lookup returned no records.',
  };

  if (!redirectResult.shortenerDetected && !redirectResult.thirdPartyFormDetected && !finalPsl.isIpLiteral && dirCompanies.length > 0) {
    const submittedIsSharedAts = isSharedAtsHost(finalHost, finalRegDomain);
    const exactMatch = dirCompanies.find((row) => {
      try {
        const dParsed = new URL(row.careers_url);
        const dPsl = parseDomainWithPsl(dParsed.hostname);
        const dAts = detectAtsFromUrl(dParsed);
        if (dAts || submittedIsSharedAts) {
          return dPsl.hostname === finalHost && Boolean(dAts?.tenantSlug) && dAts?.tenantSlug === atsInfo?.tenantSlug;
        }
        return !submittedIsSharedAts && dPsl.registrableDomain === finalRegDomain;
      } catch {
        return false;
      }
    });

    const tenantMatch = !exactMatch && submittedIsSharedAts && atsInfo?.tenantSlug
      ? dirCompanies.find((row) => {
          const normTenant = normalizeCompanyToken(atsInfo.tenantSlug!);
          if (normTenant.length < 3) return false;
          const compNorm = normalizeCompanyToken(row.name);
          const firstWord = normalizeCompanyToken(row.name.split(/[\s(]+/)[0] || '');
          try {
            const dirStem = normalizeCompanyToken(parseDomainWithPsl(new URL(row.careers_url).hostname).domainStem);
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
  let officialUrlRegDomain: string | undefined;
  if (officialUrl) {
    const offCheck = validateExternalUrl(officialUrl);
    if (offCheck.valid && offCheck.parsed) {
      officialUrlRegDomain = parseDomainWithPsl(offCheck.parsed.hostname).registrableDomain;
      officialUrlMatchesFinal = officialUrlRegDomain === finalRegDomain;
    }
  }

  const pageSignals = redirectResult.pageSignals;
  const pageOrgName = pageSignals?.hiringOrganizationName || pageSignals?.ogSiteName;

  // Establish ATS legitimacy via official company website links when ATS tenant is outside our 743-company directory
  let atsBacklink = { verified: false as boolean, sourceUrl: undefined as string | undefined, officialRegDomain: undefined as string | undefined };
  if (atsInfo && !directoryMatch.matched) {
    const candidateCorpUrls: string[] = [];
    if (officialUrl && officialUrlRegDomain) candidateCorpUrls.push(officialUrl);
    if (pageSignals?.hiringOrganizationUrl) candidateCorpUrls.push(pageSignals.hiringOrganizationUrl);
    if (pageSignals?.externalLinksOnPage?.length) {
      for (const linkUrl of pageSignals.externalLinksOnPage) {
        try {
          const lp = new URL(linkUrl);
          const lpsl = parseDomainWithPsl(lp.hostname);
          if (!isSharedAtsHost(lpsl.hostname, lpsl.registrableDomain) &&
              (atsInfo.tenantSlug?.includes(lpsl.domainStem) ||
               (companyName && normalizeCompanyToken(companyName).includes(lpsl.domainStem)))) {
            candidateCorpUrls.push(`${lp.protocol}//${lp.hostname}`);
            candidateCorpUrls.push(`${lp.protocol}//${lp.hostname}/careers`);
            break;
          }
        } catch { /* ignore */ }
      }
    }
    if (candidateCorpUrls.length > 0 && Date.now() - startedAt < 7200) {
      atsBacklink = await verifyCompanyWebsiteToAtsLink(candidateCorpUrls, finalHost, atsInfo.tenantSlug);
    }
  }

  const userCompanyMatchedPage = companyName && (pageOrgName || directoryMatch.companyName)
    ? stringsMatchLoosely(companyName, directoryMatch.companyName || pageOrgName)
    : undefined;

  // Check if user submitted an ATS URL and officialUrl is provided: verify ATS relationship cleanly
  const userOfficialMatchesAtsOrigin = Boolean(
    atsInfo && officialUrlRegDomain && atsBacklink.verified && atsBacklink.officialRegDomain === officialUrlRegDomain
  );
  const officialUrlDomainStem = officialUrlRegDomain
    ? normalizeCompanyToken(parseDomainWithPsl(officialUrlRegDomain).domainStem)
    : '';
  let officialUrlMatchesDirectory = false;
  if (officialUrlRegDomain && directoryMatch.careersUrl) {
    try {
      const dirReg = parseDomainWithPsl(new URL(directoryMatch.careersUrl).hostname).registrableDomain;
      if (dirReg === officialUrlRegDomain) officialUrlMatchesDirectory = true;
    } catch { /* ignore */ }
  }
  if (!officialUrlMatchesDirectory && directoryMatch.companyName && officialUrlDomainStem.length >= 3) {
    officialUrlMatchesDirectory = normalizeCompanyToken(directoryMatch.companyName).includes(officialUrlDomainStem);
  }
  const officialUrlMatchesAtsTenant = Boolean(
    officialUrlDomainStem.length >= 3 &&
      atsInfo?.tenantSlug &&
      (normalizeCompanyToken(atsInfo.tenantSlug).includes(officialUrlDomainStem) ||
        officialUrlDomainStem.includes(normalizeCompanyToken(atsInfo.tenantSlug)))
  );
  const effectiveOfficialUrlMismatch = Boolean(
    officialUrlMatchesFinal === false &&
      !atsBacklink.verified &&
      !officialUrlMatchesDirectory &&
      !(atsInfo && officialUrlMatchesAtsTenant)
  );

  const companyVerified = Boolean(
    directoryMatch.matched ||
    (officialUrlMatchesFinal === true && dnsResult.status === 'passed') ||
    atsBacklink.verified ||
    userOfficialMatchesAtsOrigin
  );

  const companyVerification = {
    status: (companyVerified
      ? userCompanyMatchedPage === false ? 'failed' : 'passed'
      : 'warning') as CheckStatus,
    identifiedCompanyName: directoryMatch.companyName || pageOrgName || atsInfo?.tenantSlug,
    matchedDirectoryCompanyId: directoryMatch.companyId,
    matchedDirectoryCompanyName: directoryMatch.companyName,
    matchedCareersUrl: directoryMatch.careersUrl,
    authorizedPlatform: Boolean(atsInfo),
    platformName: atsInfo?.name,
    pageOrganizationName: pageOrgName,
    atsBacklinkVerified: atsBacklink.verified,
    atsBacklinkSourceUrl: atsBacklink.sourceUrl,
    matchesUserCompany: userCompanyMatchedPage,
    note: directoryMatch.matched
      ? userCompanyMatchedPage === false
        ? `Domain belongs to ${directoryMatch.companyName}, which differs from "${companyName}" entered.`
        : directoryMatch.note
      : atsBacklink.verified
      ? `Confirmed official website (${atsBacklink.sourceUrl}) links directly to ${atsInfo?.name || finalHost}.`
      : atsInfo && pageOrgName
      ? `Hosted on ${atsInfo.name} identifying "${pageOrgName}"; outbound link from an official corporate website could not be confirmed automatically.`
      : pageOrgName
      ? `Page identifies "${pageOrgName}", but domain (${finalRegDomain}) is not tied to a verified employer record.`
      : `Could not confirm employer ownership for domain (${finalRegDomain}).`,
  };

  // Lookalike & Job Posting Content Analysis (Layer F — never treats firewall block as suspicious)
  const knownDirDomains = dirCompanies
    .map((r) => { try { return parseDomainWithPsl(new URL(r.careers_url).hostname).registrableDomain; } catch { return ''; } })
    .filter(Boolean);
  const lookalikeReason = detectServerLookalikeOrSpoof(finalPsl, companyName, knownDirDomains);

  let postingLifecycle: 'active' | 'expired' | 'removed' | 'restricted_by_waf' | 'unconfirmed' = 'unconfirmed';
  if (accessibilityStatus === 'not_found' || pageSignals?.isExpiredByContent || pageSignals?.isExpiredBySchema) {
    postingLifecycle = redirectResult.httpStatus === 410 ? 'removed' : 'expired';
  } else if (accessibilityRestricted) {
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
      : postingLifecycle === 'expired' || postingLifecycle === 'removed'
      ? 'warning'
      : accessibilityRestricted || redirectResult.status === 'unavailable'
      ? 'unavailable'
      : isHomepageOrGenericPortal
      ? 'passed'
      : 'unavailable';

  const jobPostingInspection = {
    status: jobStatus,
    isActualJobPosting,
    isHomepageOrGenericPortal,
    postingLifecycle,
    jobTitle: pageSignals?.jobTitle,
    jobId: pageSignals?.jobId || urlJobId,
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
          ? `Found active job posting "${pageSignals?.jobTitle}", which differs from expected role "${jobTitleInput}".`
          : `Verified active job posting${pageSignals?.jobTitle ? `: "${pageSignals.jobTitle}"` : ''}${pageSignals?.jobId || urlJobId ? ` (ID: ${pageSignals?.jobId || urlJobId})` : ''}.`
        : postingLifecycle === 'expired' || postingLifecycle === 'removed'
        ? 'The submitted URL returned HTTP 404/410 or an expired listing message.'
        : accessibilityRestricted
        ? RESTRICTED_ACCESS_MESSAGE
        : isHomepageOrGenericPortal
        ? 'URL points to a corporate careers homepage rather than a single job requisition.'
        : 'Page accessible cleanly; static HTML did not include Schema.org JobPosting markup (common on React/Angular career portals).',
  };

  // Application Destination Inspection
  const applyTargetUrl = pageSignals?.applyButtonUrl || redirectResult.finalUrl;
  let applyHost = finalHost;
  let applyRegDomain = finalRegDomain;
  let applyAts = atsInfo;
  try {
    const parsedApply = new URL(applyTargetUrl);
    const applyPsl = parseDomainWithPsl(parsedApply.hostname);
    applyHost = applyPsl.hostname;
    applyRegDomain = applyPsl.registrableDomain;
    applyAts = detectAtsFromUrl(parsedApply);
  } catch { /* keep finalHost */ }

  let dirOfficialReg = '';
  if (directoryMatch.careersUrl) {
    try { dirOfficialReg = parseDomainWithPsl(new URL(directoryMatch.careersUrl).hostname).registrableDomain; } catch { dirOfficialReg = ''; }
  }
  const isApplySameOrOfficial =
    applyRegDomain === finalRegDomain ||
    (Boolean(dirOfficialReg) && dirOfficialReg === applyRegDomain) ||
    (Boolean(officialUrlRegDomain) && officialUrlRegDomain === applyRegDomain);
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
      ? `Destination routes externally to ${applyHost}, which could not be confirmed as an authorized employer portal.`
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

  // Separated Transparent Scoring Model + 4-Verdict Decision Engine
  const evidenceItems: EvidenceItem[] = [];
  const officialDomainMatch = Boolean((!atsInfo && directoryMatch.matched) || officialUrlMatchesFinal === true);
  const verifiedAtsLink = Boolean(atsInfo && (directoryMatch.matched || atsBacklink.verified));

  if (officialDomainMatch) {
    evidenceItems.push({
      id: 'ev-official-domain',
      category: 'official_company_domain',
      categoryLabel: 'Official company domain match',
      polarity: 'positive',
      weight: 42,
      title: `Official company domain confirmed (${directoryMatch.companyName || finalRegDomain})`,
      detail: directoryMatch.note,
    });
  } else if (!verifiedAtsLink) {
    evidenceItems.push({
      id: 'ev-official-domain-missing',
      category: 'official_company_domain',
      categoryLabel: 'Official company domain match',
      polarity: 'missing',
      weight: 0,
      title: 'Domain not mapped directly to a verified corporate domain',
      detail: directoryMatch.note,
    });
  }

  if (verifiedAtsLink) {
    evidenceItems.push({
      id: 'ev-verified-ats',
      category: 'verified_ats_relationship',
      categoryLabel: 'Verified external ATS relationship',
      polarity: 'positive',
      weight: 38,
      title: `Verified company-linked ATS (${atsInfo?.name || 'Authorized ATS'})`,
      detail: atsBacklink.verified
        ? `Official corporate site (${atsBacklink.sourceUrl}) links directly to this ATS.`
        : directoryMatch.note,
    });
  } else if (atsInfo) {
    evidenceItems.push({
      id: 'ev-ats-recognized',
      category: 'verified_ats_relationship',
      categoryLabel: 'Verified external ATS relationship',
      polarity: 'positive',
      weight: 16,
      title: `Hosted on recognized ATS (${atsInfo.name})`,
      detail: `Uses established recruitment infrastructure (${atsInfo.name}).`,
    });
    evidenceItems.push({
      id: 'ev-ats-backlink-missing',
      category: 'verified_ats_relationship',
      categoryLabel: 'Verified external ATS relationship',
      polarity: 'missing',
      weight: 0,
      title: 'Official company-to-ATS link unconfirmed',
      detail: 'Automated check could not verify an outbound link from the company website to this ATS tenant.',
    });
  }

  if (redirectResult.chatRedirectDetected || redirectResult.status === 'failed') {
    evidenceItems.push({
      id: 'ev-redirect-critical',
      category: 'redirect_consistency',
      categoryLabel: 'Redirect consistency',
      polarity: 'negative',
      weight: -60,
      criticalDisqualifier: true,
      title: 'Unsafe or SSRF-blocked redirect detected',
      detail: redirectResult.note,
    });
  } else if (applicationDestination.unexpectedExternalRedirect) {
    evidenceItems.push({
      id: 'ev-redirect-unexpected',
      category: 'redirect_consistency',
      categoryLabel: 'Redirect consistency',
      polarity: 'negative',
      weight: -28,
      title: 'Unexpected external domain change in destination',
      detail: applicationDestination.note,
    });
  } else {
    evidenceItems.push({
      id: 'ev-redirect-clean',
      category: 'redirect_consistency',
      categoryLabel: 'Redirect consistency',
      polarity: 'positive',
      weight: 12,
      title: 'Redirect chain consistent with official or ATS host',
      detail: redirectResult.note,
    });
  }

  if (submittedPsl.isIpLiteral) {
    evidenceItems.push({
      id: 'ev-ip-literal',
      category: 'domain_identity',
      categoryLabel: 'Domain identity & DNS/RDAP maturity',
      polarity: 'negative',
      weight: -40,
      title: 'Raw IP address used instead of domain name',
      detail: `Host ${finalHost} is a raw IP literal rather than a company domain.`,
    });
  }

  if (dnsResult.status === 'passed') {
    evidenceItems.push({
      id: 'ev-dns',
      category: 'domain_identity',
      categoryLabel: 'Domain identity & DNS/RDAP maturity',
      polarity: 'positive',
      weight: 10,
      title: 'Public DNS verified (DoH & Native)',
      detail: dnsResult.note,
    });
  } else if (dnsResult.status === 'failed') {
    evidenceItems.push({
      id: 'ev-dns-failed',
      category: 'domain_identity',
      categoryLabel: 'Domain identity & DNS/RDAP maturity',
      polarity: 'negative',
      weight: -50,
      criticalDisqualifier: true,
      title: 'DNS resolved to private/reserved IP',
      detail: dnsResult.note,
    });
  } else {
    evidenceItems.push({
      id: 'ev-dns-missing',
      category: 'domain_identity',
      categoryLabel: 'Domain identity & DNS/RDAP maturity',
      polarity: 'missing',
      weight: 0,
      title: 'Public DNS resolution unconfirmed',
      detail: dnsResult.note,
    });
  }

  if (redirectResult.tlsValid === false && urlCheck.parsed.protocol === 'https:') {
    evidenceItems.push({
      id: 'ev-tls-failed',
      category: 'domain_identity',
      categoryLabel: 'Domain identity & DNS/RDAP maturity',
      polarity: 'negative',
      weight: -45,
      title: 'TLS certificate validation failed',
      detail: redirectResult.note,
    });
  } else if (redirectResult.httpsAvailable) {
    evidenceItems.push({
      id: 'ev-https',
      category: 'domain_identity',
      categoryLabel: 'Domain identity & DNS/RDAP maturity',
      polarity: 'positive',
      weight: 6,
      title: 'HTTPS encryption active',
      detail: 'HTTPS transport is active (SSL/TLS alone does not establish legitimacy).',
    });
  } else {
    evidenceItems.push({
      id: 'ev-no-https',
      category: 'domain_identity',
      categoryLabel: 'Domain identity & DNS/RDAP maturity',
      polarity: 'negative',
      weight: -20,
      title: 'Unencrypted HTTP protocol',
      detail: 'Website uses HTTP instead of HTTPS.',
    });
  }

  if (rdapInfo.status === 'passed' && typeof rdapInfo.domainAgeDays === 'number' && rdapInfo.domainAgeDays >= 180) {
    evidenceItems.push({
      id: 'ev-rdap-mature',
      category: 'domain_identity',
      categoryLabel: 'Domain identity & DNS/RDAP maturity',
      polarity: 'positive',
      weight: 8,
      title: `Established RDAP registration (${rdapInfo.domainAgeDays} days)`,
      detail: rdapInfo.note,
    });
  } else if (rdapInfo.status === 'warning') {
    evidenceItems.push({
      id: 'ev-rdap-new',
      category: 'domain_identity',
      categoryLabel: 'Domain identity & DNS/RDAP maturity',
      polarity: 'negative',
      weight: -18,
      title: 'Newly registered domain in RDAP',
      detail: rdapInfo.note,
    });
  } else {
    evidenceItems.push({
      id: 'ev-rdap-missing',
      category: 'domain_identity',
      categoryLabel: 'Domain identity & DNS/RDAP maturity',
      polarity: 'missing',
      weight: 0,
      title: 'RDAP registration info unavailable',
      detail: rdapInfo.note,
    });
  }

  if (reputationResult.status === 'failed') {
    evidenceItems.push({
      id: 'ev-rep-failed',
      category: 'security_reputation',
      categoryLabel: 'Security reputation',
      polarity: 'negative',
      weight: -90,
      criticalDisqualifier: true,
      title: 'Matched known phishing/malware threat source',
      detail: reputationResult.note,
    });
  } else if (reputationResult.status === 'passed') {
    evidenceItems.push({
      id: 'ev-rep-clean',
      category: 'security_reputation',
      categoryLabel: 'Security reputation',
      polarity: 'positive',
      weight: 6,
      title: 'No threat matches in queried reputation feeds',
      detail: reputationResult.note,
    });
  } else {
    evidenceItems.push({
      id: 'ev-rep-missing',
      category: 'security_reputation',
      categoryLabel: 'Security reputation',
      polarity: 'missing',
      weight: 0,
      title: 'Optional threat-intelligence APIs unavailable',
      detail: reputationResult.note,
    });
  }

  if (accessibilityRestricted) {
    evidenceItems.push({
      id: 'ev-access-restricted',
      category: 'job_information_consistency',
      categoryLabel: 'Job information consistency',
      polarity: 'missing',
      weight: 0,
      title: `Page access restricted (${accessibilityStatus.replace(/_/g, ' ')})`,
      detail: RESTRICTED_ACCESS_MESSAGE,
    });
  } else if (accessibilityStatus === 'not_found') {
    evidenceItems.push({
      id: 'ev-job-not-found',
      category: 'job_information_consistency',
      categoryLabel: 'Job information consistency',
      polarity: 'negative',
      weight: -15,
      title: 'HTTP 404/410 listing unavailable or expired',
      detail: jobPostingInspection.note,
    });
  } else if (isActualJobPosting && matchesUserJobTitle !== false && !pageSignals?.suspiciousContentSignals.length) {
    evidenceItems.push({
      id: 'ev-job-verified',
      category: 'job_information_consistency',
      categoryLabel: 'Job information consistency',
      polarity: 'positive',
      weight: 16,
      title: `Job metadata verified${pageSignals?.jobTitle ? ` ("${pageSignals.jobTitle}")` : ''}`,
      detail: jobPostingInspection.note,
    });
  } else if (pageSignals?.suspiciousContentSignals.length) {
    evidenceItems.push({
      id: 'ev-job-scam-text',
      category: 'impersonation_indicators',
      categoryLabel: 'Confirmed impersonation & scam indicators',
      polarity: 'negative',
      weight: -75,
      criticalDisqualifier: true,
      title: 'Suspicious fee or credential wording on page',
      detail: pageSignals.suspiciousContentSignals.join(' '),
    });
  } else if (matchesUserJobTitle === false) {
    evidenceItems.push({
      id: 'ev-job-mismatch',
      category: 'job_information_consistency',
      categoryLabel: 'Job information consistency',
      polarity: 'negative',
      weight: -18,
      title: 'Job title mismatch on page',
      detail: jobPostingInspection.note,
    });
  }

  if (lookalikeReason) {
    evidenceItems.push({
      id: 'ev-lookalike',
      category: 'impersonation_indicators',
      categoryLabel: 'Confirmed impersonation & scam indicators',
      polarity: 'negative',
      weight: -80,
      criticalDisqualifier: true,
      title: 'Lookalike or company impersonation detected',
      detail: lookalikeReason,
    });
  }
  if (userCompanyMatchedPage === false || effectiveOfficialUrlMismatch) {
    evidenceItems.push({
      id: 'ev-company-mismatch',
      category: 'impersonation_indicators',
      categoryLabel: 'Confirmed impersonation & scam indicators',
      polarity: 'negative',
      weight: -65,
      criticalDisqualifier: true,
      title: 'Employer identity mismatch',
      detail: companyVerification.note,
    });
  }
  if (redirectResult.shortenerDetected || redirectResult.thirdPartyFormDetected) {
    evidenceItems.push({
      id: 'ev-shortener-or-form',
      category: 'domain_identity',
      categoryLabel: 'Domain identity & DNS/RDAP maturity',
      polarity: 'negative',
      weight: -18,
      title: redirectResult.shortenerDetected ? 'URL shortener used' : 'Third-party form service used',
      detail: 'External shorteners or open form builders hide direct employer ownership.',
    });
  }

  const paymentRequested = typeof sanitizedAnswers.paymentRequested === 'string' ? sanitizedAnswers.paymentRequested : '';
  const hasFeeDemand = Boolean(paymentRequested && paymentRequested !== 'No payment requested');
  const requestedDocs = Array.isArray(sanitizedAnswers.requestedDocuments) ? (sanitizedAnswers.requestedDocuments as string[]) : [];
  const hasCriticalCredentials = requestedDocs.some((d) => ['OTP or UPI PIN', 'Password', 'Credit or debit card information'].includes(d));
  const hasEmailMismatch = sanitizedAnswers.emailDomainMatchesOfficial === 'No';

  if (hasCriticalCredentials) {
    evidenceItems.push({
      id: 'ev-q-creds', category: 'impersonation_indicators', categoryLabel: 'Confirmed impersonation & scam indicators',
      polarity: 'negative', weight: -75, criticalDisqualifier: true,
      title: 'OTP / UPI PIN / password requested', detail: 'Sensitive credentials must never be shared for jobs.',
    });
  }
  if (hasFeeDemand && (sanitizedAnswers.paymentViaPersonalAccount === 'Yes' || !companyVerified)) {
    evidenceItems.push({
      id: 'ev-q-fee', category: 'impersonation_indicators', categoryLabel: 'Confirmed impersonation & scam indicators',
      polarity: 'negative', weight: -65, criticalDisqualifier: true,
      title: `Upfront fee demanded (${paymentRequested})`, detail: 'Legitimate employers do not require recruitment fees.',
    });
  }
  if (hasEmailMismatch) {
    evidenceItems.push({
      id: 'ev-q-email', category: 'impersonation_indicators', categoryLabel: 'Confirmed impersonation & scam indicators',
      polarity: 'negative', weight: -65, criticalDisqualifier: true,
      title: 'Recruiter email domain mismatch', detail: 'Recruiter email does not match official company domain.',
    });
  }

  const positiveScore = evidenceItems.filter((i) => i.polarity === 'positive').reduce((s, i) => s + i.weight, 0);
  const negativeScore = evidenceItems.filter((i) => i.polarity === 'negative').reduce((s, i) => s + Math.abs(i.weight), 0);
  const missingEvidenceCount = evidenceItems.filter((i) => i.polarity === 'missing').length;
  const netScore = Math.max(0, Math.min(100, positiveScore - negativeScore));
  const hasCritical = evidenceItems.some((i) => i.criticalDisqualifier);

  let confidence: VerificationConfidence = 'Moderate';
  let confidenceReason = 'Verified network and identity evidence combined with missing checks kept neutral.';
  if (hasCritical && negativeScore >= 50) {
    confidence = 'High';
    confidenceReason = 'Strong malicious, impersonation, or scam evidence detected directly.';
  } else if (companyVerified && dnsResult.status === 'passed' && accessibilityStatus === 'accessible') {
    confidence = 'High';
    confidenceReason = 'Official domain/ATS identity, DNS, HTTPS, and accessibility checks succeeded cleanly.';
  } else if (
    atsInfo &&
    dnsResult.status === 'passed' &&
    redirectResult.httpsAvailable &&
    negativeScore <= 10 &&
    (isActualJobPosting || accessibilityRestricted)
  ) {
    confidence = 'Moderate';
    confidenceReason = 'Recognized ATS transport and job signals verified, while direct corporate website linkage remains unconfirmed.';
  } else if (!companyVerified || accessibilityStatus === 'network_error') {
    confidence = 'Low';
    confidenceReason = 'Insufficient independent proof linking this destination to an official employer.';
  }

  const evidenceBreakdown: EvidenceBreakdown = {
    positiveScore,
    negativeScore,
    missingEvidenceCount,
    netScore,
    confidence,
    confidenceReason,
    items: evidenceItems,
  };

  // Separate Verdict Decision Engine (Strict 4 verdicts)
  const companyLinked = officialDomainMatch || verifiedAtsLink;
  const hasConflictSignals =
    userCompanyMatchedPage === false ||
    matchesUserJobTitle === false ||
    applicationDestination.unexpectedExternalRedirect ||
    hasEmailMismatch;

  let serverClassification: EvidenceVerdict = 'NEEDS MANUAL VERIFICATION';
  let serverRiskLevel: RiskLevelLabel = 'Medium';
  let scanStatus: 'completed' | 'failed' | 'inconclusive' = 'completed';
  let errorMessage: string | null = null;

  if (hasCritical || negativeScore >= 55) {
    serverClassification = 'SUSPICIOUS / POTENTIALLY UNSAFE';
    serverRiskLevel = 'High';
    if (reputationResult.status === 'failed' || redirectResult.status === 'failed' || dnsResult.status === 'failed' || Boolean(lookalikeReason)) {
      scanStatus = 'failed';
      errorMessage = lookalikeReason || (reputationResult.status === 'failed' ? reputationResult.note : redirectResult.note);
    }
  } else if (
    companyLinked &&
    dnsResult.status === 'passed' &&
    redirectResult.httpsAvailable &&
    !hasConflictSignals &&
    accessibilityStatus === 'accessible' &&
    negativeScore === 0 &&
    sanitizedAnswers.listedOnOfficialSite !== 'No'
  ) {
    serverClassification = 'VERIFIED LEGITIMATE';
    serverRiskLevel = 'Low';
    scanStatus = 'completed';
  } else if (
    !hasConflictSignals &&
    negativeScore <= 10 &&
    ((companyLinked && dnsResult.status === 'passed' && redirectResult.httpsAvailable && accessibilityRestricted) ||
      (Boolean(atsInfo) && dnsResult.status === 'passed' && redirectResult.httpsAvailable && (isActualJobPosting || userCompanyMatchedPage === true || accessibilityRestricted)))
  ) {
    serverClassification = 'LIKELY LEGITIMATE';
    serverRiskLevel = 'Low';
    scanStatus = accessibilityRestricted ? 'inconclusive' : 'completed';
  } else {
    serverClassification = 'NEEDS MANUAL VERIFICATION';
    serverRiskLevel = accessibilityRestricted || accessibilityStatus === 'timeout' || accessibilityStatus === 'network_error' ? 'Inconclusive' : 'Medium';
    scanStatus = accessibilityRestricted || !dnsCheck.resolved ? 'inconclusive' : 'completed';
    if (accessibilityRestricted) errorMessage = RESTRICTED_ACCESS_MESSAGE;
  }

  const evidenceSources: EvidenceSourceItem[] = [
    {
      id: 'native_dns_doh_tls',
      name: 'Google DNS-over-HTTPS + Native DNS & TLS Validator',
      category: 'free_api',
      status: dnsResult.status === 'passed' && redirectResult.httpsAvailable && redirectResult.tlsValid !== false ? 'passed' : dnsResult.status,
      costTier: 'zero_cost',
      detail: dnsResult.note,
    },
    {
      id: 'rdap_domain_age',
      name: 'RDAP Domain Registration Service',
      category: 'free_api',
      status: rdapInfo.status,
      costTier: 'zero_cost',
      detail: rdapInfo.note,
    },
    {
      id: 'html_job_inspector',
      name: 'Redirect Chain, Accessibility & Job Content Inspector',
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

  const evidenceReasons = evidenceItems
    .filter((i) => i.polarity === 'negative' || i.polarity === 'positive')
    .map((i) => i.detail);

  const scannedAt = new Date().toISOString();
  await admin.from('career_guard_assessments').update({
    normalized_domain: finalRegDomain,
    risk_level: serverClassification,
    assessment_status: scanStatus,
  }).eq('id', assessmentId);

  if (scanId && !insertScanErr) {
    await admin.from('career_guard_scan_results').update({
      scan_status: scanStatus,
      accessibility_status: accessibilityStatus,
      rdap_info: rdapInfo,
      verification_confidence: confidence,
      evidence_breakdown: evidenceBreakdown,
      domain_check: {
        submittedHostname: urlCheck.parsed.hostname.toLowerCase(),
        publicSuffix: finalPsl.publicSuffix,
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
        accessibilityStatus,
        httpsAvailable: redirectResult.httpsAvailable,
        tlsValid: redirectResult.tlsValid,
        finalUrl: redirectResult.finalUrl,
        finalHostname: finalHost,
        httpStatus: redirectResult.httpStatus,
        wafProtected: redirectResult.wafProtected,
        captchaDetected: redirectResult.captchaDetected,
        redirectChain: redirectResult.redirectChain,
        shortenerDetected: redirectResult.shortenerDetected,
        thirdPartyFormDetected: redirectResult.thirdPartyFormDetected,
        chatRedirectDetected: redirectResult.chatRedirectDetected,
        pageTitle: pageSignals?.pageTitle,
        note: redirectResult.note,
      },
      official_domain_match: directoryMatch,
      company_verification: companyVerification,
      job_posting_inspection: jobPostingInspection,
      application_destination: applicationDestination,
      evidence_summary: { classification: serverClassification, riskLevel: serverRiskLevel, confidence, reasons: evidenceReasons },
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
      accessibilityStatus,
      dnsResolved: dnsCheck.resolved,
      httpsAvailable: redirectResult.httpsAvailable,
      companyVerified,
      atsBacklinkVerified: atsBacklink.verified,
      isActualJobPosting,
      classification: serverClassification,
      confidence,
      scanStatus,
      durationMs,
    })
  );

  return jsonResponse({
    assessmentId,
    accessToken,
    scanId: scanId ?? null,
    deduplicated: false,
    assessmentStatus: scanStatus,
    scanStatus,
    serverClassification,
    serverRiskLevel,
    verificationConfidence: confidence,
    accessibilityStatus,
    accessibilityRestricted,
    accessibilityNote: accessibilityRestricted ? RESTRICTED_ACCESS_MESSAGE : undefined,
    cachedDomainHit: Boolean(cachedDomain),
    createdAt: insertedAssessment.created_at,
    scannedAt,
    serverVerified: true,
    submittedUrl: canonicalSubmittedUrl,
    normalizedHostname: urlCheck.parsed.hostname.toLowerCase(),
    publicSuffix: finalPsl.publicSuffix,
    finalUrl: redirectResult.finalUrl,
    finalHostname: finalHost,
    registrableDomain: finalRegDomain,
    httpsAvailable: redirectResult.httpsAvailable,
    dnsResult,
    rdapInfo,
    redirectResult: {
      status: redirectResult.status,
      accessibilityStatus,
      httpsAvailable: redirectResult.httpsAvailable,
      tlsValid: redirectResult.tlsValid,
      finalUrl: redirectResult.finalUrl,
      finalHostname: finalHost,
      httpStatus: redirectResult.httpStatus,
      wafProtected: redirectResult.wafProtected,
      captchaDetected: redirectResult.captchaDetected,
      redirectChain: redirectResult.redirectChain,
      shortenerDetected: redirectResult.shortenerDetected,
      thirdPartyFormDetected: redirectResult.thirdPartyFormDetected,
      chatRedirectDetected: redirectResult.chatRedirectDetected,
      pageTitle: pageSignals?.pageTitle,
      note: redirectResult.note,
    },
    companyVerification,
    jobPostingInspection,
    applicationDestination,
    reputationResult: {
      status: reputationResult.status,
      provider: reputationResult.provider,
      threats: reputationResult.threats,
      note: reputationResult.note,
    },
    directoryMatch,
    evidenceBreakdown,
    evidenceReasons,
    evidenceSources,
    diagnostics: { requestId, durationMs, deduplicated: false },
  });
});
