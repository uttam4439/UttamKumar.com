import type {
  AccessibilityStatus,
  CareerGuardAnswers,
  DirectoryMatchResult,
  EvidenceBreakdown,
  EvidenceCategoryKey,
  EvidenceItem,
  EvidenceVerdictCategory,
  QuestionnaireFinding,
  RdapInfoResult,
  RiskLevelLabel,
  ServerVerificationResponse,
  TechnicalCheckItem,
  UrlAnalysisSummary,
  VerificationConfidence,
} from '../types/careerGuard';

export const RESTRICTED_ACCESS_MESSAGE =
  'Automated access was restricted. This does not necessarily indicate an unsafe website.';

const CATEGORY_LABELS: Record<EvidenceCategoryKey, string> = {
  official_company_domain: 'Official company domain match',
  verified_ats_relationship: 'Verified external ATS relationship',
  redirect_consistency: 'Redirect consistency',
  domain_identity: 'Domain identity & DNS/RDAP maturity',
  security_reputation: 'Security reputation',
  job_information_consistency: 'Job information consistency',
  impersonation_indicators: 'Confirmed impersonation & scam indicators',
};

export function isAccessRestrictedStatus(status?: AccessibilityStatus): boolean {
  return (
    status === 'restricted_403' ||
    status === 'captcha_protected' ||
    status === 'rate_limited_429' ||
    status === 'service_unavailable_503' ||
    status === 'timeout'
  );
}

export interface ScoringInputs {
  answers: CareerGuardAnswers;
  urlAnalysis: UrlAnalysisSummary;
  directoryMatch: DirectoryMatchResult;
  serverResult?: ServerVerificationResponse | null;
  accessibilityStatus: AccessibilityStatus;
  questionnaireFindings: QuestionnaireFinding[];
  technicalChecks: TechnicalCheckItem[];
  rdapInfo?: RdapInfoResult;
}

/**
 * Pure transparent scoring model separating positive, negative, and missing evidence.
 * Missing or firewall-blocked checks carry weight 0 and NEVER penalize the candidate score.
 */
export function computeEvidenceBreakdown(input: ScoringInputs): EvidenceBreakdown {
  const {
    answers,
    urlAnalysis,
    directoryMatch,
    serverResult,
    accessibilityStatus,
    questionnaireFindings,
    technicalChecks,
    rdapInfo,
  } = input;

  const items: EvidenceItem[] = [];
  const restrictedAccess = isAccessRestrictedStatus(accessibilityStatus);
  const compVerif = serverResult?.companyVerification;
  const appDest = serverResult?.applicationDestination;
  const jobInsp = serverResult?.jobPostingInspection;
  const dnsResult = serverResult?.dnsResult;
  const httpsAvailable = serverResult ? serverResult.httpsAvailable : urlAnalysis.scheme === 'https:';

  const officialDomainDirectMatch = Boolean(
    (!compVerif?.authorizedPlatform && directoryMatch.matched) ||
      urlAnalysis.matchesUserOfficialUrl === true
  );

  const verifiedAtsRelation = Boolean(
    (compVerif?.authorizedPlatform || Boolean(urlAnalysis.recognizedAtsName)) &&
      (directoryMatch.matched ||
        Boolean(compVerif?.atsBacklinkVerified) ||
        urlAnalysis.matchesUserOfficialUrl === true)
  );

  const unlinkedRecognizedAts = Boolean(
    (compVerif?.authorizedPlatform || Boolean(urlAnalysis.recognizedAtsName)) &&
      !verifiedAtsRelation &&
      urlAnalysis.valid
  );

  // 1. Official company domain match
  if (officialDomainDirectMatch) {
    items.push({
      id: 'ev-official-domain',
      category: 'official_company_domain',
      categoryLabel: CATEGORY_LABELS.official_company_domain,
      polarity: 'positive',
      weight: 42,
      title: `Official company domain confirmed (${directoryMatch.companyName || urlAnalysis.registrableDomain})`,
      detail:
        directoryMatch.note ||
        `Matched verified official company domain (${urlAnalysis.registrableDomain}).`,
    });
  } else if (!verifiedAtsRelation) {
    items.push({
      id: 'ev-official-domain-missing',
      category: 'official_company_domain',
      categoryLabel: CATEGORY_LABELS.official_company_domain,
      polarity: 'missing',
      weight: 0,
      title: 'Domain not mapped directly to a verified corporate domain',
      detail:
        directoryMatch.note ||
        `Domain (${urlAnalysis.registrableDomain || 'unknown'}) is not in Opportunity Finder's curated corporate domain index.`,
    });
  }

  // 2. Verified external ATS relationship
  if (verifiedAtsRelation) {
    items.push({
      id: 'ev-verified-ats',
      category: 'verified_ats_relationship',
      categoryLabel: CATEGORY_LABELS.verified_ats_relationship,
      polarity: 'positive',
      weight: 38,
      title: `Verified company-linked ATS (${compVerif?.platformName || urlAnalysis.recognizedAtsName || 'Authorized ATS'})`,
      detail:
        compVerif?.atsBacklinkVerified && compVerif.atsBacklinkSourceUrl
          ? `Confirmed official company link from ${compVerif.atsBacklinkSourceUrl} to authorized ATS portal.`
          : directoryMatch.note,
    });
  } else if (unlinkedRecognizedAts) {
    const atsLabel = compVerif?.platformName || urlAnalysis.recognizedAtsName || 'External ATS';
    items.push({
      id: 'ev-ats-recognized',
      category: 'verified_ats_relationship',
      categoryLabel: CATEGORY_LABELS.verified_ats_relationship,
      polarity: 'positive',
      weight: 16,
      title: `Hosted on recognized ATS infrastructure (${atsLabel})`,
      detail: `Uses established recruitment platform ${atsLabel}.`,
    });
    items.push({
      id: 'ev-ats-backlink-missing',
      category: 'verified_ats_relationship',
      categoryLabel: CATEGORY_LABELS.verified_ats_relationship,
      polarity: 'missing',
      weight: 0,
      title: 'Official company-to-ATS link unconfirmed',
      detail:
        'Automated check could not independently confirm an outbound link from the company’s main website to this ATS tenant.',
    });
  }

  // 3. Redirect consistency
  if (serverResult?.serverVerified) {
    if (serverResult.redirectResult.chatRedirectDetected) {
      items.push({
        id: 'ev-redirect-chat',
        category: 'redirect_consistency',
        categoryLabel: CATEGORY_LABELS.redirect_consistency,
        polarity: 'negative',
        weight: -60,
        criticalDisqualifier: true,
        title: 'Redirected to external chat application',
        detail: serverResult.redirectResult.note,
      });
    } else if (serverResult.redirectResult.status === 'failed') {
      items.push({
        id: 'ev-redirect-failed',
        category: 'redirect_consistency',
        categoryLabel: CATEGORY_LABELS.redirect_consistency,
        polarity: 'negative',
        weight: -60,
        criticalDisqualifier: true,
        title: 'Redirect blocked by SSRF or security rule',
        detail: serverResult.redirectResult.note,
      });
    } else if (appDest?.unexpectedExternalRedirect) {
      items.push({
        id: 'ev-redirect-unexpected',
        category: 'redirect_consistency',
        categoryLabel: CATEGORY_LABELS.redirect_consistency,
        polarity: 'negative',
        weight: -28,
        title: 'Unexpected external domain change in redirect or apply destination',
        detail: appDest.note,
      });
    } else if (appDest && (appDest.isOfficialDomain || appDest.isRecognizedAts)) {
      items.push({
        id: 'ev-redirect-clean',
        category: 'redirect_consistency',
        categoryLabel: CATEGORY_LABELS.redirect_consistency,
        polarity: 'positive',
        weight: 12,
        title: 'Redirect chain stays within official domain or recognized ATS',
        detail: serverResult.redirectResult.note,
      });
    } else {
      items.push({
        id: 'ev-redirect-missing',
        category: 'redirect_consistency',
        categoryLabel: CATEGORY_LABELS.redirect_consistency,
        polarity: 'missing',
        weight: 0,
        title: 'Redirect path could not establish employer ownership',
        detail: serverResult.redirectResult.note,
      });
    }
  } else {
    items.push({
      id: 'ev-redirect-offline',
      category: 'redirect_consistency',
      categoryLabel: CATEGORY_LABELS.redirect_consistency,
      polarity: 'missing',
      weight: 0,
      title: 'Live redirect chain inspection unavailable',
      detail: 'Server redirect analysis did not complete.',
    });
  }

  // 4. Domain identity (PSL, DNS, HTTPS, RDAP age, HTTP/IP warnings)
  if (!urlAnalysis.valid) {
    items.push({
      id: 'ev-url-invalid',
      category: 'domain_identity',
      categoryLabel: CATEGORY_LABELS.domain_identity,
      polarity: 'negative',
      weight: -50,
      title: 'Invalid or blocked URL structure',
      detail: urlAnalysis.validationError || 'Submitted URL failed syntax or SSRF validation.',
    });
  } else {
    if (urlAnalysis.isIpLiteral) {
      items.push({
        id: 'ev-ip-literal-url',
        category: 'domain_identity',
        categoryLabel: CATEGORY_LABELS.domain_identity,
        polarity: 'negative',
        weight: -40,
        title: 'URL uses raw IP address instead of a corporate domain name',
        detail: `Submitted host (${urlAnalysis.normalizedHostname}) is an IP address rather than an identifiable company domain.`,
      });
    }

    if (urlAnalysis.isShortener) {
      items.push({
        id: 'ev-shortener-url',
        category: 'domain_identity',
        categoryLabel: CATEGORY_LABELS.domain_identity,
        polarity: 'negative',
        weight: -18,
        title: `Uses URL shortener (${urlAnalysis.normalizedHostname})`,
        detail: 'Shortened links mask the final destination domain.',
      });
    }

    if (urlAnalysis.isThirdPartyForm) {
      items.push({
        id: 'ev-third-party-form',
        category: 'domain_identity',
        categoryLabel: CATEGORY_LABELS.domain_identity,
        polarity: 'negative',
        weight: -18,
        title: `Hosted on third-party form (${urlAnalysis.thirdPartyServiceName || urlAnalysis.normalizedHostname})`,
        detail: 'Open third-party forms can be created by unverified parties unless linked from an official company portal.',
      });
    }

    if (dnsResult?.status === 'passed') {
      items.push({
        id: 'ev-dns-verified',
        category: 'domain_identity',
        categoryLabel: CATEGORY_LABELS.domain_identity,
        polarity: 'positive',
        weight: 10,
        title: 'Public DNS & corporate routing verified',
        detail: dnsResult.note,
      });
    } else if (dnsResult?.status === 'failed') {
      items.push({
        id: 'ev-dns-failed',
        category: 'domain_identity',
        categoryLabel: CATEGORY_LABELS.domain_identity,
        polarity: 'negative',
        weight: -50,
        criticalDisqualifier: true,
        title: 'DNS resolution blocked (private/reserved IP)',
        detail: dnsResult.note,
      });
    } else {
      items.push({
        id: 'ev-dns-unavailable',
        category: 'domain_identity',
        categoryLabel: CATEGORY_LABELS.domain_identity,
        polarity: 'missing',
        weight: 0,
        title: 'Live DNS resolution unavailable or unconfirmed',
        detail: dnsResult?.note || 'DNS verification requires backend resolution.',
      });
    }

    // HTTPS alone gets only small transport weight; never enough to earn legitimate verdict alone
    if (serverResult?.redirectResult.tlsValid === false && urlAnalysis.scheme === 'https:') {
      items.push({
        id: 'ev-tls-invalid',
        category: 'domain_identity',
        categoryLabel: CATEGORY_LABELS.domain_identity,
        polarity: 'negative',
        weight: -45,
        title: 'TLS/SSL certificate validation failed',
        detail:
          serverResult.redirectResult.note ||
          'TLS certificate verification failed when connecting over HTTPS.',
      });
    } else if (httpsAvailable) {
      items.push({
        id: 'ev-https-transport',
        category: 'domain_identity',
        categoryLabel: CATEGORY_LABELS.domain_identity,
        polarity: 'positive',
        weight: 6,
        title: 'HTTPS encryption active',
        detail: 'Transport is encrypted with HTTPS (encryption alone does not prove employer legitimacy).',
      });
    } else {
      items.push({
        id: 'ev-no-https',
        category: 'domain_identity',
        categoryLabel: CATEGORY_LABELS.domain_identity,
        polarity: 'negative',
        weight: -20,
        title: 'Unencrypted HTTP protocol',
        detail: 'Website does not enforce HTTPS encryption.',
      });
    }

    if (rdapInfo?.status === 'passed' && typeof rdapInfo.domainAgeDays === 'number') {
      if (rdapInfo.domainAgeDays < 45) {
        items.push({
          id: 'ev-rdap-new-domain',
          category: 'domain_identity',
          categoryLabel: CATEGORY_LABELS.domain_identity,
          polarity: 'negative',
          weight: -18,
          title: `Newly registered domain (${rdapInfo.domainAgeDays} days old)`,
          detail: rdapInfo.note,
        });
      } else if (rdapInfo.domainAgeDays >= 180) {
        items.push({
          id: 'ev-rdap-mature',
          category: 'domain_identity',
          categoryLabel: CATEGORY_LABELS.domain_identity,
          polarity: 'positive',
          weight: 8,
          title: `Established domain registration (${rdapInfo.domainAgeDays} days old)`,
          detail: rdapInfo.note,
        });
      }
    } else if (rdapInfo && rdapInfo.status === 'unavailable') {
      items.push({
        id: 'ev-rdap-unavailable',
        category: 'domain_identity',
        categoryLabel: CATEGORY_LABELS.domain_identity,
        polarity: 'missing',
        weight: 0,
        title: 'RDAP registration record unavailable',
        detail: rdapInfo.note,
      });
    }
  }

  // 5. Security reputation (URLhaus, Google Web Risk, urlscan, Community Feeds)
  if (urlAnalysis.isTestMaliciousHost || serverResult?.reputationResult.status === 'failed') {
    const repDetail =
      serverResult?.reputationResult.note ||
      `Matched controlled security test host (${urlAnalysis.normalizedHostname}).`;
    items.push({
      id: 'ev-reputation-flagged',
      category: 'security_reputation',
      categoryLabel: CATEGORY_LABELS.security_reputation,
      polarity: 'negative',
      weight: -90,
      criticalDisqualifier: true,
      title: 'Confirmed phishing or malware threat-intelligence match',
      detail: repDetail,
    });
  } else if (serverResult?.reputationResult.status === 'passed') {
    items.push({
      id: 'ev-reputation-clean',
      category: 'security_reputation',
      categoryLabel: CATEGORY_LABELS.security_reputation,
      polarity: 'positive',
      weight: 6,
      title: 'No threat matches in queried reputation sources',
      detail: serverResult.reputationResult.note,
    });
  } else {
    items.push({
      id: 'ev-reputation-unavailable',
      category: 'security_reputation',
      categoryLabel: CATEGORY_LABELS.security_reputation,
      polarity: 'missing',
      weight: 0,
      title: 'Optional threat-intelligence feeds unavailable or unconfigured',
      detail:
        serverResult?.reputationResult.note ||
        'Reputation API lookup did not complete; missing feeds are not treated as negative evidence.',
    });
  }

  // 6. Job information consistency & Website Accessibility (403/CAPTCHA/timeout = 0 penalty!)
  if (restrictedAccess) {
    items.push({
      id: 'ev-access-restricted',
      category: 'job_information_consistency',
      categoryLabel: CATEGORY_LABELS.job_information_consistency,
      polarity: 'missing',
      weight: 0,
      title: `Page content could not be inspected (${accessibilityStatus.replace(/_/g, ' ')})`,
      detail: RESTRICTED_ACCESS_MESSAGE,
    });
  } else if (accessibilityStatus === 'not_found') {
    items.push({
      id: 'ev-job-not-found',
      category: 'job_information_consistency',
      categoryLabel: CATEGORY_LABELS.job_information_consistency,
      polarity: 'negative',
      weight: -15,
      title: 'Submitted URL returned HTTP 404/410 (listing expired or unavailable)',
      detail: serverResult?.redirectResult.note || 'The specific posting page appears closed or removed.',
    });
  } else if (jobInsp) {
    if (jobInsp.suspiciousContentSignals.length > 0) {
      items.push({
        id: 'ev-job-scam-text',
        category: 'impersonation_indicators',
        categoryLabel: CATEGORY_LABELS.impersonation_indicators,
        polarity: 'negative',
        weight: -75,
        criticalDisqualifier: true,
        title: 'Suspicious upfront fee or credential language on page',
        detail: jobInsp.suspiciousContentSignals.join(' '),
      });
    } else if (jobInsp.matchesUserJobTitle === false) {
      items.push({
        id: 'ev-job-title-conflict',
        category: 'job_information_consistency',
        categoryLabel: CATEGORY_LABELS.job_information_consistency,
        polarity: 'negative',
        weight: -18,
        title: 'Job title on page differs from expected role',
        detail: jobInsp.note,
      });
    } else if (jobInsp.isActualJobPosting) {
      items.push({
        id: 'ev-job-verified',
        category: 'job_information_consistency',
        categoryLabel: CATEGORY_LABELS.job_information_consistency,
        polarity: 'positive',
        weight: 16,
        title: `Consistent job details extracted${jobInsp.jobTitle ? ` ("${jobInsp.jobTitle}")` : ''}`,
        detail: jobInsp.note,
      });
    } else if (accessibilityStatus === 'accessible' && officialDomainDirectMatch) {
      // JS-rendered official career hub or SPA portal with HTTP 200 and clean employer domain
      items.push({
        id: 'ev-job-spa-or-portal',
        category: 'job_information_consistency',
        categoryLabel: CATEGORY_LABELS.job_information_consistency,
        polarity: 'missing',
        weight: 0,
        title: 'Specific job fields were not statically present in HTML',
        detail:
          'Career portals rendered dynamically via JavaScript often omit static JobPosting markup; official domain identity remains consistent.',
      });
    } else {
      items.push({
        id: 'ev-job-unconfirmed',
        category: 'job_information_consistency',
        categoryLabel: CATEGORY_LABELS.job_information_consistency,
        polarity: 'missing',
        weight: 0,
        title: 'Individual job details could not be confirmed automatically',
        detail: jobInsp.note,
      });
    }
  } else {
    items.push({
      id: 'ev-job-offline',
      category: 'job_information_consistency',
      categoryLabel: CATEGORY_LABELS.job_information_consistency,
      polarity: 'missing',
      weight: 0,
      title: 'Live job-page inspection not run',
      detail: 'Automated HTML content check was unavailable.',
    });
  }

  // 7. Confirmed impersonation & scam questionnaire indicators
  if (urlAnalysis.hasPunycode) {
    items.push({
      id: 'ev-punycode',
      category: 'impersonation_indicators',
      categoryLabel: CATEGORY_LABELS.impersonation_indicators,
      polarity: 'negative',
      weight: -80,
      criticalDisqualifier: true,
      title: `Punycode IDN spoofing detected (${urlAnalysis.normalizedHostname})`,
      detail: 'Punycode domains (xn--) can disguise deceptive characters as legitimate brand names.',
    });
  }
  if (urlAnalysis.lookalikeTarget) {
    items.push({
      id: 'ev-lookalike',
      category: 'impersonation_indicators',
      categoryLabel: CATEGORY_LABELS.impersonation_indicators,
      polarity: 'negative',
      weight: -80,
      criticalDisqualifier: true,
      title: `Lookalike company impersonation (${urlAnalysis.lookalikeTarget})`,
      detail: `Domain "${urlAnalysis.registrableDomain}" imitates or typosquats "${urlAnalysis.lookalikeTarget}".`,
    });
  } else if (urlAnalysis.suspiciousSubdomainReason) {
    items.push({
      id: 'ev-suspicious-subdomain',
      category: 'impersonation_indicators',
      categoryLabel: CATEGORY_LABELS.impersonation_indicators,
      polarity: 'negative',
      weight: -35,
      title: 'Misleading subdomain or risky TLD pattern',
      detail: urlAnalysis.suspiciousSubdomainReason,
    });
  }

  if (
    compVerif?.matchesUserCompany === false ||
    urlAnalysis.matchesUserOfficialUrl === false
  ) {
    items.push({
      id: 'ev-company-mismatch',
      category: 'impersonation_indicators',
      categoryLabel: CATEGORY_LABELS.impersonation_indicators,
      polarity: 'negative',
      weight: -65,
      criticalDisqualifier: true,
      title: 'Employer identity mismatch',
      detail:
        compVerif?.note ||
        `Submitted domain "${urlAnalysis.registrableDomain}" conflicts with the official company domain "${urlAnalysis.officialRegistrableDomain}".`,
    });
  }

  for (const qf of questionnaireFindings) {
    const isCritical =
      qf.id === 'critical_credentials' ||
      qf.id === 'upfront_payment_demand' ||
      qf.id === 'paid_training_job_promise' ||
      qf.id === 'personal_payment_channel' ||
      qf.id === 'email_domain_mismatch';

    if (qf.id === 'missing_on_official_site' && (verifiedAtsRelation || officialDomainDirectMatch)) {
      // Do not penalize candidate uncertainty when official domain/ATS is verified technically
      continue;
    }

    items.push({
      id: `ev-q-${qf.id}`,
      category: 'impersonation_indicators',
      categoryLabel: CATEGORY_LABELS.impersonation_indicators,
      polarity: 'negative',
      weight: isCritical ? -65 : qf.severity === 'high' ? -30 : qf.severity === 'medium' ? -10 : 0,
      criticalDisqualifier: isCritical,
      title: qf.title,
      detail: qf.detail,
    });
  }

  // Also ensure technical failed checks (not covered above) contribute transparently
  for (const tc of technicalChecks) {
    if (
      tc.status === 'failed' &&
      !items.some((i) => i.detail === tc.detail && i.polarity === 'negative')
    ) {
      items.push({
        id: `ev-tech-${tc.id}`,
        category: 'security_reputation',
        categoryLabel: CATEGORY_LABELS.security_reputation,
        polarity: 'negative',
        weight: -40,
        criticalDisqualifier: tc.id === 'reputation_check' || tc.id === 'dns_check',
        title: tc.label,
        detail: tc.detail,
      });
    }
  }

  const positiveScore = items
    .filter((i) => i.polarity === 'positive')
    .reduce((acc, i) => acc + Math.max(0, i.weight), 0);
  const negativeScore = items
    .filter((i) => i.polarity === 'negative')
    .reduce((acc, i) => acc + Math.abs(i.weight), 0);
  const missingEvidenceCount = items.filter((i) => i.polarity === 'missing').length;
  const netScore = Math.max(0, Math.min(100, positiveScore - negativeScore));

  let confidence: VerificationConfidence = 'Moderate';
  let confidenceReason =
    'Verified network and domain signals were combined cleanly while keeping uncompleted checks neutral.';

  const hasCritical = items.some((i) => i.criticalDisqualifier);
  if (hasCritical && negativeScore >= 50) {
    confidence = 'High';
    confidenceReason = 'Strong malicious, impersonation, or financial-scam evidence observed directly.';
  } else if (
    (officialDomainDirectMatch || verifiedAtsRelation) &&
    serverResult?.serverVerified &&
    dnsResult?.status === 'passed' &&
    accessibilityStatus === 'accessible'
  ) {
    confidence = 'High';
    confidenceReason =
      'Multiple independent layers (official domain/ATS, DNS, HTTPS, accessibility) succeeded without conflict.';
  } else if (!serverResult?.serverVerified || restrictedAccess || accessibilityStatus === 'network_error') {
    confidence = officialDomainDirectMatch || verifiedAtsRelation || urlAnalysis.recognizedAtsName ? 'Moderate' : 'Low';
    confidenceReason = restrictedAccess
      ? 'Company-domain/ATS identity signals were checked, while live page inspection was blocked by firewall/timeout.'
      : 'Live server verification could not inspect the remote website directly.';
  } else if (urlAnalysis.recognizedAtsName && dnsResult?.status === 'passed' && httpsAvailable && negativeScore <= 10) {
    confidence = 'Moderate';
    confidenceReason =
      'Hosted on a recognized ATS with clean DNS/HTTPS, while direct corporate website linkage remains unconfirmed.';
  } else if (missingEvidenceCount >= 3 || (!officialDomainDirectMatch && !verifiedAtsRelation)) {
    confidence = 'Low';
    confidenceReason =
      'Insufficient independent confirmation tying this domain to an official company record.';
  }

  // Handle user answers context when server check skipped on invalid syntax
  void answers;

  return {
    positiveScore,
    negativeScore,
    missingEvidenceCount,
    netScore,
    confidence,
    confidenceReason,
    items,
  };
}

export interface VerdictDecisionInput {
  breakdown: EvidenceBreakdown;
  urlAnalysis: UrlAnalysisSummary;
  directoryMatch: DirectoryMatchResult;
  serverResult?: ServerVerificationResponse | null;
  accessibilityStatus: AccessibilityStatus;
  answers: CareerGuardAnswers;
}

/**
 * Separate Decision Engine enforcing Section 4 evidence verdict invariants:
 * - Blocked requests (403, CAPTCHA, timeout, 429, 503) never trigger Suspicious verdicts.
 * - HTTPS alone or clean reputation alone never triggers Verifed/Likely Legitimate.
 * - Confirmed malicious/impersonation/scam evidence cannot be overridden by positive scores.
 */
export function determineEvidenceVerdict(input: VerdictDecisionInput): {
  classification: EvidenceVerdictCategory;
  riskLevelLabel: RiskLevelLabel;
  explanation: string;
} {
  const { breakdown, urlAnalysis, directoryMatch, serverResult, accessibilityStatus, answers } =
    input;

  const compVerif = serverResult?.companyVerification;
  const appDest = serverResult?.applicationDestination;
  const jobInsp = serverResult?.jobPostingInspection;
  const dnsPassed = serverResult?.dnsResult?.status === 'passed';
  const httpsAvailable = serverResult ? serverResult.httpsAvailable : urlAnalysis.scheme === 'https:';
  const restrictedAccess = isAccessRestrictedStatus(accessibilityStatus);

  const hasCriticalDisqualifier = breakdown.items.some((i) => i.criticalDisqualifier);
  const officialDomainMatch = Boolean(
    (!compVerif?.authorizedPlatform && directoryMatch.matched) ||
      urlAnalysis.matchesUserOfficialUrl === true
  );
  const verifiedAtsLink = Boolean(
    (compVerif?.authorizedPlatform || Boolean(urlAnalysis.recognizedAtsName)) &&
      (directoryMatch.matched ||
        Boolean(compVerif?.atsBacklinkVerified) ||
        urlAnalysis.matchesUserOfficialUrl === true)
  );
  const companyLinked = officialDomainMatch || verifiedAtsLink;
  const hasSeriousNegativeSignals = breakdown.negativeScore >= 25;
  const hasConflictSignals =
    compVerif?.matchesUserCompany === false ||
    jobInsp?.matchesUserJobTitle === false ||
    appDest?.unexpectedExternalRedirect === true ||
    answers.emailDomainMatchesOfficial === 'No';

  // 1. SUSPICIOUS / POTENTIALLY UNSAFE — Confirmed phishing/malware, impersonation, SSRF, or scam behavior
  if (hasCriticalDisqualifier || breakdown.negativeScore >= 55) {
    return {
      classification: 'SUSPICIOUS / POTENTIALLY UNSAFE',
      riskLevelLabel: 'High',
      explanation:
        'Confirmed phishing/malware indicators, company impersonation, unexpected unsafe redirects, or high-risk fee/credential demands were identified. Positive domain or SSL traits do not override confirmed malicious indicators.',
    };
  }

  // Invalid URL syntax / non-HTTP / unreachable with IP literal / serious negative flags
  if (!urlAnalysis.valid || urlAnalysis.isIpLiteral || hasSeriousNegativeSignals) {
    return {
      classification: 'NEEDS MANUAL VERIFICATION',
      riskLevelLabel: 'Medium',
      explanation:
        !urlAnalysis.valid
          ? 'The submitted URL could not be validated cleanly. Double-check the address directly from the company’s official website.'
          : 'Unverified risk factors or incomplete signals (such as shorteners, newly registered domains, or conflicting job metadata) require manual verification on the employer’s website.',
    };
  }

  // 2. VERIFIED LEGITIMATE — Official company domain OR verified company-linked ATS with consistent identity and accessible clean path
  if (
    serverResult?.serverVerified &&
    companyLinked &&
    dnsPassed &&
    httpsAvailable &&
    !hasConflictSignals &&
    accessibilityStatus === 'accessible' &&
    breakdown.negativeScore === 0 &&
    answers.listedOnOfficialSite !== 'No'
  ) {
    return {
      classification: 'VERIFIED LEGITIMATE',
      riskLevelLabel: 'Low',
      explanation: verifiedAtsLink
        ? `Confirmed recognized ATS portal (${compVerif?.platformName || urlAnalysis.recognizedAtsName}) linked to ${directoryMatch.companyName || compVerif?.identifiedCompanyName || 'verified employer'}, with clean DNS, HTTPS, and consistent page identity.`
        : `Confirmed official corporate domain for ${directoryMatch.companyName || compVerif?.identifiedCompanyName || urlAnalysis.registrableDomain}, with active HTTPS, verified public DNS routing, and consistent employer identity.`,
    };
  }

  // 3. LIKELY LEGITIMATE — Strong company-linked evidence where automated access was blocked (403/CAPTCHA/429/503/timeout) or reverse ATS link unconfirmed without negative conflicts
  const unlinkedAtsConsistent = Boolean(
    (compVerif?.authorizedPlatform || Boolean(urlAnalysis.recognizedAtsName)) &&
      dnsPassed &&
      httpsAvailable &&
      !hasConflictSignals &&
      breakdown.negativeScore <= 10 &&
      (jobInsp?.isActualJobPosting || compVerif?.matchesUserCompany === true || restrictedAccess)
  );

  if (
    serverResult?.serverVerified &&
    !hasConflictSignals &&
    breakdown.negativeScore <= 10 &&
    ((companyLinked && dnsPassed && httpsAvailable && restrictedAccess) ||
      (companyLinked && !serverResult?.serverVerified && restrictedAccess) ||
      unlinkedAtsConsistent)
  ) {
    return {
      classification: 'LIKELY LEGITIMATE',
      riskLevelLabel: 'Low',
      explanation: restrictedAccess
        ? `Strong official company or ATS domain identity exists, though automated inspection was blocked (${accessibilityStatus.replace(/_/g, ' ')}). ${RESTRICTED_ACCESS_MESSAGE}`
        : `Hosted on an established ATS platform with consistent job and employer metadata, DNS, and HTTPS, though an independent outbound link from the company's main domain could not be verified automatically.`,
    };
  }

  // Even if server offline in client-only assessment, official company match with restriction/offline check must never mark suspicious
  if (!serverResult?.serverVerified && companyLinked && breakdown.negativeScore === 0) {
    return {
      classification: 'NEEDS MANUAL VERIFICATION',
      riskLevelLabel: 'Inconclusive',
      explanation:
        'Domain matched curated company records locally, but live server DNS, redirect, and page inspection could not run.',
    };
  }

  // 4. NEEDS MANUAL VERIFICATION — Unknown domain (even with HTTPS + clean feeds), expired/404, timeout on unlinked domain, or conflicts
  return {
    classification: 'NEEDS MANUAL VERIFICATION',
    riskLevelLabel:
      !serverResult?.serverVerified || accessibilityStatus === 'timeout' || accessibilityStatus === 'network_error'
        ? 'Inconclusive'
        : 'Medium',
    explanation: restrictedAccess
      ? `${RESTRICTED_ACCESS_MESSAGE} Because the domain is not verified as belonging to the employer yet, confirm this role on the company's official website.`
      : accessibilityStatus === 'not_found'
      ? 'This URL returned HTTP 404/410 (closed or removed). Confirm active roles directly on the company’s official careers website.'
      : accessibilityStatus === 'timeout' || accessibilityStatus === 'network_error'
      ? 'Live website inspection timed out or could not reach the server cleanly. No malicious indicators were found, so confirm the source manually.'
      : 'This domain could not be verified against an official company record (HTTPS and clean reputation lookups alone never establish employer legitimacy). Verify the job directly on the company website.',
  };
}
