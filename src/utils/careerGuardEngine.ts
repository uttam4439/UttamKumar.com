import type { Company } from '../types/company';
import type {
  CareerGuardAnswers,
  CareerGuardAssessmentReport,
  QuestionnaireFinding,
  RiskClassification,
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

  // 1. Critical credentials (OTP, UPI PIN, Password, Card info)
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

  // 2. Payment and financial demands (with training-course nuance)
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

  // 3. Unverified recruiter identity & channels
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
      title: 'Role or recruiter could not be verified on the company official website',
      detail:
        'When an opening is absent from the official careers page, confirm its authenticity through official company support before proceeding.',
    });
  }

  // 4. Unusual recruitment process & pressure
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

  // 5. Premature sensitive identity/banking collection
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
  const companyLabel = answers.companyName?.trim() || 'Unspecified Organization';
  const opportunityType = answers.opportunityType?.trim() || 'Unspecified Opportunity';

  const urlAnalysis = analyzeOpportunityUrl(
    answers.submittedUrl,
    answers.officialWebsiteUrl,
    answers.companyName,
    directoryCompanies
  );

  const questionnaireFindings = evaluateQuestionnaireEvidence(answers);
  const technicalChecks: TechnicalCheckItem[] = [];

  // 1. URL Syntax & SSRF Normalization Check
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
      detail: `Valid ${urlAnalysis.scheme.replace(':', '').toUpperCase()} URL normalized to hostname "${urlAnalysis.normalizedHostname}" (registrable domain: "${urlAnalysis.registrableDomain}").`,
    });
  }

  // 2. Lookalike / Homograph / Subdomain Impersonation
  if (urlAnalysis.valid) {
    if (urlAnalysis.hasPunycode) {
      technicalChecks.push({
        id: 'punycode_check',
        label: 'Internationalized Domain (IDN) Spoofing',
        status: 'failed',
        detail: `Hostname "${urlAnalysis.normalizedHostname}" contains Punycode (xn--) characters, which can disguise lookalike characters.`,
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
        detail: `No obvious typosquatting, Punycode, or impersonating subdomain structure detected on "${urlAnalysis.registrableDomain}".`,
      });
    }
  }

  // 3. URL Shortener & Third-Party Forms + Unusual Query Params
  if (urlAnalysis.valid) {
    if (urlAnalysis.isShortener) {
      technicalChecks.push({
        id: 'url_shortener',
        label: 'URL Shortener Detection',
        status: 'warning',
        detail: `Uses a URL shortener (${urlAnalysis.normalizedHostname}), which hides the true destination domain until resolved.`,
      });
    }

    if (urlAnalysis.isThirdPartyForm) {
      technicalChecks.push({
        id: 'third_party_form',
        label: 'Third-Party Form Hosting',
        status: 'warning',
        detail: `Points to a third-party form (${urlAnalysis.thirdPartyServiceName || urlAnalysis.normalizedHostname}) instead of a corporate ATS or official company portal.`,
      });
    }

    if (urlAnalysis.hasUnusualParameters) {
      technicalChecks.push({
        id: 'unusual_params',
        label: 'Query Parameter Inspection',
        status: 'warning',
        detail: 'URL contains unusual redirect, token, or payment-related query parameters that warrant extra caution.',
      });
    }
  }

  // 4. Opportunity Finder Directory & User Official Website Comparison
  if (urlAnalysis.valid) {
    if (urlAnalysis.directoryMatch.matched) {
      technicalChecks.push({
        id: 'directory_match',
        label: 'Opportunity Finder Directory Comparison',
        status: 'passed',
        detail: urlAnalysis.directoryMatch.note,
      });
    } else {
      const isMismatchWithNamedCompany =
        Boolean(urlAnalysis.directoryMatch.companyId) && !urlAnalysis.isThirdPartyForm;
      technicalChecks.push({
        id: 'directory_match',
        label: 'Opportunity Finder Directory Comparison',
        status: isMismatchWithNamedCompany ? 'failed' : 'warning',
        detail: urlAnalysis.directoryMatch.note,
      });
    }

    if (answers.officialWebsiteUrl && answers.officialWebsiteUrl.trim()) {
      if (urlAnalysis.officialUrlValid === false) {
        technicalChecks.push({
          id: 'official_site_compare',
          label: 'Provided Official Website Comparison',
          status: 'warning',
          detail: 'The optional official company URL provided could not be parsed cleanly.',
        });
      } else if (urlAnalysis.matchesUserOfficialUrl === false) {
        technicalChecks.push({
          id: 'official_site_compare',
          label: 'Provided Official Website Comparison',
          status: 'failed',
          detail: `Submitted domain "${urlAnalysis.registrableDomain}" does not match the official website domain "${urlAnalysis.officialRegistrableDomain}" you entered.`,
        });
      } else if (urlAnalysis.matchesUserOfficialUrl === true) {
        technicalChecks.push({
          id: 'official_site_compare',
          label: 'Provided Official Website Comparison',
          status: 'passed',
          detail: `Submitted domain matches the official website domain "${urlAnalysis.officialRegistrableDomain}" you provided.`,
        });
      }
    }
  }

  // 5. HTTPS Check (Never claim URL is safe solely because HTTPS exists)
  if (urlAnalysis.valid) {
    const httpsActive = serverResult ? serverResult.httpsAvailable : urlAnalysis.scheme === 'https:';
    technicalChecks.push({
      id: 'https_check',
      label: 'HTTPS Transport Check',
      status: httpsActive ? 'passed' : 'warning',
      detail: httpsActive
        ? 'Uses HTTPS encryption (note: HTTPS alone only encrypts transport and does not prove an employer or offer is legitimate).'
        : urlAnalysis.scheme === 'http:'
        ? 'Uses unencrypted HTTP instead of HTTPS. Avoid submitting personal data on unencrypted pages.'
        : 'Submitted URL uses HTTPS syntax, but live TLS/HTTPS reachability could not be verified.',
    });
  }

  // 6. Server-Side Redirect Destination Inspection
  if (serverResult?.serverVerified) {
    technicalChecks.push({
      id: 'redirect_check',
      label: 'Server-Side Redirect Chain Inspection',
      status: serverResult.redirectResult.status,
      detail: serverResult.redirectResult.note,
    });
  } else {
    technicalChecks.push({
      id: 'redirect_check',
      label: 'Server-Side Redirect Chain Inspection',
      status: 'unavailable',
      detail:
        'Live server-side redirect inspection unavailable (verification endpoint offline or not configured). Shorteners and redirects could not be expanded safely.',
    });
  }

  // 7. Server-Side Known Malicious URL / Threat Intelligence Lookup
  if (urlAnalysis.isTestMaliciousHost) {
    technicalChecks.push({
      id: 'reputation_check',
      label: 'Threat Intelligence & Malicious URL Database',
      status: 'failed',
      detail: `Domain "${urlAnalysis.normalizedHostname}" matched a controlled safe-browsing security test indicator.`,
    });
  } else if (serverResult?.serverVerified) {
    technicalChecks.push({
      id: 'reputation_check',
      label: 'Threat Intelligence & Malicious URL Database',
      status: serverResult.reputationResult.status,
      detail: serverResult.reputationResult.note,
    });
  } else {
    technicalChecks.push({
      id: 'reputation_check',
      label: 'Threat Intelligence & Malicious URL Database',
      status: 'unavailable',
      detail:
        'Live threat-intelligence lookup unavailable (requires server-side API verification). Unknown URLs are never assumed safe.',
    });
  }

  // 8. Independent Official Job Posting Confirmation
  const officialPostingConfirmed =
    answers.listedOnOfficialSite === 'Yes' && urlAnalysis.directoryMatch.matched
      ? 'confirmed'
      : answers.listedOnOfficialSite === 'No' || answers.listedOnOfficialSite === "I couldn't find it"
      ? 'unconfirmed'
      : 'unavailable';

  technicalChecks.push({
    id: 'official_posting_confirmation',
    label: 'Official Opportunity Posting Verification',
    status:
      officialPostingConfirmed === 'confirmed'
        ? 'passed'
        : officialPostingConfirmed === 'unconfirmed'
        ? 'warning'
        : 'unavailable',
    detail:
      officialPostingConfirmed === 'confirmed'
        ? `Domain matches our directory AND you confirmed finding this listing on ${companyLabel}'s official portal.`
        : officialPostingConfirmed === 'unconfirmed'
        ? 'This specific job or internship has not been confirmed on the company’s official careers website.'
        : 'Specific job-posting verification against a live company ATS index is unavailable automatically—confirm on the employer portal directly.',
  });

  // Separate passed, failed/warning, and unavailable checks
  const passedChecks = technicalChecks.filter((c) => c.status === 'passed');
  const failedOrWarningChecks = technicalChecks.filter((c) => c.status === 'failed' || c.status === 'warning');
  const unavailableChecks = technicalChecks.filter((c) => c.status === 'unavailable');

  // --- Transparent Multi-Signal Risk Classification ---
  const highQuestionnaireCount = questionnaireFindings.filter((f) => f.severity === 'high').length;
  const mediumQuestionnaireCount = questionnaireFindings.filter((f) => f.severity === 'medium').length;
  const hasFailedTech = technicalChecks.some((c) => c.status === 'failed');
  const hasMaliciousOrImpersonation =
    urlAnalysis.isTestMaliciousHost ||
    urlAnalysis.hasPunycode ||
    Boolean(urlAnalysis.lookalikeTarget) ||
    serverResult?.reputationResult.status === 'failed' ||
    serverResult?.redirectResult.status === 'failed';
  const hasDomainMismatchWithKnownCompany =
    Boolean(urlAnalysis.directoryMatch.companyId && !urlAnalysis.directoryMatch.matched) ||
    urlAnalysis.matchesUserOfficialUrl === false;
  const hasCriticalCredentialDemand = questionnaireFindings.some((f) => f.id === 'critical_credentials');
  const hasScamPaymentDemand = questionnaireFindings.some(
    (f) => f.id === 'upfront_payment_demand' || f.id === 'paid_training_job_promise' || f.id === 'personal_payment_channel'
  );

  let classification: RiskClassification = 'Caution – Needs Verification';

  if (
    hasMaliciousOrImpersonation ||
    hasCriticalCredentialDemand ||
    (hasScamPaymentDemand && (highQuestionnaireCount >= 1 || mediumQuestionnaireCount >= 1 || hasDomainMismatchWithKnownCompany || !urlAnalysis.directoryMatch.matched)) ||
    highQuestionnaireCount >= 2 ||
    (hasFailedTech && (highQuestionnaireCount >= 1 || mediumQuestionnaireCount >= 1))
  ) {
    classification = 'High Risk – Suspicious Activity';
  } else if (
    urlAnalysis.valid &&
    urlAnalysis.scheme === 'https:' &&
    urlAnalysis.directoryMatch.matched &&
    answers.listedOnOfficialSite === 'Yes' &&
    answers.emailDomainMatchesOfficial !== 'No' &&
    !urlAnalysis.isShortener &&
    !urlAnalysis.isThirdPartyForm &&
    !hasFailedTech &&
    highQuestionnaireCount === 0 &&
    mediumQuestionnaireCount === 0 &&
    serverResult?.serverVerified &&
    serverResult.reputationResult.status === 'passed' &&
    serverResult.redirectResult.status === 'passed'
  ) {
    classification = 'Lower Risk – Verified Source';
  }

  // Construct clear human-readable reasons
  const reasons: string[] = [];
  for (const f of questionnaireFindings) {
    reasons.push(f.title + '.');
  }
  for (const c of failedOrWarningChecks) {
    reasons.push(c.detail);
  }
  if (classification === 'Caution – Needs Verification' && unavailableChecks.length > 0) {
    reasons.push(
      'One or more live server checks (redirect expansion or threat-intelligence lookup) could not be completed, so the source cannot be verified as Lower Risk.'
    );
  }
  if (classification === 'Lower Risk – Verified Source' && reasons.length === 0) {
    reasons.push(
      `The submitted domain matches ${urlAnalysis.directoryMatch.companyName || companyLabel} in Opportunity Finder's verified directory, passed live server redirect and reputation checks, and showed no suspicious questionnaire warning signs.`
    );
  }

  // Tailored & actionable next steps
  const recommendations: string[] = [
    'Never pay registration fees, security deposits, onboarding charges, or training fees tied to job placement without independent official verification.',
    'Contact the employer directly using official email addresses or career pages found on their verified corporate website—not phone numbers or links sent in unsolicited messages.',
    'Never share OTPs, UPI PINs, passwords, or bank/card credentials with any recruiter or form.',
    'Confirm the specific job opening exists on the official company career portal before submitting resumes or identity documents.',
  ];

  if (classification === 'High Risk – Suspicious Activity') {
    recommendations.push(
      'If you have already shared financial details or transferred money, contact your bank immediately and report cyber financial fraud via cybercrime.gov.in (Helpline 1930 in India) or your national cybercrime portal.'
    );
  }

  let assessmentStatus = serverResult?.assessmentStatus;
  let scanStatus = serverResult?.scanStatus;

  if (!serverResult || !serverResult.serverVerified) {
    scanStatus = urlAnalysis.valid ? 'inconclusive' : 'failed';
    assessmentStatus = urlAnalysis.valid ? 'inconclusive' : 'failed';
  }

  return {
    assessmentId: serverResult?.assessmentId ?? null,
    accessToken: serverResult?.accessToken ?? null,
    scanId: serverResult?.scanId ?? null,
    assessmentStatus: assessmentStatus ?? 'inconclusive',
    scanStatus: scanStatus ?? 'inconclusive',
    assessedAt: serverResult?.createdAt?.slice(0, 10) || new Date().toISOString().slice(0, 10),
    scannedAt: serverResult?.scannedAt,
    persistenceError,
    classification:
      serverResult?.serverRiskLevel && classification === 'Lower Risk – Verified Source' && serverResult.scanStatus !== 'completed'
        ? serverResult.serverRiskLevel
        : classification,
    companyName: companyLabel,
    opportunityType,
    submittedUrl: urlAnalysis.valid ? urlAnalysis.submittedUrl : answers.submittedUrl.trim(),
    normalizedHostname: urlAnalysis.normalizedHostname,
    registrableDomain: urlAnalysis.registrableDomain,
    finalDestinationUrl: serverResult?.finalUrl,
    questionnaireFindings,
    technicalChecks,
    passedChecks,
    failedOrWarningChecks,
    unavailableChecks,
    reasons,
    recommendations,
    verificationTiers: {
      directoryMatched: urlAnalysis.directoryMatch.matched,
      officialOpportunityConfirmed: officialPostingConfirmed,
      urlReputationChecked: urlAnalysis.isTestMaliciousHost || serverResult?.reputationResult.status === 'failed'
        ? 'flagged'
        : serverResult?.serverVerified && serverResult.reputationResult.status === 'passed'
        ? 'checked_clean'
        : 'unavailable',
      questionnaireEvidenceCount: questionnaireFindings.length,
    },
    directoryMatch: urlAnalysis.directoryMatch,
    serverVerified: Boolean(serverResult?.serverVerified),
  };
}
