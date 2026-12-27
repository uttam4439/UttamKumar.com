export type YesNoUnsure = 'Yes' | 'No' | 'Not sure';

export type CheckStatus = 'passed' | 'warning' | 'failed' | 'unavailable';

export type AssessmentStatus = 'pending' | 'completed' | 'failed' | 'inconclusive';

/**
 * Final four evidence-based verdicts for CareerGuard.
 */
export type EvidenceVerdictCategory =
  | 'VERIFIED LEGITIMATE'
  | 'LIKELY LEGITIMATE'
  | 'NEEDS MANUAL VERIFICATION'
  | 'SUSPICIOUS / POTENTIALLY UNSAFE';

export type RiskLevelLabel = 'Low' | 'Medium' | 'High' | 'Inconclusive';

export type VerificationConfidence = 'High' | 'Moderate' | 'Low';

/**
 * Granular Layer D website accessibility status so blocks/timeouts never falsely trigger suspicious verdicts.
 */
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

/**
 * Legacy classification strings kept for normalizing stored DB rows seamlessly.
 */
export type LegacyRiskClassification =
  | 'LEGITIMATE OPPORTUNITY'
  | 'NEEDS CAUTION'
  | 'HIGH RISK'
  | 'UNABLE TO VERIFY'
  | 'Lower Risk – Verified Source'
  | 'Caution – Needs Verification'
  | 'High Risk – Suspicious Activity';

export type RiskClassification = EvidenceVerdictCategory | LegacyRiskClassification;

export type ReportCategory =
  | 'phishing_impersonation'
  | 'upfront_payment_demand'
  | 'credential_harvesting'
  | 'broken_or_suspicious_redirect'
  | 'other';

export interface CareerGuardAnswers {
  // Stage 1: Company & Opportunity
  opportunityType?: string;
  companyName?: string;
  jobTitle?: string;
  discoverySource?: string;
  // Stage 2: Recruiter Verification
  contactChannel?: string;
  emailDomainMatchesOfficial?: 'Yes' | 'No' | "I don't know" | 'I was not contacted through email';
  listedOnOfficialSite?: 'Yes' | 'No' | "I couldn't find it" | "I haven't checked";
  // Stage 3: Hiring Process
  recruitmentProcess?: string;
  googleFormOnOfficialSite?: 'Yes' | 'No' | "I don't know";
  promisedGuaranteedOrHighSalary?: YesNoUnsure;
  pressuredImmediateAcceptance?: YesNoUnsure;
  // Stage 4: Payment & Personal Data Safety
  paymentRequested?: string;
  trainingFeeRequestedBy?: string;
  guaranteedJobAfterPaidTraining?: YesNoUnsure;
  paymentViaPersonalAccount?: 'Yes' | 'No' | 'Not applicable';
  requestedDocuments?: string[];
  sensitiveInfoBeforeVerification?: YesNoUnsure;
  additionalDetails?: string;
  // Final Step: URL Inputs
  submittedUrl: string;
  officialWebsiteUrl?: string;
}

export interface QuestionnaireFinding {
  id: string;
  category:
    | 'payment_demand'
    | 'sensitive_credentials'
    | 'unverified_recruiter'
    | 'guaranteed_offer'
    | 'unusual_process'
    | 'urgency_pressure'
    | 'paid_training_note';
  severity: 'high' | 'medium' | 'info';
  title: string;
  detail: string;
}

export interface TechnicalCheckItem {
  id: string;
  label: string;
  status: CheckStatus;
  detail: string;
}

export interface DirectoryMatchResult {
  matched: boolean;
  companyId?: string;
  companyName?: string;
  careersUrl?: string;
  lastVerified?: string;
  matchBasis?:
    | 'official_domain'
    | 'official_ats_portal'
    | 'recognized_ats_tenant'
    | 'official_website_backlink'
    | 'none';
  atsProvider?: string;
  note: string;
}

export interface EvidenceSourceItem {
  id: string;
  name: string;
  category: 'native' | 'directory' | 'community_feed' | 'free_api';
  status: CheckStatus;
  costTier: 'zero_cost';
  detail: string;
}

export interface DnsVerificationResult {
  status: CheckStatus;
  resolved: boolean;
  resolverUsed?: 'native_and_doh' | 'doh' | 'native' | 'blocked' | 'none';
  hasA: boolean;
  hasAAAA: boolean;
  hasMX: boolean;
  hasSPF: boolean;
  hasDMARC?: boolean;
  ipsCount: number;
  note: string;
}

export interface RdapInfoResult {
  status: CheckStatus;
  domain: string;
  registeredAt?: string;
  domainAgeDays?: number;
  registrar?: string;
  note: string;
}

export interface CompanyVerificationResult {
  status: CheckStatus;
  identifiedCompanyName?: string;
  matchedDirectoryCompanyId?: string;
  matchedDirectoryCompanyName?: string;
  matchedCareersUrl?: string;
  authorizedPlatform: boolean;
  platformName?: string;
  pageOrganizationName?: string;
  atsBacklinkVerified?: boolean;
  atsBacklinkSourceUrl?: string;
  matchesUserCompany?: boolean;
  note: string;
}

export interface JobPostingInspectionResult {
  status: CheckStatus;
  isActualJobPosting: boolean;
  isHomepageOrGenericPortal: boolean;
  postingLifecycle: 'active' | 'expired' | 'removed' | 'restricted_by_waf' | 'unconfirmed';
  jobTitle?: string;
  jobId?: string;
  companyName?: string;
  location?: string;
  employmentType?: string;
  descriptionPresent: boolean;
  structuredDataFound: boolean;
  matchesUserJobTitle?: boolean;
  suspiciousContentSignals: string[];
  note: string;
}

export interface ApplicationDestinationResult {
  status: CheckStatus;
  finalUrl: string;
  finalHostname: string;
  registrableDomain: string;
  applyButtonUrl?: string;
  applyDestinationHost?: string;
  isOfficialDomain: boolean;
  isRecognizedAts: boolean;
  atsName?: string;
  unexpectedExternalRedirect: boolean;
  wafProtected: boolean;
  note: string;
}

export interface UrlAnalysisSummary {
  valid: boolean;
  validationError?: string;
  submittedUrl: string;
  normalizedHostname: string;
  publicSuffix: string;
  registrableDomain: string;
  subdomain: string;
  isPrivateSuffixHosting: boolean;
  isIpLiteral: boolean;
  scheme: string;
  hasPunycode: boolean;
  hasUserinfo: boolean;
  hasUnusualParameters: boolean;
  isShortener: boolean;
  isThirdPartyForm: boolean;
  thirdPartyServiceName?: string;
  recognizedAtsName?: string;
  atsTenantSlug?: string;
  extractedJobId?: string;
  looksLikeJobDetailPath: boolean;
  looksLikeGenericHomepagePath: boolean;
  isTestMaliciousHost: boolean;
  lookalikeTarget?: string;
  suspiciousSubdomainReason?: string;
  officialUrlValid?: boolean;
  officialRegistrableDomain?: string;
  matchesUserOfficialUrl?: boolean;
  directoryMatch: DirectoryMatchResult;
}

export interface RedirectHop {
  url: string;
  hostname?: string;
  registrableDomain?: string;
  status: number;
}

export interface ServerVerificationResponse {
  assessmentId?: string | null;
  accessToken?: string | null;
  scanId?: string | null;
  assessmentStatus?: AssessmentStatus;
  scanStatus?: AssessmentStatus;
  serverClassification?: EvidenceVerdictCategory | LegacyRiskClassification;
  serverRiskLevel?: RiskLevelLabel;
  verificationConfidence?: VerificationConfidence;
  accessibilityStatus?: AccessibilityStatus;
  accessibilityRestricted?: boolean;
  accessibilityNote?: string;
  cachedDomainHit?: boolean;
  deduplicated?: boolean;
  createdAt?: string;
  scannedAt?: string;
  serverVerified: boolean;
  submittedUrl: string;
  normalizedHostname: string;
  publicSuffix?: string;
  finalUrl: string;
  finalHostname: string;
  registrableDomain: string;
  httpsAvailable: boolean;
  dnsResult?: DnsVerificationResult;
  rdapInfo?: RdapInfoResult;
  redirectResult: {
    status: CheckStatus;
    httpsAvailable: boolean;
    tlsValid?: boolean;
    finalUrl: string;
    finalHostname: string;
    httpStatus?: number;
    accessibilityStatus?: AccessibilityStatus;
    wafProtected?: boolean;
    captchaDetected?: boolean;
    redirectChain: RedirectHop[];
    shortenerDetected: boolean;
    thirdPartyFormDetected: boolean;
    chatRedirectDetected?: boolean;
    pageTitle?: string;
    note: string;
  };
  companyVerification?: CompanyVerificationResult;
  jobPostingInspection?: JobPostingInspectionResult;
  applicationDestination?: ApplicationDestinationResult;
  reputationResult: {
    status: 'passed' | 'failed' | 'unavailable';
    provider: string;
    threats: string[];
    note: string;
  };
  directoryMatch?: {
    matched: boolean;
    status: CheckStatus;
    companyId?: string;
    companyName?: string;
    careersUrl?: string;
    lastVerified?: string;
    matchBasis?: string;
    atsProvider?: string;
    note: string;
  };
  evidenceBreakdown?: EvidenceBreakdown;
  evidenceReasons?: string[];
  evidenceSources?: EvidenceSourceItem[];
  diagnostics?: {
    requestId: string;
    durationMs: number;
    deduplicated: boolean;
  };
}

export interface VerificationTierSummary {
  directoryMatched: boolean;
  dnsVerified: boolean;
  companyVerified: boolean;
  jobPostingVerified: boolean;
  applicationDestinationVerified: boolean;
  officialOpportunityConfirmed: 'confirmed' | 'unconfirmed' | 'unavailable';
  urlReputationChecked: 'checked_clean' | 'flagged' | 'unavailable';
  questionnaireEvidenceCount: number;
}

export interface CareerGuardAssessmentReport {
  assessmentId?: string | null;
  accessToken?: string | null;
  scanId?: string | null;
  assessmentStatus: AssessmentStatus;
  scanStatus: AssessmentStatus;
  assessedAt: string;
  scannedAt?: string;
  persistenceError?: string;
  classification: EvidenceVerdictCategory;
  riskLevelLabel: RiskLevelLabel;
  verificationConfidence: VerificationConfidence;
  verdictExplanation: string;
  accessibilityStatus: AccessibilityStatus;
  accessibilityRestricted: boolean;
  accessibilityNotice?: string;
  companyName: string;
  verifiedJobTitle?: string;
  verifiedJobId?: string;
  userSubmittedJobTitle?: string;
  jobLocation?: string;
  employmentType?: string;
  postingLifecycle?: 'active' | 'expired' | 'removed' | 'restricted_by_waf' | 'unconfirmed';
  opportunityType: string;
  submittedUrl: string;
  normalizedHostname: string;
  publicSuffix: string;
  registrableDomain: string;
  finalDestinationUrl?: string;
  redirectChain: RedirectHop[];
  finalApplicationUrl?: string;
  atsProvider?: string;
  rdapInfo?: RdapInfoResult;
  cachedDomainHit?: boolean;
  questionnaireFindings: QuestionnaireFinding[];
  technicalChecks: TechnicalCheckItem[];
  passedChecks: TechnicalCheckItem[];
  failedOrWarningChecks: TechnicalCheckItem[];
  unavailableChecks: TechnicalCheckItem[];
  evidenceBreakdown: EvidenceBreakdown;
  evidenceSummary: {
    positive: string[];
    warnings: string[];
    critical: string[];
    unverified: string[];
    crossChecks: string[];
  };
  evidenceSources: EvidenceSourceItem[];
  reasons: string[];
  recommendations: string[];
  verificationTiers: VerificationTierSummary;
  directoryMatch: DirectoryMatchResult;
  serverVerified: boolean;
}
