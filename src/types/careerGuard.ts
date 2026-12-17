export type YesNoUnsure = 'Yes' | 'No' | 'Not sure';

export type CheckStatus = 'passed' | 'warning' | 'failed' | 'unavailable';

export type AssessmentStatus = 'pending' | 'completed' | 'failed' | 'inconclusive';

export type EvidenceVerdictCategory =
  | 'LEGITIMATE OPPORTUNITY'
  | 'LIKELY LEGITIMATE'
  | 'NEEDS CAUTION'
  | 'HIGH RISK'
  | 'UNABLE TO VERIFY';

export type RiskLevelLabel = 'Low' | 'Medium' | 'High' | 'Inconclusive';

/**
 * Legacy classification strings kept as a compatible subset so stored records and older callers normalize cleanly.
 */
export type LegacyRiskClassification =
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
  // Step 1: Opportunity Information
  opportunityType?: string;
  companyName?: string;
  jobTitle?: string;
  discoverySource?: string;
  // Step 2: Recruiter Verification
  contactChannel?: string;
  emailDomainMatchesOfficial?: 'Yes' | 'No' | "I don't know" | 'I was not contacted through email';
  listedOnOfficialSite?: 'Yes' | 'No' | "I couldn't find it" | "I haven't checked";
  // Step 3: Recruitment Process
  recruitmentProcess?: string;
  googleFormOnOfficialSite?: 'Yes' | 'No' | "I don't know";
  promisedGuaranteedOrHighSalary?: YesNoUnsure;
  pressuredImmediateAcceptance?: YesNoUnsure;
  // Step 4: Payment and Financial Requests
  paymentRequested?: string;
  trainingFeeRequestedBy?: string;
  guaranteedJobAfterPaidTraining?: YesNoUnsure;
  paymentViaPersonalAccount?: 'Yes' | 'No' | 'Not applicable';
  // Step 5: Personal Information and Documents
  requestedDocuments?: string[];
  sensitiveInfoBeforeVerification?: YesNoUnsure;
  // Step 6: Additional Details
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
  matchBasis?: 'official_domain' | 'official_ats_portal' | 'recognized_ats_tenant' | 'none';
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
  hasA: boolean;
  hasAAAA: boolean;
  hasMX: boolean;
  hasSPF: boolean;
  hasDMARC?: boolean;
  ipsCount: number;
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
  matchesUserCompany?: boolean;
  note: string;
}

export interface JobPostingInspectionResult {
  status: CheckStatus;
  isActualJobPosting: boolean;
  isHomepageOrGenericPortal: boolean;
  postingLifecycle: 'active' | 'expired' | 'removed' | 'restricted_by_waf' | 'unconfirmed';
  jobTitle?: string;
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
  registrableDomain: string;
  scheme: string;
  hasPunycode: boolean;
  hasUserinfo: boolean;
  hasUnusualParameters: boolean;
  isShortener: boolean;
  isThirdPartyForm: boolean;
  thirdPartyServiceName?: string;
  recognizedAtsName?: string;
  atsTenantSlug?: string;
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

export interface ServerVerificationResponse {
  assessmentId?: string | null;
  accessToken?: string | null;
  scanId?: string | null;
  assessmentStatus?: AssessmentStatus;
  scanStatus?: AssessmentStatus;
  serverClassification?: EvidenceVerdictCategory;
  serverRiskLevel?: RiskLevelLabel;
  legacyRiskLevel?: RiskClassification;
  cachedDomainHit?: boolean;
  deduplicated?: boolean;
  createdAt?: string;
  scannedAt?: string;
  serverVerified: boolean;
  submittedUrl: string;
  normalizedHostname: string;
  finalUrl: string;
  finalHostname: string;
  registrableDomain: string;
  httpsAvailable: boolean;
  dnsResult?: DnsVerificationResult;
  redirectResult: {
    status: CheckStatus;
    httpsAvailable: boolean;
    tlsValid?: boolean;
    finalUrl: string;
    finalHostname: string;
    httpStatus?: number;
    wafProtected?: boolean;
    redirectChain: Array<{ url: string; status: number }>;
    shortenerDetected: boolean;
    thirdPartyFormDetected: boolean;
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
  companyName: string;
  verifiedJobTitle?: string;
  userSubmittedJobTitle?: string;
  jobLocation?: string;
  employmentType?: string;
  postingLifecycle?: 'active' | 'expired' | 'removed' | 'restricted_by_waf' | 'unconfirmed';
  opportunityType: string;
  submittedUrl: string;
  normalizedHostname: string;
  registrableDomain: string;
  finalDestinationUrl?: string;
  finalApplicationUrl?: string;
  atsProvider?: string;
  cachedDomainHit?: boolean;
  questionnaireFindings: QuestionnaireFinding[];
  technicalChecks: TechnicalCheckItem[];
  passedChecks: TechnicalCheckItem[];
  failedOrWarningChecks: TechnicalCheckItem[];
  unavailableChecks: TechnicalCheckItem[];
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
