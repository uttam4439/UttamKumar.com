export type YesNoUnsure = 'Yes' | 'No' | 'Not sure';

export type CheckStatus = 'passed' | 'warning' | 'failed' | 'unavailable';

export type AssessmentStatus = 'pending' | 'completed' | 'failed' | 'inconclusive';

export type RiskClassification =
  | 'Lower Risk – Verified Source'
  | 'Caution – Needs Verification'
  | 'High Risk – Suspicious Activity';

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
  matchBasis?: 'official_domain' | 'official_ats_portal' | 'none';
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
  serverRiskLevel?: RiskClassification;
  createdAt?: string;
  scannedAt?: string;
  serverVerified: boolean;
  submittedUrl: string;
  normalizedHostname: string;
  finalUrl: string;
  finalHostname: string;
  registrableDomain: string;
  httpsAvailable: boolean;
  redirectResult: {
    status: CheckStatus;
    httpsAvailable: boolean;
    finalUrl: string;
    finalHostname: string;
    redirectChain: Array<{ url: string; status: number }>;
    shortenerDetected: boolean;
    thirdPartyFormDetected: boolean;
    pageTitle?: string;
    note: string;
  };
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
    note: string;
  };
}

export interface VerificationTierSummary {
  directoryMatched: boolean;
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
  classification: RiskClassification;
  companyName: string;
  opportunityType: string;
  submittedUrl: string;
  normalizedHostname: string;
  registrableDomain: string;
  finalDestinationUrl?: string;
  questionnaireFindings: QuestionnaireFinding[];
  technicalChecks: TechnicalCheckItem[];
  passedChecks: TechnicalCheckItem[];
  failedOrWarningChecks: TechnicalCheckItem[];
  unavailableChecks: TechnicalCheckItem[];
  reasons: string[];
  recommendations: string[];
  verificationTiers: VerificationTierSummary;
  directoryMatch: DirectoryMatchResult;
  serverVerified: boolean;
}
