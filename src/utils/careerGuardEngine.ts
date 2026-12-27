import type { Company } from '../types/company';
import type {
  AccessibilityStatus,
  CareerGuardAnswers,
  CareerGuardAssessmentReport,
  EvidenceSourceItem,
  QuestionnaireFinding,
  ServerVerificationResponse,
  TechnicalCheckItem,
} from '../types/careerGuard';
import {
  RESTRICTED_ACCESS_MESSAGE,
  computeEvidenceBreakdown,
  determineEvidenceVerdict,
  isAccessRestrictedStatus,
} from './careerGuardScoring';
import { analyzeOpportunityUrl } from './careerGuardUrl';

const CRITICAL_CREDENTIAL_OPTIONS = new Set([
  'OTP or UPI PIN',
  'Password',
  'Credit or debit card information',
]);

const FEE_LABELS_REQUIRING_WARNING = new Set([
  'Registration fee',
  'Internship fee',
  'Training fee',
  'Security deposit',
  'Certificate fee',
  'Placement fee',
  'Certificate or placement fee',
  'Equipment or onboarding fee',
  'Other payment request',
]);

export function evaluateQuestionnaireEvidence(answers: CareerGuardAnswers): QuestionnaireFinding[] {
  const findings: QuestionnaireFinding[] = [];
  const requestedDocs = answers.requestedDocuments ?? [];

  const criticalDocs = requestedDocs.filter((d) => CRITICAL_CREDENTIAL_OPTIONS.has(d));
  if (criticalDocs.length > 0) {
    findings.push({
      id: 'critical_credentials',
      category: 'sensitive_credentials',
      severity: 'high',
      title: `Sensitive authentication or card data requested (${criticalDocs.join(', ')})`,
      detail:
        'Legitimate employers never ask for OTPs, UPI PINs, passwords, or debit/credit card details during hiring. Never share these under any circumstance.',
    });
  }

  const paymentType = answers.paymentRequested;
  const hasPaymentRequest = Boolean(paymentType && FEE_LABELS_REQUIRING_WARNING.has(paymentType));
  const trainingDemandedByRecruiter =
    answers.trainingFeeRequestedBy === 'Recruiter claiming it is mandatory before joining' ||
    answers.trainingFeeRequestedBy === 'Third-party agent or chat contact';
  const isPaidTrainingProgram =
    answers.opportunityType === 'Training or placement programme' &&
    paymentType === 'Training fee' &&
    !trainingDemandedByRecruiter &&
    answers.guaranteedJobAfterPaidTraining !== 'Yes' &&
    answers.paymentViaPersonalAccount !== 'Yes';

  if (hasPaymentRequest) {
    if (isPaidTrainingProgram) {
      findings.push({
        id: 'paid_training_course_note',
        category: 'paid_training_note',
        severity: 'medium',
        title: 'Upfront training fee requested for a training programme',
        detail:
          'Paid courses exist legitimately, so this is not automatically a scam—verify the provider independently and ensure fees are not disguised as job placement charges.',
      });
    } else {
      const qualifier =
        answers.paymentViaPersonalAccount === 'Yes'
          ? ' via a personal UPI ID, bank account, or individual wallet'
          : trainingDemandedByRecruiter
          ? ` (${answers.trainingFeeRequestedBy?.toLowerCase()})`
          : '';
      findings.push({
        id: 'upfront_payment_demand',
        category: 'payment_demand',
        severity: 'high',
        title: `Upfront "${paymentType}" requested${qualifier}`,
        detail:
          'Genuine employers do not charge registration, internship, security deposit, onboarding, or certificate fees to evaluate or hire candidates.',
      });
    }
  }

  if (answers.guaranteedJobAfterPaidTraining === 'Yes') {
    findings.push({
      id: 'paid_training_job_promise',
      category: 'guaranteed_offer',
      severity: 'high',
      title: 'Guaranteed job or internship promised after paid training',
      detail:
        'Tying paid courses or certificates to guaranteed employment is a common placement-fee scam pattern and should be treated with high skepticism.',
    });
  }

  if (answers.paymentViaPersonalAccount === 'Yes' && !hasPaymentRequest) {
    findings.push({
      id: 'personal_payment_channel',
      category: 'payment_demand',
      severity: 'high',
      title: 'Payment requested through a personal UPI ID, bank account, or wallet',
      detail:
        'Legitimate companies never collect recruitment-related transactions through personal UPI handles or individual bank accounts.',
    });
  }

  if (answers.contactChannel === 'Personal Gmail or Outlook address') {
    findings.push({
      id: 'personal_email_recruiter',
      category: 'unverified_recruiter',
      severity: 'medium',
      title: 'Recruiter used a free personal email address (Gmail/Outlook)',
      detail:
        'Corporate recruiters normally communicate from their verified official company domain rather than personal webmail.',
    });
  } else if (answers.contactChannel === 'WhatsApp' || answers.contactChannel === 'Telegram') {
    findings.push({
      id: 'messaging_app_recruiter',
      category: 'unverified_recruiter',
      severity: 'medium',
      title: `Recruitment communication initiated over ${answers.contactChannel}`,
      detail:
        'Always confirm recruiters messaging on WhatsApp or Telegram against verified official career portals.',
    });
  }

  if (answers.emailDomainMatchesOfficial === 'No') {
    findings.push({
      id: 'email_domain_mismatch',
      category: 'unverified_recruiter',
      severity: 'high',
      title: "Recruiter's email domain does not match the company's official website",
      detail:
        'An email domain mismatch is a strong indicator of recruiter impersonation.',
    });
  }

  if (answers.listedOnOfficialSite === 'No' || answers.listedOnOfficialSite === "I couldn't find it") {
    findings.push({
      id: 'missing_on_official_site',
      category: 'unverified_recruiter',
      severity: 'medium',
      title: 'Role or recruiter was not manually found on official website',
      detail:
        'Verify independently against the company careers website or verified ATS below.',
    });
  }

  if (
    answers.recruitmentProcess === 'Direct selection without an interview' ||
    answers.recruitmentProcess === 'Only document submission'
  ) {
    findings.push({
      id: 'no_interview_selection',
      category: 'unusual_process',
      severity: 'high',
      title: `Unusual hiring process: ${answers.recruitmentProcess}`,
      detail:
        'Skipping skill interviews or issuing offer letters solely after collecting documents is a major warning sign.',
    });
  } else if (answers.recruitmentProcess === 'Selection through a Google Form') {
    const formOnOfficial = answers.googleFormOnOfficialSite === 'Yes';
    const formOffOfficial =
      answers.googleFormOnOfficialSite === 'No' || answers.googleFormOnOfficialSite === "I don't know";
    findings.push({
      id: 'google_form_selection',
      category: 'unusual_process',
      severity: formOnOfficial ? 'info' : 'medium',
      title: formOnOfficial
        ? 'Application uses a Google Form reported on the official company website'
        : formOffOfficial
        ? 'Selection conducted via Google Form not confirmed on the official company website'
        : 'Selection or onboarding handled through a Google Form',
      detail:
        'Third-party forms can be created by anyone. Confirm the form URL is linked directly from an official corporate careers page.',
    });
  }

  if (answers.promisedGuaranteedOrHighSalary === 'Yes') {
    findings.push({
      id: 'guaranteed_salary_promise',
      category: 'guaranteed_offer',
      severity: 'high',
      title: 'Guaranteed selection or unusually high salary promised without evaluation',
      detail:
        'Promises of guaranteed jobs or inflated pay without technical or role interviews are strong indicators of deceptive offers.',
    });
  }

  if (answers.pressuredImmediateAcceptance === 'Yes') {
    findings.push({
      id: 'urgency_pressure',
      category: 'urgency_pressure',
      severity: 'medium',
      title: 'Artificial urgency or pressure to accept immediately',
      detail:
        'High-pressure deadlines are commonly used to stop candidates from verifying the offer with the official company.',
    });
  }

  const sensitiveDocs = requestedDocs.filter(
    (d) => d === 'Bank account details' || d === 'Government identity document'
  );
  if (answers.sensitiveInfoBeforeVerification === 'Yes' || sensitiveDocs.length > 0) {
    findings.push({
      id: 'premature_pii_request',
      category: 'sensitive_credentials',
      severity: answers.sensitiveInfoBeforeVerification === 'Yes' ? 'high' : 'medium',
      title:
        answers.sensitiveInfoBeforeVerification === 'Yes'
          ? 'Sensitive documents or banking info requested before verifying identity'
          : `Sensitive records requested (${sensitiveDocs.join(', ')})`,
      detail:
        'Identity documents and bank account details for payroll should only be submitted via verified official corporate onboarding after a confirmed offer.',
    });
  }

  return findings;
}

function inferAccessibilityStatus(serverResult?: ServerVerificationResponse | null): AccessibilityStatus {
  if (!serverResult || !serverResult.serverVerified) {
    return 'timeout';
  }
  if (serverResult.accessibilityStatus) {
    return serverResult.accessibilityStatus;
  }
  if (serverResult.redirectResult.accessibilityStatus) {
    return serverResult.redirectResult.accessibilityStatus;
  }
  const httpStatus = serverResult.redirectResult.httpStatus;
  if (serverResult.redirectResult.captchaDetected) return 'captcha_protected';
  if (httpStatus === 403 || serverResult.redirectResult.wafProtected) return 'restricted_403';
  if (httpStatus === 429) return 'rate_limited_429';
  if (httpStatus === 503) return 'service_unavailable_503';
  if (httpStatus === 404 || httpStatus === 410) return 'not_found';
  if (serverResult.redirectResult.status === 'unavailable') return 'timeout';
  if (serverResult.redirectResult.status === 'failed') return 'network_error';
  return 'accessible';
}

export function buildCareerGuardAssessment(
  answers: CareerGuardAnswers,
  directoryCompanies: Company[],
  serverResult?: ServerVerificationResponse | null,
  persistenceError?: string
): CareerGuardAssessmentReport {
  const urlAnalysis = analyzeOpportunityUrl(
    answers.submittedUrl,
    answers.officialWebsiteUrl,
    answers.companyName,
    directoryCompanies
  );

  const effectiveDirectoryMatch =
    !urlAnalysis.directoryMatch.matched && serverResult?.directoryMatch?.matched
      ? {
          matched: true,
          companyId: serverResult.directoryMatch.companyId,
          companyName: serverResult.directoryMatch.companyName,
          careersUrl: serverResult.directoryMatch.careersUrl,
          lastVerified: serverResult.directoryMatch.lastVerified,
          matchBasis:
            (serverResult.directoryMatch.matchBasis as
              | 'official_domain'
              | 'official_ats_portal'
              | 'recognized_ats_tenant'
              | 'official_website_backlink'
              | undefined) ?? 'official_domain',
          atsProvider: serverResult.directoryMatch.atsProvider,
          note: serverResult.directoryMatch.note,
        }
      : urlAnalysis.directoryMatch;

  const accessibilityStatus: AccessibilityStatus = urlAnalysis.valid
    ? inferAccessibilityStatus(serverResult)
    : 'network_error';
  const accessibilityRestricted = Boolean(
    urlAnalysis.valid &&
      (serverResult?.accessibilityRestricted ?? isAccessRestrictedStatus(accessibilityStatus))
  );
  const accessibilityNotice = accessibilityRestricted
    ? serverResult?.accessibilityNote || RESTRICTED_ACCESS_MESSAGE
    : undefined;

  const companyLabel =
    answers.companyName?.trim() ||
    serverResult?.companyVerification?.identifiedCompanyName ||
    effectiveDirectoryMatch.companyName ||
    'Unspecified Organization';
  const opportunityType = answers.opportunityType?.trim() || 'Unspecified Opportunity';
  const userJobTitle = answers.jobTitle?.trim() || undefined;

  const questionnaireFindings = evaluateQuestionnaireEvidence(answers);
  const technicalChecks: TechnicalCheckItem[] = [];

  // 1. Layer A: URL Syntax, PSL & SSRF Normalization
  if (!urlAnalysis.valid) {
    technicalChecks.push({
      id: 'url_syntax',
      label: 'URL Syntax & PSL Safety',
      status: 'failed',
      detail: urlAnalysis.validationError || 'Submitted URL failed syntax or SSRF validation.',
    });
  } else if (urlAnalysis.isIpLiteral) {
    technicalChecks.push({
      id: 'url_syntax',
      label: 'URL Syntax & PSL Safety',
      status: 'warning',
      detail: `Uses raw IP address (${urlAnalysis.normalizedHostname}) rather than a verified company domain.`,
    });
  } else {
    technicalChecks.push({
      id: 'url_syntax',
      label: 'URL Syntax & PSL Safety',
      status: 'passed',
      detail: `Valid ${urlAnalysis.scheme.replace(':', '').toUpperCase()} URL parsed with PSL root "${serverResult?.registrableDomain || urlAnalysis.registrableDomain}" (suffix .${urlAnalysis.publicSuffix || 'com'}).`,
    });
  }

  // 2. DNS Verification (Google DoH + Native)
  if (urlAnalysis.valid) {
    if (serverResult?.dnsResult) {
      technicalChecks.push({
        id: 'dns_check',
        label: 'DNS Resolution (DoH & Native)',
        status: serverResult.dnsResult.status,
        detail: serverResult.dnsResult.note,
      });
    } else {
      technicalChecks.push({
        id: 'dns_check',
        label: 'DNS Resolution (DoH & Native)',
        status: 'unavailable',
        detail: 'Live DNS resolution could not run because server verification was unavailable.',
      });
    }
  }

  // 3. Lookalike / Homograph / Subdomain Impersonation
  if (urlAnalysis.valid) {
    if (urlAnalysis.hasPunycode) {
      technicalChecks.push({
        id: 'punycode_check',
        label: 'Internationalized Domain (IDN) Spoofing',
        status: 'failed',
        detail: `Hostname "${urlAnalysis.normalizedHostname}" contains Punycode (xn--) characters.`,
      });
    } else if (urlAnalysis.lookalikeTarget) {
      technicalChecks.push({
        id: 'lookalike_domain',
        label: 'Lookalike & Impersonation Detection',
        status: 'failed',
        detail: `Domain "${urlAnalysis.registrableDomain}" closely resembles or spoofs "${urlAnalysis.lookalikeTarget}".`,
      });
    } else if (urlAnalysis.suspiciousSubdomainReason) {
      technicalChecks.push({
        id: 'suspicious_subdomain',
        label: 'Subdomain & TLD Inspection',
        status: 'warning',
        detail: urlAnalysis.suspiciousSubdomainReason,
      });
    } else {
      technicalChecks.push({
        id: 'lookalike_domain',
        label: 'Lookalike & Impersonation Detection',
        status: 'passed',
        detail: `No typosquatting, Punycode, or misleading brand subdomain detected on "${urlAnalysis.registrableDomain}".`,
      });
    }
  }

  // 4. Shorteners, Third-Party Forms, Query Params
  if (urlAnalysis.valid) {
    if (urlAnalysis.isShortener || serverResult?.redirectResult.shortenerDetected) {
      technicalChecks.push({
        id: 'url_shortener',
        label: 'URL Shortener Detection',
        status: 'warning',
        detail: `Uses a URL shortener (${urlAnalysis.normalizedHostname}), masking the final destination until resolved.`,
      });
    }
    if (urlAnalysis.isThirdPartyForm || serverResult?.redirectResult.thirdPartyFormDetected) {
      technicalChecks.push({
        id: 'third_party_form',
        label: 'Third-Party Form Hosting',
        status: 'warning',
        detail: `Points to a third-party form (${urlAnalysis.thirdPartyServiceName || urlAnalysis.normalizedHostname}) rather than an official careers portal or ATS.`,
      });
    }
    if (urlAnalysis.hasUnusualParameters) {
      technicalChecks.push({
        id: 'unusual_params',
        label: 'Query Parameter Inspection',
        status: 'warning',
        detail: 'URL contains unusual redirect, token, or payment-related query parameters.',
      });
    }
  }

  // 5. Layer B: Company Identity & Official Portal / Linked ATS Verification
  if (urlAnalysis.valid) {
    if (serverResult?.companyVerification) {
      technicalChecks.push({
        id: 'directory_match',
        label: 'Company Identity & Official Portal',
        status: serverResult.companyVerification.status,
        detail: serverResult.companyVerification.note,
      });
    } else if (effectiveDirectoryMatch.matched) {
      technicalChecks.push({
        id: 'directory_match',
        label: 'Company Identity & Official Portal',
        status: 'passed',
        detail: effectiveDirectoryMatch.note,
      });
    } else {
      const isMismatchWithNamedCompany =
        Boolean(effectiveDirectoryMatch.companyId) && !urlAnalysis.isThirdPartyForm;
      technicalChecks.push({
        id: 'directory_match',
        label: 'Company Identity & Official Portal',
        status: isMismatchWithNamedCompany ? 'failed' : 'warning',
        detail: effectiveDirectoryMatch.note,
      });
    }

    if (answers.officialWebsiteUrl && answers.officialWebsiteUrl.trim()) {
      if (urlAnalysis.officialUrlValid === false) {
        technicalChecks.push({
          id: 'official_site_compare',
          label: 'Provided Official Website Comparison',
          status: 'warning',
          detail: 'The optional official company URL entered could not be parsed cleanly.',
        });
      } else if (urlAnalysis.matchesUserOfficialUrl === false && !serverResult?.companyVerification?.atsBacklinkVerified) {
        technicalChecks.push({
          id: 'official_site_compare',
          label: 'Provided Official Website Comparison',
          status: 'failed',
          detail: `Submitted domain "${urlAnalysis.registrableDomain}" does not match the official website domain "${urlAnalysis.officialRegistrableDomain}" you provided.`,
        });
      } else if (urlAnalysis.matchesUserOfficialUrl === true || serverResult?.companyVerification?.atsBacklinkVerified) {
        technicalChecks.push({
          id: 'official_site_compare',
          label: 'Provided Official Website Comparison',
          status: 'passed',
          detail: serverResult?.companyVerification?.atsBacklinkVerified
            ? `Official website (${urlAnalysis.officialRegistrableDomain}) confirmed link relationship to this ATS portal.`
            : `Submitted domain matches the official website domain "${urlAnalysis.officialRegistrableDomain}" you entered.`,
        });
      }
    }
  }

  // 6. HTTPS Connectivity
  if (urlAnalysis.valid) {
    const httpsActive = serverResult ? serverResult.httpsAvailable : urlAnalysis.scheme === 'https:';
    const tlsFailed = serverResult?.redirectResult.tlsValid === false && urlAnalysis.scheme === 'https:';
    technicalChecks.push({
      id: 'https_check',
      label: 'HTTPS & TLS Transport',
      status: tlsFailed ? 'failed' : httpsActive ? 'passed' : 'warning',
      detail: tlsFailed
        ? 'TLS/SSL certificate validation failed when attempting HTTPS handshake.'
        : httpsActive
        ? 'Uses HTTPS encryption (note: HTTPS encrypts transport; employer identity and reputation are verified independently).'
        : 'Uses unencrypted HTTP instead of HTTPS. Avoid submitting personal information.',
    });
  }

  // 7. Layer C & D: Redirect Chain & Website Accessibility (blocks remain unavailable/passed, never suspicious!)
  if (serverResult?.serverVerified) {
    technicalChecks.push({
      id: 'redirect_check',
      label: 'Redirect Chain & Accessibility',
      status: serverResult.redirectResult.status,
      detail: accessibilityRestricted
        ? `${serverResult.redirectResult.note} ${RESTRICTED_ACCESS_MESSAGE}`
        : serverResult.redirectResult.note,
    });
  } else if (urlAnalysis.valid) {
    technicalChecks.push({
      id: 'redirect_check',
      label: 'Redirect Chain & Accessibility',
      status: 'unavailable',
      detail: 'Live server-side redirect & accessibility check unavailable (timeout or offline).',
    });
  }

  // 8. Layer E: RDAP Domain Registration Maturity
  if (urlAnalysis.valid && serverResult?.rdapInfo) {
    technicalChecks.push({
      id: 'rdap_check',
      label: 'RDAP Registration History',
      status: serverResult.rdapInfo.status,
      detail: serverResult.rdapInfo.note,
    });
  }

  // 9. Layer F: Job-Page Content Inspection
  const jobInsp = serverResult?.jobPostingInspection;
  if (urlAnalysis.valid) {
    if (accessibilityRestricted) {
      technicalChecks.push({
        id: 'official_posting_confirmation',
        label: 'Job-Page Content Verification',
        status: 'unavailable',
        detail: RESTRICTED_ACCESS_MESSAGE,
      });
    } else if (jobInsp) {
      technicalChecks.push({
        id: 'official_posting_confirmation',
        label: 'Job-Page Content Verification',
        status: jobInsp.status,
        detail: jobInsp.note,
      });
    } else if (urlAnalysis.looksLikeGenericHomepagePath) {
      technicalChecks.push({
        id: 'official_posting_confirmation',
        label: 'Job-Page Content Verification',
        status: 'unavailable',
        detail: 'URL points to a general company or careers portal; live HTML inspection did not run offline.',
      });
    } else {
      technicalChecks.push({
        id: 'official_posting_confirmation',
        label: 'Job-Page Content Verification',
        status: 'unavailable',
        detail: 'Live job-page content inspection could not be performed offline.',
      });
    }
  }

  // 10. Layer C/F: Application Destination
  const appDest = serverResult?.applicationDestination;
  if (urlAnalysis.valid) {
    if (appDest) {
      technicalChecks.push({
        id: 'application_destination',
        label: 'Application Destination Verification',
        status: appDest.status,
        detail: appDest.note,
      });
    } else {
      technicalChecks.push({
        id: 'application_destination',
        label: 'Application Destination Verification',
        status: 'unavailable',
        detail: 'Application destination inspection requires server-side reachability.',
      });
    }
  }

  // 11. Layer E: Security Reputation (URLhaus, Google Web Risk, urlscan.io, Community Feeds)
  if (urlAnalysis.isTestMaliciousHost) {
    technicalChecks.push({
      id: 'reputation_check',
      label: 'Security Reputation (Free Feeds)',
      status: 'failed',
      detail: `Domain "${urlAnalysis.normalizedHostname}" matched a controlled safe-browsing security test indicator.`,
    });
  } else if (serverResult?.serverVerified) {
    technicalChecks.push({
      id: 'reputation_check',
      label: 'Security Reputation (Free Feeds)',
      status: serverResult.reputationResult.status,
      detail: serverResult.reputationResult.note,
    });
  } else {
    technicalChecks.push({
      id: 'reputation_check',
      label: 'Security Reputation (Free Feeds)',
      status: 'unavailable',
      detail: 'Live threat-intelligence lookup unavailable offline.',
    });
  }

  const passedChecks = technicalChecks.filter((c) => c.status === 'passed');
  const failedOrWarningChecks = technicalChecks.filter((c) => c.status === 'failed' || c.status === 'warning');
  const unavailableChecks = technicalChecks.filter((c) => c.status === 'unavailable');

  // User Context vs Independent Verification Cross-Checks
  const crossChecks: string[] = [];
  if (answers.companyName?.trim()) {
    if (serverResult?.companyVerification?.matchesUserCompany === true) {
      crossChecks.push(
        `Company cross-check passed: "${answers.companyName.trim()}" aligns with verified employer identity (${serverResult.companyVerification.identifiedCompanyName || companyLabel}).`
      );
    } else if (serverResult?.companyVerification?.matchesUserCompany === false) {
      crossChecks.push(
        `Company mismatch: you entered "${answers.companyName.trim()}", whereas the verified domain belongs to "${serverResult.companyVerification.matchedDirectoryCompanyName || serverResult.companyVerification.identifiedCompanyName}".`
      );
    } else if (effectiveDirectoryMatch.matched) {
      crossChecks.push(`Company identity confirmed against official directory (${effectiveDirectoryMatch.companyName}).`);
    } else {
      crossChecks.push(`Company "${answers.companyName.trim()}" could not be tied independently to a curated corporate domain.`);
    }
  }

  if (userJobTitle) {
    if (jobInsp?.matchesUserJobTitle === true) {
      crossChecks.push(`Job title cross-check passed: page lists "${jobInsp.jobTitle}".`);
    } else if (jobInsp?.matchesUserJobTitle === false) {
      crossChecks.push(`Job title mismatch: you entered "${userJobTitle}", whereas page shows "${jobInsp.jobTitle}".`);
    } else if (accessibilityRestricted) {
      crossChecks.push(`Job title "${userJobTitle}" was not verified automatically because automated access was restricted.`);
    } else {
      crossChecks.push(`Submitted role "${userJobTitle}" could not be parsed statically from HTML.`);
    }
  }

  if (accessibilityRestricted) {
    crossChecks.push(RESTRICTED_ACCESS_MESSAGE);
  }

  if (answers.paymentRequested === 'No payment requested') {
    if (jobInsp && jobInsp.suspiciousContentSignals.length > 0) {
      crossChecks.push('Payment contradiction: although no fee was reported in questions, fee or credential terms appeared on the inspected page.');
    } else {
      crossChecks.push('No upfront fee demands were reported in assessment answers.');
    }
  }

  // Separate Scoring + Decision Rules
  const evidenceBreakdown = computeEvidenceBreakdown({
    answers,
    urlAnalysis,
    directoryMatch: effectiveDirectoryMatch,
    serverResult,
    accessibilityStatus,
    questionnaireFindings,
    technicalChecks,
    rdapInfo: serverResult?.rdapInfo,
  });

  const verdictDecision = determineEvidenceVerdict({
    breakdown: evidenceBreakdown,
    urlAnalysis,
    directoryMatch: effectiveDirectoryMatch,
    serverResult,
    accessibilityStatus,
    answers,
  });

  const positiveReasons = evidenceBreakdown.items.filter((i) => i.polarity === 'positive').map((i) => i.detail);
  const criticalReasons = evidenceBreakdown.items
    .filter((i) => i.polarity === 'negative' && i.criticalDisqualifier)
    .map((i) => i.detail);
  const warningReasons = evidenceBreakdown.items
    .filter((i) => i.polarity === 'negative' && !i.criticalDisqualifier)
    .map((i) => i.detail);
  const unverifiedReasons = evidenceBreakdown.items.filter((i) => i.polarity === 'missing').map((i) => i.detail);

  const reasons = [
    verdictDecision.explanation,
    ...criticalReasons,
    ...warningReasons,
  ].filter(Boolean);

  const recommendations: string[] = [
    'Never pay registration fees, security deposits, onboarding charges, or training fees tied to job placement.',
    'Confirm recruiter emails originate from the company’s official domain rather than free personal webmail or chat apps.',
    'Never share OTPs, UPI PINs, passwords, or bank/card credentials during hiring.',
  ];

  if (accessibilityRestricted) {
    recommendations.unshift(
      'Open the company’s official careers website directly in your browser if automated scanning hit a firewall or CAPTCHA.'
    );
  } else if (accessibilityStatus === 'not_found' || jobInsp?.postingLifecycle === 'expired') {
    recommendations.unshift(
      'This URL returned HTTP 404/410 or an expired notice. Search active openings directly on the employer’s official portal.'
    );
  } else if (verdictDecision.classification === 'SUSPICIOUS / POTENTIALLY UNSAFE') {
    recommendations.push(
      'If you already shared sensitive information or sent money, contact your bank immediately and report cyber fraud via cybercrime.gov.in (Helpline 1930 in India) or your national cybercrime portal.'
    );
  }

  let scanStatus = serverResult?.scanStatus;
  let assessmentStatus = serverResult?.assessmentStatus;
  if (!serverResult || !serverResult.serverVerified) {
    scanStatus = urlAnalysis.valid ? 'inconclusive' : 'failed';
    assessmentStatus = urlAnalysis.valid ? 'inconclusive' : 'failed';
  }

  const evidenceSources: EvidenceSourceItem[] =
    serverResult?.evidenceSources && serverResult.evidenceSources.length > 0
      ? serverResult.evidenceSources
      : [
          {
            id: 'client_url_syntax',
            name: 'Local URL Syntax, PSL & Lookalike Inspector',
            category: 'native',
            status: urlAnalysis.valid && !urlAnalysis.hasPunycode && !urlAnalysis.lookalikeTarget ? 'passed' : 'failed',
            costTier: 'zero_cost',
            detail: 'Client-side URL syntax, PSL root parsing, private-IP blocking, and homograph detection.',
          },
          {
            id: 'curated_directory',
            name: `Opportunity Finder Directory (${directoryCompanies.length} Verified Companies)`,
            category: 'directory',
            status: effectiveDirectoryMatch.matched ? 'passed' : 'warning',
            costTier: 'zero_cost',
            detail: effectiveDirectoryMatch.note,
          },
        ];

  const companyVerified = Boolean(
    effectiveDirectoryMatch.matched ||
      serverResult?.companyVerification?.status === 'passed' ||
      urlAnalysis.matchesUserOfficialUrl === true ||
      Boolean(serverResult?.companyVerification?.atsBacklinkVerified)
  );
  const dnsVerified = serverResult?.dnsResult?.status === 'passed';
  const appDestClean = Boolean(appDest && appDest.status === 'passed' && !appDest.unexpectedExternalRedirect);

  return {
    assessmentId: serverResult?.assessmentId ?? null,
    accessToken: serverResult?.accessToken ?? null,
    scanId: serverResult?.scanId ?? null,
    assessmentStatus: assessmentStatus ?? 'inconclusive',
    scanStatus: scanStatus ?? 'inconclusive',
    assessedAt: serverResult?.createdAt?.slice(0, 10) || new Date().toISOString().slice(0, 10),
    scannedAt: serverResult?.scannedAt,
    persistenceError,
    classification: verdictDecision.classification,
    riskLevelLabel: verdictDecision.riskLevelLabel,
    verificationConfidence: evidenceBreakdown.confidence,
    verdictExplanation: verdictDecision.explanation,
    accessibilityStatus,
    accessibilityRestricted,
    accessibilityNotice,
    companyName: effectiveDirectoryMatch.companyName || companyLabel,
    verifiedJobTitle: jobInsp?.jobTitle,
    verifiedJobId: jobInsp?.jobId || urlAnalysis.extractedJobId,
    userSubmittedJobTitle: userJobTitle,
    jobLocation: jobInsp?.location,
    employmentType: jobInsp?.employmentType,
    postingLifecycle: jobInsp?.postingLifecycle,
    opportunityType,
    submittedUrl: urlAnalysis.valid ? urlAnalysis.submittedUrl : answers.submittedUrl.trim(),
    normalizedHostname: urlAnalysis.normalizedHostname,
    publicSuffix: serverResult?.publicSuffix || urlAnalysis.publicSuffix,
    registrableDomain: serverResult?.registrableDomain || urlAnalysis.registrableDomain,
    finalDestinationUrl: serverResult?.finalUrl,
    redirectChain: serverResult?.redirectResult.redirectChain ?? [],
    finalApplicationUrl: appDest?.applyButtonUrl || appDest?.finalUrl || serverResult?.finalUrl,
    atsProvider: appDest?.atsName || effectiveDirectoryMatch.atsProvider || urlAnalysis.recognizedAtsName,
    rdapInfo: serverResult?.rdapInfo,
    cachedDomainHit: serverResult?.cachedDomainHit,
    questionnaireFindings,
    technicalChecks,
    passedChecks,
    failedOrWarningChecks,
    unavailableChecks,
    evidenceBreakdown,
    evidenceSummary: {
      positive: positiveReasons,
      warnings: warningReasons,
      critical: criticalReasons,
      unverified: unverifiedReasons,
      crossChecks,
    },
    evidenceSources,
    reasons,
    recommendations,
    verificationTiers: {
      directoryMatched: effectiveDirectoryMatch.matched,
      dnsVerified,
      companyVerified,
      jobPostingVerified: Boolean(jobInsp?.isActualJobPosting),
      applicationDestinationVerified: appDestClean,
      officialOpportunityConfirmed:
        jobInsp?.isActualJobPosting && companyVerified
          ? 'confirmed'
          : accessibilityStatus === 'not_found' || answers.listedOnOfficialSite === 'No'
          ? 'unconfirmed'
          : 'unavailable',
      urlReputationChecked: urlAnalysis.isTestMaliciousHost || serverResult?.reputationResult.status === 'failed'
        ? 'flagged'
        : serverResult?.reputationResult.status === 'passed'
        ? 'checked_clean'
        : 'unavailable',
      questionnaireEvidenceCount: questionnaireFindings.length,
    },
    directoryMatch: effectiveDirectoryMatch,
    serverVerified: Boolean(serverResult?.serverVerified),
  };
}
