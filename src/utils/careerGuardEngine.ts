import type { Company } from '../types/company';
import type {
  CareerGuardAnswers,
  CareerGuardAssessmentReport,
  EvidenceSourceItem,
  EvidenceVerdictCategory,
  QuestionnaireFinding,
  RiskLevelLabel,
  ServerVerificationResponse,
  TechnicalCheckItem,
} from '../types/careerGuard';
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
          'Paid courses exist legitimately, so this is not automatically a scam—but verify the provider independently, read refund terms carefully, and ensure fees are not disguised as job placement charges.',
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
        'Scammers frequently move targets onto WhatsApp or Telegram where messages cannot be verified against a corporate domain.',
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
      title: 'Role or recruiter could not be confirmed by candidate on official website',
      detail:
        'When an opening was not spotted manually, confirm through independent job-page verification below.',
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

  // Use server-discovered directory match if local directory didn't have the final redirected domain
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
              | undefined) ?? 'official_domain',
          atsProvider: serverResult.directoryMatch.atsProvider,
          note: serverResult.directoryMatch.note,
        }
      : urlAnalysis.directoryMatch;

  const companyLabel =
    answers.companyName?.trim() ||
    serverResult?.companyVerification?.identifiedCompanyName ||
    effectiveDirectoryMatch.companyName ||
    'Unspecified Organization';
  const opportunityType = answers.opportunityType?.trim() || 'Unspecified Opportunity';
  const userJobTitle = answers.jobTitle?.trim() || undefined;

  const questionnaireFindings = evaluateQuestionnaireEvidence(answers);
  const technicalChecks: TechnicalCheckItem[] = [];

  // 1. URL Syntax & SSRF Normalization
  if (!urlAnalysis.valid) {
    technicalChecks.push({
      id: 'url_syntax',
      label: 'URL Syntax & Protocol Safety',
      status: 'failed',
      detail: urlAnalysis.validationError || 'Submitted URL failed syntax or SSRF validation.',
    });
  } else {
    technicalChecks.push({
      id: 'url_syntax',
      label: 'URL Syntax & Protocol Safety',
      status: 'passed',
      detail: `Valid ${urlAnalysis.scheme.replace(':', '').toUpperCase()} URL normalized to "${urlAnalysis.normalizedHostname}" (root domain: "${serverResult?.registrableDomain || urlAnalysis.registrableDomain}").`,
    });
  }

  // 2. DNS Verification (Server-side)
  if (urlAnalysis.valid) {
    if (serverResult?.dnsResult) {
      technicalChecks.push({
        id: 'dns_check',
        label: 'Domain DNS & Routing Verification',
        status: serverResult.dnsResult.status,
        detail: serverResult.dnsResult.note,
      });
    } else {
      technicalChecks.push({
        id: 'dns_check',
        label: 'Domain DNS & Routing Verification',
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
        detail: `No typosquatting, Punycode, or impersonating subdomain structure detected on "${urlAnalysis.registrableDomain}".`,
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
        detail: `Uses a URL shortener (${urlAnalysis.normalizedHostname}), hiding the destination until resolved.`,
      });
    }
    if (urlAnalysis.isThirdPartyForm || serverResult?.redirectResult.thirdPartyFormDetected) {
      technicalChecks.push({
        id: 'third_party_form',
        label: 'Third-Party Form Hosting',
        status: 'warning',
        detail: `Points to a third-party form (${urlAnalysis.thirdPartyServiceName || urlAnalysis.normalizedHostname}) rather than a corporate careers portal or ATS.`,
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

  // 5. Company Identity & Official Portal Verification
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
      } else if (urlAnalysis.matchesUserOfficialUrl === false) {
        technicalChecks.push({
          id: 'official_site_compare',
          label: 'Provided Official Website Comparison',
          status: 'failed',
          detail: `Submitted domain "${urlAnalysis.registrableDomain}" does not match the official website domain "${urlAnalysis.officialRegistrableDomain}" you provided.`,
        });
      } else if (urlAnalysis.matchesUserOfficialUrl === true) {
        technicalChecks.push({
          id: 'official_site_compare',
          label: 'Provided Official Website Comparison',
          status: 'passed',
          detail: `Submitted domain matches the official website domain "${urlAnalysis.officialRegistrableDomain}" you entered.`,
        });
      }
    }
  }

  // 6. HTTPS Connectivity
  if (urlAnalysis.valid) {
    const httpsActive = serverResult ? serverResult.httpsAvailable : urlAnalysis.scheme === 'https:';
    technicalChecks.push({
      id: 'https_check',
      label: 'HTTPS & TLS Transport',
      status: httpsActive ? 'passed' : 'warning',
      detail: httpsActive
        ? 'Uses HTTPS encryption (note: HTTPS encrypts transport; employer identity and job evidence are verified separately).'
        : 'Uses unencrypted HTTP instead of HTTPS. Avoid submitting personal information.',
    });
  }

  // 7. Redirect Inspection
  if (serverResult?.serverVerified) {
    technicalChecks.push({
      id: 'redirect_check',
      label: 'Server-Side Redirect & Reachability',
      status: serverResult.redirectResult.status,
      detail: serverResult.redirectResult.note,
    });
  } else {
    technicalChecks.push({
      id: 'redirect_check',
      label: 'Server-Side Redirect & Reachability',
      status: 'unavailable',
      detail: 'Live server-side redirect inspection unavailable (endpoint offline or timed out).',
    });
  }

  // 8. Actual Job Posting Inspection
  const jobInsp = serverResult?.jobPostingInspection;
  if (urlAnalysis.valid) {
    if (jobInsp) {
      technicalChecks.push({
        id: 'official_posting_confirmation',
        label: 'Job Posting Content & Status Verification',
        status: jobInsp.status,
        detail: jobInsp.note,
      });
    } else if (urlAnalysis.looksLikeGenericHomepagePath) {
      technicalChecks.push({
        id: 'official_posting_confirmation',
        label: 'Job Posting Content & Status Verification',
        status: 'warning',
        detail: 'URL path appears to be a generic careers hub or company homepage rather than a specific job listing.',
      });
    } else {
      technicalChecks.push({
        id: 'official_posting_confirmation',
        label: 'Job Posting Content & Status Verification',
        status: 'unavailable',
        detail: 'Live job-posting HTML inspection could not be performed offline.',
      });
    }
  }

  // 9. Application Destination Verification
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
        detail: 'Live application destination verification requires server-side inspection.',
      });
    }
  }

  // 10. Threat Intelligence Lookup (optional signal; never overrides positive evidence when unavailable)
  if (urlAnalysis.isTestMaliciousHost) {
    technicalChecks.push({
      id: 'reputation_check',
      label: 'Threat Intelligence Database',
      status: 'failed',
      detail: `Domain "${urlAnalysis.normalizedHostname}" matched a controlled safe-browsing security test indicator.`,
    });
  } else if (serverResult?.serverVerified) {
    technicalChecks.push({
      id: 'reputation_check',
      label: 'Threat Intelligence Database',
      status: serverResult.reputationResult.status,
      detail: serverResult.reputationResult.note,
    });
  } else {
    technicalChecks.push({
      id: 'reputation_check',
      label: 'Threat Intelligence Database',
      status: 'unavailable',
      detail: 'Live threat-intelligence lookup unavailable offline.',
    });
  }

  const passedChecks = technicalChecks.filter((c) => c.status === 'passed');
  const failedOrWarningChecks = technicalChecks.filter((c) => c.status === 'failed' || c.status === 'warning');
  const unavailableChecks = technicalChecks.filter((c) => c.status === 'unavailable');

  // --- Cross-Check User Answers vs Independent Technical Evidence ---
  const crossChecks: string[] = [];
  if (answers.companyName?.trim()) {
    if (serverResult?.companyVerification?.matchesUserCompany === true) {
      crossChecks.push(
        `Company cross-check passed: "${answers.companyName.trim()}" matches verified employer identity (${serverResult.companyVerification.identifiedCompanyName || companyLabel}).`
      );
    } else if (serverResult?.companyVerification?.matchesUserCompany === false) {
      crossChecks.push(
        `Company mismatch: you entered "${answers.companyName.trim()}", whereas the verified domain belongs to "${serverResult.companyVerification.matchedDirectoryCompanyName || serverResult.companyVerification.identifiedCompanyName}".`
      );
    } else if (effectiveDirectoryMatch.matched) {
      crossChecks.push(`Company identity confirmed against official directory (${effectiveDirectoryMatch.companyName}).`);
    } else {
      crossChecks.push(`Company "${answers.companyName.trim()}" could not be independently matched to a curated corporate domain.`);
    }
  }

  if (userJobTitle) {
    if (jobInsp?.matchesUserJobTitle === true) {
      crossChecks.push(`Job title cross-check passed: page lists "${jobInsp.jobTitle}".`);
    } else if (jobInsp?.matchesUserJobTitle === false) {
      crossChecks.push(`Job title mismatch: you entered "${userJobTitle}", whereas page shows "${jobInsp.jobTitle}".`);
    } else {
      crossChecks.push(`Submitted role "${userJobTitle}" could not be parsed from live HTML (page may be JavaScript-rendered or WAF-protected).`);
    }
  }

  if (answers.paymentRequested === 'No payment requested') {
    if (jobInsp && jobInsp.suspiciousContentSignals.length > 0) {
      crossChecks.push('Payment contradiction: although no fee was reported in questions, payment/credential terms appeared on the inspected page.');
    } else {
      crossChecks.push('No payment demand reported in questionnaire or detected during page text inspection.');
    }
  }

  // --- Evidence-Based 5-Category Verdict Classification ---
  const highQ = questionnaireFindings.filter((f) => f.severity === 'high').length;
  const mediumQ = questionnaireFindings.filter((f) => f.severity === 'medium').length;
  const hasFailedTech = technicalChecks.some((c) => c.status === 'failed');
  const hasMaliciousOrImpersonation =
    urlAnalysis.isTestMaliciousHost ||
    urlAnalysis.hasPunycode ||
    Boolean(urlAnalysis.lookalikeTarget) ||
    serverResult?.reputationResult.status === 'failed' ||
    serverResult?.redirectResult.status === 'failed' ||
    serverResult?.dnsResult?.status === 'failed' ||
    Boolean(jobInsp?.suspiciousContentSignals.length);

  const hasCompanyMismatch =
    serverResult?.companyVerification?.matchesUserCompany === false ||
    Boolean(effectiveDirectoryMatch.companyId && !effectiveDirectoryMatch.matched) ||
    urlAnalysis.matchesUserOfficialUrl === false;

  const hasCriticalCreds = questionnaireFindings.some((f) => f.id === 'critical_credentials');
  const hasScamPayment = questionnaireFindings.some(
    (f) => f.id === 'upfront_payment_demand' || f.id === 'paid_training_job_promise' || f.id === 'personal_payment_channel'
  );

  const companyVerified = Boolean(
    effectiveDirectoryMatch.matched ||
      serverResult?.companyVerification?.status === 'passed' ||
      urlAnalysis.matchesUserOfficialUrl === true
  );
  const dnsPassed = serverResult ? serverResult.dnsResult?.status === 'passed' : false;
  const httpsPassed = serverResult ? serverResult.httpsAvailable : urlAnalysis.scheme === 'https:';
  const isHomepageOrGeneric = Boolean(
    jobInsp?.isHomepageOrGenericPortal ?? (urlAnalysis.looksLikeGenericHomepagePath && !jobInsp?.isActualJobPosting)
  );
  const isExpiredOrRemoved = jobInsp?.postingLifecycle === 'expired' || jobInsp?.postingLifecycle === 'removed';
  const appDestClean = appDest
    ? appDest.status === 'passed' && !appDest.unexpectedExternalRedirect
    : false;
  const redirectUnexpected = Boolean(appDest?.unexpectedExternalRedirect);

  // Exclude manual "I couldn't find it" caution if backend independently confirmed actual active job listing on official domain
  const effectiveMediumWarnings = questionnaireFindings.filter((f) => {
    if (f.severity !== 'medium') return false;
    if (f.id === 'missing_on_official_site' && jobInsp?.isActualJobPosting && companyVerified) return false;
    return true;
  }).length;

  let classification: EvidenceVerdictCategory = 'NEEDS CAUTION';
  let riskLevelLabel: RiskLevelLabel = 'Medium';

  if (
    hasMaliciousOrImpersonation ||
    hasCriticalCreds ||
    (hasScamPayment && (highQ >= 1 || mediumQ >= 1 || hasCompanyMismatch || !companyVerified)) ||
    highQ >= 2 ||
    (hasFailedTech && (companyVerified === false || highQ >= 1 || mediumQ >= 1 || hasCompanyMismatch))
  ) {
    classification = 'HIGH RISK';
    riskLevelLabel = 'High';
  } else if (
    !urlAnalysis.valid ||
    (!serverResult?.serverVerified && highQ === 0 && !urlAnalysis.isThirdPartyForm && !urlAnalysis.isShortener)
  ) {
    classification = 'UNABLE TO VERIFY';
    riskLevelLabel = 'Inconclusive';
  } else if (
    serverResult?.serverVerified &&
    serverResult.dnsResult?.resolved === false &&
    !companyVerified
  ) {
    classification = 'UNABLE TO VERIFY';
    riskLevelLabel = 'Inconclusive';
  } else if (
    serverResult?.serverVerified &&
    companyVerified &&
    dnsPassed &&
    httpsPassed &&
    jobInsp?.isActualJobPosting &&
    appDestClean &&
    !redirectUnexpected &&
    highQ === 0 &&
    effectiveMediumWarnings === 0 &&
    !hasFailedTech &&
    jobInsp.matchesUserJobTitle !== false &&
    answers.emailDomainMatchesOfficial !== 'No' &&
    answers.listedOnOfficialSite !== 'No'
  ) {
    classification = 'LEGITIMATE OPPORTUNITY';
    riskLevelLabel = 'Low';
  } else if (
    serverResult?.serverVerified &&
    companyVerified &&
    dnsPassed &&
    httpsPassed &&
    !isHomepageOrGeneric &&
    !isExpiredOrRemoved &&
    !redirectUnexpected &&
    highQ === 0 &&
    effectiveMediumWarnings === 0 &&
    !hasFailedTech &&
    jobInsp?.matchesUserJobTitle !== false &&
    answers.emailDomainMatchesOfficial !== 'No' &&
    answers.listedOnOfficialSite !== 'No' &&
    urlAnalysis.looksLikeJobDetailPath &&
    (Boolean(serverResult.redirectResult.wafProtected) || jobInsp?.postingLifecycle === 'unconfirmed')
  ) {
    classification = 'LIKELY LEGITIMATE';
    riskLevelLabel = 'Low';
  } else {
    classification = 'NEEDS CAUTION';
    riskLevelLabel = 'Medium';
  }

  // Group reasons for clear Evidence breakdown UI
  const positiveReasons = passedChecks.map((c) => c.detail);
  const criticalReasons: string[] = [
    ...questionnaireFindings.filter((f) => f.severity === 'high').map((f) => f.title),
    ...technicalChecks.filter((c) => c.status === 'failed').map((c) => c.detail),
    ...(jobInsp?.suspiciousContentSignals ?? []),
  ];
  const warningReasons: string[] = [
    ...questionnaireFindings.filter((f) => f.severity === 'medium').map((f) => f.title),
    ...technicalChecks.filter((c) => c.status === 'warning').map((c) => c.detail),
  ];
  const unverifiedReasons: string[] = unavailableChecks.map((c) => c.detail);

  const reasons: string[] = [];
  if (classification === 'LEGITIMATE OPPORTUNITY') {
    reasons.push(
      `Company identity (${effectiveDirectoryMatch.companyName || companyLabel}), active job listing${jobInsp?.jobTitle ? ` ("${jobInsp.jobTitle}")` : ''}, DNS, HTTPS, and application destination all verified cleanly.`
    );
  } else if (classification === 'LIKELY LEGITIMATE') {
    reasons.push(
      `Verified official employer domain/ATS (${effectiveDirectoryMatch.companyName || companyLabel}), DNS, and HTTPS transport with no warning signs; some job-page HTML details could not be parsed automatically.`
    );
  } else {
    reasons.push(...criticalReasons, ...warningReasons);
    if (reasons.length === 0 && unverifiedReasons.length > 0) {
      reasons.push(...unverifiedReasons);
    }
  }

  const recommendations: string[] = [
    'Never pay registration fees, security deposits, onboarding charges, or training fees tied to job placement.',
    'Confirm official recruiter communications come from verified company email domains rather than personal webmail or chat apps.',
    'Never share OTPs, UPI PINs, passwords, or bank/card credentials during an application process.',
  ];

  if (isHomepageOrGeneric) {
    recommendations.unshift(
      'Paste the direct URL of the specific job opening rather than a company homepage so CareerGuard can verify the job listing itself.'
    );
  } else if (isExpiredOrRemoved) {
    recommendations.unshift(
      'This listing appears expired or removed. Check the employer’s active careers portal directly before continuing.'
    );
  } else if (classification === 'HIGH RISK') {
    recommendations.push(
      'If you have already shared financial details or transferred money, contact your bank immediately and report cyber fraud via cybercrime.gov.in (Helpline 1930 in India) or your national cybercrime portal.'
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
            name: 'Local URL Syntax & Lookalike Inspector',
            category: 'native',
            status: urlAnalysis.valid && !urlAnalysis.hasPunycode && !urlAnalysis.lookalikeTarget ? 'passed' : 'failed',
            costTier: 'zero_cost',
            detail: 'Client-side URL syntax, private-IP blocking, and homograph check.',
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

  return {
    assessmentId: serverResult?.assessmentId ?? null,
    accessToken: serverResult?.accessToken ?? null,
    scanId: serverResult?.scanId ?? null,
    assessmentStatus: assessmentStatus ?? 'inconclusive',
    scanStatus: scanStatus ?? 'inconclusive',
    assessedAt: serverResult?.createdAt?.slice(0, 10) || new Date().toISOString().slice(0, 10),
    scannedAt: serverResult?.scannedAt,
    persistenceError,
    classification,
    riskLevelLabel,
    companyName: effectiveDirectoryMatch.companyName || companyLabel,
    verifiedJobTitle: jobInsp?.jobTitle,
    userSubmittedJobTitle: userJobTitle,
    jobLocation: jobInsp?.location,
    employmentType: jobInsp?.employmentType,
    postingLifecycle: jobInsp?.postingLifecycle,
    opportunityType,
    submittedUrl: urlAnalysis.valid ? urlAnalysis.submittedUrl : answers.submittedUrl.trim(),
    normalizedHostname: urlAnalysis.normalizedHostname,
    registrableDomain: serverResult?.registrableDomain || urlAnalysis.registrableDomain,
    finalDestinationUrl: serverResult?.finalUrl,
    finalApplicationUrl: appDest?.applyButtonUrl || appDest?.finalUrl || serverResult?.finalUrl,
    atsProvider: appDest?.atsName || effectiveDirectoryMatch.atsProvider || urlAnalysis.recognizedAtsName,
    cachedDomainHit: serverResult?.cachedDomainHit,
    questionnaireFindings,
    technicalChecks,
    passedChecks,
    failedOrWarningChecks,
    unavailableChecks,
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
      dnsVerified: dnsPassed,
      companyVerified,
      jobPostingVerified: Boolean(jobInsp?.isActualJobPosting),
      applicationDestinationVerified: appDestClean,
      officialOpportunityConfirmed:
        jobInsp?.isActualJobPosting && companyVerified
          ? 'confirmed'
          : isHomepageOrGeneric || isExpiredOrRemoved || answers.listedOnOfficialSite === 'No'
          ? 'unconfirmed'
          : 'unavailable',
      urlReputationChecked:
        urlAnalysis.isTestMaliciousHost || serverResult?.reputationResult.status === 'failed'
          ? 'flagged'
          : serverResult?.serverVerified && serverResult.reputationResult.status === 'passed'
          ? 'checked_clean'
          : 'unavailable',
      questionnaireEvidenceCount: questionnaireFindings.length,
    },
    directoryMatch: effectiveDirectoryMatch,
    serverVerified: Boolean(serverResult?.serverVerified),
  };
}
