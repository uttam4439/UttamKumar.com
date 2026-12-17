import { describe, expect, it } from 'vitest';
import { ALL_COMPANIES } from '../../data/companiesRepository';
import {
  CAREER_GUARD_QUESTIONS,
  CAREER_GUARD_STAGES,
  getVisibleQuestions,
} from '../../data/careerGuardQuestions';
import { runCareerGuardVerification, submitCareerGuardReport } from '../../services/careerGuardService';
import type { CareerGuardAnswers, ServerVerificationResponse } from '../../types/careerGuard';
import { buildCareerGuardAssessment } from '../careerGuardEngine';
import { resolveVerificationMilestones } from '../../components/CareerGuardResults';
import {
  analyzeOpportunityUrl,
  normalizeCanonicalUrl,
  validateExternalUrlSyntax,
} from '../careerGuardUrl';

function baseCleanAnswers(overrides: Partial<CareerGuardAnswers> = {}): CareerGuardAnswers {
  return {
    opportunityType: 'Full-time job',
    companyName: 'Accenture',
    jobTitle: 'Cloud Engineer',
    discoverySource: 'Official company website',
    contactChannel: 'Official company email',
    emailDomainMatchesOfficial: 'Yes',
    listedOnOfficialSite: 'Yes',
    recruitmentProcess: 'Multiple interview rounds',
    promisedGuaranteedOrHighSalary: 'No',
    pressuredImmediateAcceptance: 'No',
    paymentRequested: 'No payment requested',
    guaranteedJobAfterPaidTraining: 'No',
    paymentViaPersonalAccount: 'Not applicable',
    requestedDocuments: ['Resume'],
    sensitiveInfoBeforeVerification: 'No',
    submittedUrl: 'https://www.accenture.com/in-en/careers/jobdetails?id=R00238742',
    ...overrides,
  };
}

function makeVerifiedServerResponse(
  overrides: Partial<ServerVerificationResponse> = {}
): ServerVerificationResponse {
  return {
    assessmentId: '11111111-1111-1111-1111-111111111111',
    serverVerified: true,
    assessmentStatus: 'completed',
    scanStatus: 'completed',
    submittedUrl: 'https://www.accenture.com/in-en/careers/jobdetails?id=R00238742',
    normalizedHostname: 'www.accenture.com',
    finalUrl: 'https://www.accenture.com/in-en/careers/jobdetails?id=R00238742',
    finalHostname: 'www.accenture.com',
    registrableDomain: 'accenture.com',
    httpsAvailable: true,
    dnsResult: {
      status: 'passed',
      resolved: true,
      hasA: true,
      hasAAAA: true,
      hasMX: true,
      hasSPF: true,
      ipsCount: 4,
      note: 'DNS resolved cleanly to 4 public IP record(s) with corporate MX mail routing and SPF verification.',
    },
    redirectResult: {
      status: 'passed',
      httpsAvailable: true,
      finalUrl: 'https://www.accenture.com/in-en/careers/jobdetails?id=R00238742',
      finalHostname: 'www.accenture.com',
      httpStatus: 200,
      wafProtected: false,
      redirectChain: [],
      shortenerDetected: false,
      thirdPartyFormDetected: false,
      pageTitle: 'Cloud Engineer | Accenture Careers',
      note: 'Responded directly from www.accenture.com (HTTP 200).',
    },
    companyVerification: {
      status: 'passed',
      identifiedCompanyName: 'Accenture',
      matchedDirectoryCompanyId: 'COMP-007',
      matchedDirectoryCompanyName: 'Accenture',
      matchedCareersUrl: 'https://www.accenture.com/in-en/careers',
      authorizedPlatform: false,
      matchesUserCompany: true,
      note: 'Final domain (accenture.com) matches Accenture in Opportunity Finder directory.',
    },
    jobPostingInspection: {
      status: 'passed',
      isActualJobPosting: true,
      isHomepageOrGenericPortal: false,
      postingLifecycle: 'active',
      jobTitle: 'Cloud Engineer',
      companyName: 'Accenture',
      location: 'Bengaluru, India',
      employmentType: 'FULL_TIME',
      descriptionPresent: true,
      structuredDataFound: true,
      matchesUserJobTitle: true,
      suspiciousContentSignals: [],
      note: 'Verified active job posting: "Cloud Engineer" with role details.',
    },
    applicationDestination: {
      status: 'passed',
      finalUrl: 'https://www.accenture.com/in-en/careers/jobdetails?id=R00238742',
      finalHostname: 'www.accenture.com',
      registrableDomain: 'accenture.com',
      applyButtonUrl: 'https://accenture.wd3.myworkdayjobs.com/AccentureCareers/job/Bengaluru/Cloud-Engineer_R00238742/apply',
      applyDestinationHost: 'accenture.wd3.myworkdayjobs.com',
      isOfficialDomain: true,
      isRecognizedAts: true,
      atsName: 'Workday',
      unexpectedExternalRedirect: false,
      wafProtected: false,
      note: 'Application destination uses recognized ATS infrastructure (Workday).',
    },
    reputationResult: {
      status: 'unavailable',
      provider: 'google_web_risk_unconfigured',
      threats: [],
      note: 'External threat-intelligence API is optional and not configured; evaluated via DNS, TLS, and official domain checks.',
    },
    ...overrides,
  };
}

describe('CareerGuard URL Verification & Security Guardrails', () => {
  it('blocks localhost, private IPs, metadata endpoints, embedded userinfo, and unsafe protocols', () => {
    const unsafeUrls = [
      'http://localhost:3000/jobs',
      'http://127.0.0.1/careers',
      'http://169.254.169.254/latest/meta-data/',
      'http://10.0.0.5/internal',
      'http://192.168.1.10/portal',
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'https://tcs.com@evil-portal.com/apply',
      'http://2130706433/loopback',
      'not-a-valid-url',
    ];

    for (const url of unsafeUrls) {
      const res = validateExternalUrlSyntax(url);
      expect(res.valid, `Expected "${url}" to be blocked`).toBe(false);
    }
  });

  it('matches official company domains and recognized third-party ATS tenant portals accurately', () => {
    const tcsAnalysis = analyzeOpportunityUrl(
      'https://www.tcs.com/careers/india',
      undefined,
      'TCS',
      ALL_COMPANIES
    );
    expect(tcsAnalysis.valid).toBe(true);
    expect(tcsAnalysis.registrableDomain).toBe('tcs.com');
    expect(tcsAnalysis.directoryMatch.matched).toBe(true);
    expect(tcsAnalysis.directoryMatch.companyId).toBe('COMP-001');

    const accentureWorkday = analyzeOpportunityUrl(
      'https://accenture.wd3.myworkdayjobs.com/AccentureCareers/job/Bengaluru/Cloud-Engineer_R001',
      undefined,
      'Accenture',
      ALL_COMPANIES
    );
    expect(accentureWorkday.directoryMatch.matched).toBe(true);
    expect(accentureWorkday.directoryMatch.companyName).toBe('Accenture');
    expect(accentureWorkday.recognizedAtsName).toBe('Workday');

    const inmobiAts = analyzeOpportunityUrl(
      'https://job-boards.greenhouse.io/inmobi/jobs/12345',
      undefined,
      'InMobi',
      ALL_COMPANIES
    );
    expect(inmobiAts.directoryMatch.matched).toBe(true);
    expect(inmobiAts.directoryMatch.companyId).toBe('COMP-417');

    const wrongAtsSlug = analyzeOpportunityUrl(
      'https://job-boards.greenhouse.io/random-unknown-org/jobs/99',
      undefined,
      'InMobi',
      ALL_COMPANIES
    );
    expect(wrongAtsSlug.directoryMatch.matched).toBe(false);
  });

  it('detects Google Forms, URL shorteners, lookalike domains, Punycode, and unusual parameters', () => {
    const googleForm = analyzeOpportunityUrl(
      'https://docs.google.com/forms/d/e/1FAIpQLSdExample/viewform',
      undefined,
      'Infosys',
      ALL_COMPANIES
    );
    expect(googleForm.isThirdPartyForm).toBe(true);
    expect(googleForm.thirdPartyServiceName).toBe('Google Forms');
    expect(googleForm.directoryMatch.matched).toBe(false);
    expect(googleForm.directoryMatch.companyName).toBe('Infosys');

    const shortener = analyzeOpportunityUrl('https://bit.ly/3xFakeJob', undefined, 'Google', ALL_COMPANIES);
    expect(shortener.isShortener).toBe(true);

    const lookalike = analyzeOpportunityUrl(
      'https://infosys-careers-india.xyz/apply',
      undefined,
      'Infosys',
      ALL_COMPANIES
    );
    expect(Boolean(lookalike.lookalikeTarget)).toBe(true);

    const subdomainSpoof = analyzeOpportunityUrl(
      'https://tcs.verify-offer.top/onboarding',
      undefined,
      'TCS',
      ALL_COMPANIES
    );
    expect(Boolean(subdomainSpoof.lookalikeTarget || subdomainSpoof.suspiciousSubdomainReason)).toBe(true);

    const punycode = analyzeOpportunityUrl(
      'https://xn--gogle-1qa.com/careers',
      undefined,
      'Google',
      ALL_COMPANIES
    );
    expect(punycode.hasPunycode).toBe(true);

    const unusualParams = analyzeOpportunityUrl(
      'https://example-portal.com/apply?redirect=https://evil-pay.com&upi=test@upi&token=xyz',
      undefined,
      undefined,
      ALL_COMPANIES
    );
    expect(unusualParams.hasUnusualParameters).toBe(true);
  });
});

describe('CareerGuard 5-Tier Evidence Engine Scenarios (1–10)', () => {
  it('1. classifies genuine Accenture job listing as LEGITIMATE OPPORTUNITY even without optional threat API', () => {
    const report = buildCareerGuardAssessment(baseCleanAnswers(), ALL_COMPANIES, makeVerifiedServerResponse());
    expect(report.classification).toBe('LEGITIMATE OPPORTUNITY');
    expect(report.riskLevelLabel).toBe('Low');
    expect(report.verifiedJobTitle).toBe('Cloud Engineer');
    expect(report.companyName).toBe('Accenture');

    // WAF-restricted genuine Accenture job URL still receives positive LIKELY LEGITIMATE instead of Unable to Verify
    const wafAccenture = makeVerifiedServerResponse({
      redirectResult: {
        status: 'passed',
        httpsAvailable: true,
        finalUrl: 'https://www.accenture.com/in-en/careers/jobdetails?id=R00238742',
        finalHostname: 'www.accenture.com',
        httpStatus: 403,
        wafProtected: true,
        redirectChain: [],
        shortenerDetected: false,
        thirdPartyFormDetected: false,
        note: 'TLS/HTTPS server reachable on www.accenture.com (HTTP 403); anti-bot WAF restricted automated HTML parsing.',
      },
      jobPostingInspection: {
        status: 'unavailable',
        isActualJobPosting: false,
        isHomepageOrGenericPortal: false,
        postingLifecycle: 'restricted_by_waf',
        descriptionPresent: false,
        structuredDataFound: false,
        suspiciousContentSignals: [],
        note: 'Employer firewall restricted automated HTML inspection of individual job details.',
      },
      applicationDestination: {
        status: 'passed',
        finalUrl: 'https://www.accenture.com/in-en/careers/jobdetails?id=R00238742',
        finalHostname: 'www.accenture.com',
        registrableDomain: 'accenture.com',
        isOfficialDomain: true,
        isRecognizedAts: false,
        unexpectedExternalRedirect: false,
        wafProtected: true,
        note: 'Application destination remains securely on www.accenture.com (accenture.com).',
      },
    });
    const wafReport = buildCareerGuardAssessment(baseCleanAnswers(), ALL_COMPANIES, wafAccenture);
    expect(wafReport.classification).toBe('LIKELY LEGITIMATE');
    expect(wafReport.riskLevelLabel).toBe('Low');
  });

  it('2. classifies genuine Microsoft job listing as LEGITIMATE OPPORTUNITY', () => {
    const msUrl = 'https://jobs.careers.microsoft.com/global/en/job/1791234/Software-Engineer';
    const msServer = makeVerifiedServerResponse({
      submittedUrl: msUrl,
      normalizedHostname: 'jobs.careers.microsoft.com',
      finalUrl: msUrl,
      finalHostname: 'jobs.careers.microsoft.com',
      registrableDomain: 'microsoft.com',
      companyVerification: {
        status: 'passed',
        identifiedCompanyName: 'Microsoft',
        matchedDirectoryCompanyId: 'COMP-032',
        matchedDirectoryCompanyName: 'Microsoft',
        matchedCareersUrl: 'https://careers.microsoft.com/',
        authorizedPlatform: false,
        matchesUserCompany: true,
        note: 'Final domain (microsoft.com) matches Microsoft in directory.',
      },
      jobPostingInspection: {
        status: 'passed',
        isActualJobPosting: true,
        isHomepageOrGenericPortal: false,
        postingLifecycle: 'active',
        jobTitle: 'Software Engineer',
        companyName: 'Microsoft',
        descriptionPresent: true,
        structuredDataFound: true,
        matchesUserJobTitle: true,
        suspiciousContentSignals: [],
        note: 'Verified active job posting: "Software Engineer".',
      },
      applicationDestination: {
        status: 'passed',
        finalUrl: msUrl,
        finalHostname: 'jobs.careers.microsoft.com',
        registrableDomain: 'microsoft.com',
        isOfficialDomain: true,
        isRecognizedAts: false,
        unexpectedExternalRedirect: false,
        wafProtected: false,
        note: 'Application destination remains securely on microsoft.com.',
      },
    });
    const report = buildCareerGuardAssessment(
      baseCleanAnswers({ companyName: 'Microsoft', jobTitle: 'Software Engineer', submittedUrl: msUrl }),
      ALL_COMPANIES,
      msServer
    );
    expect(report.classification).toBe('LEGITIMATE OPPORTUNITY');
    expect(report.riskLevelLabel).toBe('Low');
  });

  it('3. classifies genuine Google job listing as LEGITIMATE OPPORTUNITY', () => {
    const gUrl = 'https://www.google.com/about/careers/applications/jobs/results/123456-software-engineer';
    const gServer = makeVerifiedServerResponse({
      submittedUrl: gUrl,
      normalizedHostname: 'www.google.com',
      finalUrl: gUrl,
      finalHostname: 'www.google.com',
      registrableDomain: 'google.com',
      companyVerification: {
        status: 'passed',
        identifiedCompanyName: 'Google',
        matchedDirectoryCompanyId: 'COMP-031',
        matchedDirectoryCompanyName: 'Google',
        matchedCareersUrl: 'https://careers.google.com/',
        authorizedPlatform: false,
        matchesUserCompany: true,
        note: 'Final domain (google.com) matches Google in directory.',
      },
      jobPostingInspection: {
        status: 'passed',
        isActualJobPosting: true,
        isHomepageOrGenericPortal: false,
        postingLifecycle: 'active',
        jobTitle: 'Software Engineer',
        companyName: 'Google',
        descriptionPresent: true,
        structuredDataFound: true,
        matchesUserJobTitle: true,
        suspiciousContentSignals: [],
        note: 'Verified active job posting: "Software Engineer".',
      },
      applicationDestination: {
        status: 'passed',
        finalUrl: gUrl,
        finalHostname: 'www.google.com',
        registrableDomain: 'google.com',
        isOfficialDomain: true,
        isRecognizedAts: false,
        unexpectedExternalRedirect: false,
        wafProtected: false,
        note: 'Application destination remains securely on google.com.',
      },
    });
    const report = buildCareerGuardAssessment(
      baseCleanAnswers({ companyName: 'Google', jobTitle: 'Software Engineer', submittedUrl: gUrl }),
      ALL_COMPANIES,
      gServer
    );
    expect(report.classification).toBe('LEGITIMATE OPPORTUNITY');
  });

  it('4. does NOT treat an official company homepage or generic careers hub as a verified job posting', () => {
    const homeUrl = 'https://www.accenture.com/in-en/careers';
    const homeServer = makeVerifiedServerResponse({
      submittedUrl: homeUrl,
      finalUrl: homeUrl,
      jobPostingInspection: {
        status: 'warning',
        isActualJobPosting: false,
        isHomepageOrGenericPortal: true,
        postingLifecycle: 'unconfirmed',
        descriptionPresent: true,
        structuredDataFound: false,
        suspiciousContentSignals: [],
        note: 'URL points to a company or careers homepage rather than an individual job posting.',
      },
    });
    const report = buildCareerGuardAssessment(
      baseCleanAnswers({ submittedUrl: homeUrl }),
      ALL_COMPANIES,
      homeServer
    );
    expect(report.classification).toBe('NEEDS CAUTION');
    expect(report.riskLevelLabel).toBe('Medium');
  });

  it('5. flags fake impersonation domain as HIGH RISK', () => {
    const report = buildCareerGuardAssessment(
      baseCleanAnswers({ submittedUrl: 'https://accenture-careers-india.xyz/apply' }),
      ALL_COMPANIES,
      null
    );
    expect(report.classification).toBe('HIGH RISK');
    expect(report.riskLevelLabel).toBe('High');
  });

  it('6. marks expired or closed job listing as NEEDS CAUTION', () => {
    const expiredServer = makeVerifiedServerResponse({
      redirectResult: {
        status: 'warning',
        httpsAvailable: true,
        finalUrl: 'https://www.accenture.com/in-en/careers/jobdetails?id=OLD123',
        finalHostname: 'www.accenture.com',
        httpStatus: 404,
        wafProtected: false,
        redirectChain: [],
        shortenerDetected: false,
        thirdPartyFormDetected: false,
        note: 'Server responded with HTTP 404 (page missing or expired).',
      },
      jobPostingInspection: {
        status: 'warning',
        isActualJobPosting: false,
        isHomepageOrGenericPortal: false,
        postingLifecycle: 'expired',
        descriptionPresent: false,
        structuredDataFound: false,
        suspiciousContentSignals: [],
        note: 'The submitted job posting appears closed, expired, or removed (HTTP 404/410 or expired notice).',
      },
    });
    const report = buildCareerGuardAssessment(
      baseCleanAnswers({ submittedUrl: 'https://www.accenture.com/in-en/careers/jobdetails?id=OLD123' }),
      ALL_COMPANIES,
      expiredServer
    );
    expect(report.classification).toBe('NEEDS CAUTION');
    expect(report.postingLifecycle).toBe('expired');
  });

  it('7. marks unreachable or non-resolving URL as UNABLE TO VERIFY cleanly without blaming fraud', () => {
    const unreachableServer = makeVerifiedServerResponse({
      assessmentStatus: 'inconclusive',
      scanStatus: 'inconclusive',
      submittedUrl: 'https://nonexistent-employer-portal-9911.com/jobs/123',
      normalizedHostname: 'nonexistent-employer-portal-9911.com',
      finalUrl: 'https://nonexistent-employer-portal-9911.com/jobs/123',
      finalHostname: 'nonexistent-employer-portal-9911.com',
      registrableDomain: 'nonexistent-employer-portal-9911.com',
      dnsResult: {
        status: 'unavailable',
        resolved: false,
        hasA: false,
        hasAAAA: false,
        hasMX: false,
        hasSPF: false,
        ipsCount: 0,
        note: 'No public DNS A/AAAA records found for hostname.',
      },
      redirectResult: {
        status: 'unavailable',
        httpsAvailable: true,
        finalUrl: 'https://nonexistent-employer-portal-9911.com/jobs/123',
        finalHostname: 'nonexistent-employer-portal-9911.com',
        wafProtected: false,
        redirectChain: [],
        shortenerDetected: false,
        thirdPartyFormDetected: false,
        note: 'No public DNS A/AAAA records found for hostname.',
      },
      companyVerification: {
        status: 'warning',
        authorizedPlatform: false,
        note: 'Could not confirm employer ownership.',
      },
      jobPostingInspection: {
        status: 'unavailable',
        isActualJobPosting: false,
        isHomepageOrGenericPortal: false,
        postingLifecycle: 'unconfirmed',
        descriptionPresent: false,
        structuredDataFound: false,
        suspiciousContentSignals: [],
        note: 'Job inspection unavailable because website could not be reached.',
      },
      applicationDestination: {
        status: 'unavailable',
        finalUrl: 'https://nonexistent-employer-portal-9911.com/jobs/123',
        finalHostname: 'nonexistent-employer-portal-9911.com',
        registrableDomain: 'nonexistent-employer-portal-9911.com',
        isOfficialDomain: false,
        isRecognizedAts: false,
        unexpectedExternalRedirect: false,
        wafProtected: false,
        note: 'Application destination could not be reached.',
      },
    });
    const report = buildCareerGuardAssessment(
      baseCleanAnswers({
        companyName: 'Unknown Firm',
        submittedUrl: 'https://nonexistent-employer-portal-9911.com/jobs/123',
      }),
      ALL_COMPANIES,
      unreachableServer
    );
    expect(report.classification).toBe('UNABLE TO VERIFY');
    expect(report.riskLevelLabel).toBe('Inconclusive');
  });

  it('8. verifies genuine company on a third-party ATS platform as LEGITIMATE OPPORTUNITY', () => {
    const atsUrl = 'https://job-boards.greenhouse.io/inmobi/jobs/445566';
    const atsServer = makeVerifiedServerResponse({
      submittedUrl: atsUrl,
      normalizedHostname: 'job-boards.greenhouse.io',
      finalUrl: atsUrl,
      finalHostname: 'job-boards.greenhouse.io',
      registrableDomain: 'greenhouse.io',
      companyVerification: {
        status: 'passed',
        identifiedCompanyName: 'InMobi',
        matchedDirectoryCompanyId: 'COMP-417',
        matchedDirectoryCompanyName: 'InMobi',
        matchedCareersUrl: 'https://job-boards.greenhouse.io/inmobi',
        authorizedPlatform: true,
        platformName: 'Greenhouse',
        matchesUserCompany: true,
        note: 'URL matches verified ATS portal for InMobi in directory.',
      },
      jobPostingInspection: {
        status: 'passed',
        isActualJobPosting: true,
        isHomepageOrGenericPortal: false,
        postingLifecycle: 'active',
        jobTitle: 'Backend Engineer',
        companyName: 'InMobi',
        descriptionPresent: true,
        structuredDataFound: true,
        matchesUserJobTitle: true,
        suspiciousContentSignals: [],
        note: 'Verified active job posting: "Backend Engineer".',
      },
      applicationDestination: {
        status: 'passed',
        finalUrl: atsUrl,
        finalHostname: 'job-boards.greenhouse.io',
        registrableDomain: 'greenhouse.io',
        isOfficialDomain: true,
        isRecognizedAts: true,
        atsName: 'Greenhouse',
        unexpectedExternalRedirect: false,
        wafProtected: false,
        note: 'Application destination uses recognized ATS infrastructure (Greenhouse).',
      },
    });
    const report = buildCareerGuardAssessment(
      baseCleanAnswers({ companyName: 'InMobi', jobTitle: 'Backend Engineer', submittedUrl: atsUrl }),
      ALL_COMPANIES,
      atsServer
    );
    expect(report.classification).toBe('LEGITIMATE OPPORTUNITY');
    expect(report.atsProvider).toBe('Greenhouse');
  });

  it('9. catches URL redirecting to an unrelated external website', () => {
    const extServer = makeVerifiedServerResponse({
      finalUrl: 'https://random-external-aggregator.org/apply',
      finalHostname: 'random-external-aggregator.org',
      registrableDomain: 'random-external-aggregator.org',
      companyVerification: {
        status: 'failed',
        matchedDirectoryCompanyId: 'COMP-007',
        matchedDirectoryCompanyName: 'Accenture',
        authorizedPlatform: false,
        matchesUserCompany: false,
        note: 'Submitted domain does not match Accenture official website.',
      },
      applicationDestination: {
        status: 'warning',
        finalUrl: 'https://random-external-aggregator.org/apply',
        finalHostname: 'random-external-aggregator.org',
        registrableDomain: 'random-external-aggregator.org',
        applyButtonUrl: 'https://random-external-aggregator.org/apply',
        applyDestinationHost: 'random-external-aggregator.org',
        isOfficialDomain: false,
        isRecognizedAts: false,
        unexpectedExternalRedirect: true,
        wafProtected: false,
        note: 'Destination routes externally to random-external-aggregator.org, which could not be confirmed as an authorized employer portal.',
      },
    });
    const report = buildCareerGuardAssessment(baseCleanAnswers(), ALL_COMPANIES, extServer);
    expect(report.classification).toBe('HIGH RISK');
  });

  it('10. flags job requiring suspicious upfront payment / OTP even if link domain is otherwise clean', () => {
    const report = buildCareerGuardAssessment(
      baseCleanAnswers({
        paymentRequested: 'Security deposit',
        paymentViaPersonalAccount: 'Yes',
        requestedDocuments: ['Resume', 'OTP or UPI PIN'],
        sensitiveInfoBeforeVerification: 'Yes',
      }),
      ALL_COMPANIES,
      makeVerifiedServerResponse()
    );
    expect(report.classification).toBe('HIGH RISK');
    expect(report.riskLevelLabel).toBe('High');
    expect(report.questionnaireFindings.some((f) => f.id === 'critical_credentials')).toBe(true);
    expect(report.questionnaireFindings.some((f) => f.id === 'upfront_payment_demand')).toBe(true);
  });

  it('handles offline / network failure cleanly as UNABLE TO VERIFY without faking server passes', async () => {
    const failingFetch: typeof fetch = async () => {
      throw new Error('Network timeout');
    };
    const report = await runCareerGuardVerification(baseCleanAnswers(), { fetchImpl: failingFetch });
    expect(report.serverVerified).toBe(false);
    expect(report.classification).toBe('UNABLE TO VERIFY');
    expect(report.persistenceError).toContain('Network timeout');
  });

  it('includes adaptive conditional questions, immediate warnings, and safe report persistence failure', async () => {
    expect(CAREER_GUARD_STAGES.length).toBe(4);
    const q10 = CAREER_GUARD_QUESTIONS.find((q) => q.id === 'q10');
    expect(q10?.getWarning?.({ submittedUrl: '', paymentRequested: 'Registration fee' })?.severity).toBe('critical');

    const trainingGoogleIds = getVisibleQuestions({
      submittedUrl: '',
      contactChannel: 'Official company email',
      recruitmentProcess: 'Selection through a Google Form',
      paymentRequested: 'Training fee',
    }).map((q) => q.id);
    expect(trainingGoogleIds).toContain('q5');
    expect(trainingGoogleIds).toContain('q7b');
    expect(trainingGoogleIds).toContain('q10b');

    const res = await submitCareerGuardReport({
      reportCategory: 'upfront_payment_demand',
      description: 'Requested ₹1500 registration deposit.',
    });
    expect(res.success).toBe(false);
    expect(res.persisted).toBe('failed');
  });

  it('recognizes Microsoft & Google career URL shapes cleanly and strips tracking parameters', () => {
    const msAnalysis = analyzeOpportunityUrl(
      'https://apply.careers.microsoft.com/careers/job?pid=1970393557139574&utm_source=linkedin',
      undefined,
      'Microsoft',
      ALL_COMPANIES
    );
    expect(msAnalysis.directoryMatch.matched).toBe(true);
    expect(msAnalysis.directoryMatch.companyName).toBe('Microsoft');
    expect(msAnalysis.looksLikeJobDetailPath).toBe(true);
    expect(msAnalysis.looksLikeGenericHomepagePath).toBe(false);

    const googleJob = analyzeOpportunityUrl(
      'https://www.google.com/about/careers/applications/jobs/results/144066128061047494-software-engineer-iii-aiml-genai',
      undefined,
      'Google',
      ALL_COMPANIES
    );
    expect(googleJob.directoryMatch.matched).toBe(true);
    expect(googleJob.looksLikeJobDetailPath).toBe(true);
    expect(googleJob.looksLikeGenericHomepagePath).toBe(false);

    const googleHub = analyzeOpportunityUrl(
      'https://www.google.com/about/careers/applications/jobs/results/',
      undefined,
      'Google',
      ALL_COMPANIES
    );
    expect(googleHub.looksLikeJobDetailPath).toBe(false);
    expect(googleHub.looksLikeGenericHomepagePath).toBe(true);

    const normalized = normalizeCanonicalUrl(
      new URL('https://WWW.ACCENTURE.com/in-en/careers/jobdetails/?id=ATCI-1&utm_source=test#top')
    );
    expect(normalized).toBe('https://www.accenture.com/in-en/careers/jobdetails?id=ATCI-1');
  });

  it('propagates zero-cost evidence sources cleanly in final report', () => {
    const report = buildCareerGuardAssessment(
      baseCleanAnswers(),
      ALL_COMPANIES,
      makeVerifiedServerResponse({
        evidenceSources: [
          {
            id: 'phishing_database_mit',
            name: 'Phishing.Database (MIT Open Feed)',
            category: 'community_feed',
            status: 'passed',
            costTier: 'zero_cost',
            detail: 'Checked synced MIT feed with zero matches.',
          },
        ],
      })
    );
    expect(report.evidenceSources.length).toBe(1);
    expect(report.evidenceSources[0].costTier).toBe('zero_cost');
  });

  it('never silently swallows missing backend config or invalid backend payloads as false passes', async () => {
    // Regression: in Vitest / misconfigured prod builds where VITE_SUPABASE_* are missing,
    // persistenceError must surface clearly and classification must remain UNABLE TO VERIFY.
    const unconfiguredReport = await runCareerGuardVerification(
      baseCleanAnswers({
        companyName: 'Infosys',
        submittedUrl: 'https://digitalcareers.infosys.com/global-careers/company-job/description/reqid/157293BR',
      })
    );
    expect(unconfiguredReport.serverVerified).toBe(false);
    expect(unconfiguredReport.classification).toBe('UNABLE TO VERIFY');
    expect(unconfiguredReport.persistenceError).toContain('VITE_SUPABASE_URL');
    expect(resolveVerificationMilestones(unconfiguredReport).companyState.label).toBe('Company domain verified');
    expect(resolveVerificationMilestones(unconfiguredReport).listingState.label).toBe(
      'Security verification unavailable due to technical failure'
    );

    const unverifiedPayloadFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    const badPayloadReport = await runCareerGuardVerification(baseCleanAnswers(), {
      fetchImpl: unverifiedPayloadFetch,
    });
    expect(badPayloadReport.serverVerified).toBe(false);
    expect(badPayloadReport.persistenceError).toContain('serverVerified');
  });

  it('distinguishes Infosys job detail paths vs /joblist hubs and all 5 result UI milestones', () => {
    const infosysJob = analyzeOpportunityUrl(
      'https://digitalcareers.infosys.com/global-careers/company-job/description/reqid/157293BR',
      undefined,
      'Infosys',
      ALL_COMPANIES
    );
    expect(infosysJob.directoryMatch.matched).toBe(true);
    expect(infosysJob.looksLikeJobDetailPath).toBe(true);
    expect(infosysJob.looksLikeGenericHomepagePath).toBe(false);

    const infosysHub = analyzeOpportunityUrl(
      'https://career.infosys.com/joblist?countrycode=IN&companyhiringtype=IL',
      undefined,
      'Infosys',
      ALL_COMPANIES
    );
    expect(infosysHub.directoryMatch.matched).toBe(true);
    expect(infosysHub.looksLikeJobDetailPath).toBe(false);
    expect(infosysHub.looksLikeGenericHomepagePath).toBe(true);

    const verifiedReport = buildCareerGuardAssessment(
      baseCleanAnswers(),
      ALL_COMPANIES,
      makeVerifiedServerResponse()
    );
    expect(resolveVerificationMilestones(verifiedReport)).toEqual({
      companyState: { label: 'Company domain verified', tone: 'positive' },
      listingState: { label: 'Individual job listing verified', tone: 'positive' },
    });

    const unconfirmedReport = buildCareerGuardAssessment(
      baseCleanAnswers(),
      ALL_COMPANIES,
      makeVerifiedServerResponse({
        jobPostingInspection: {
          status: 'warning',
          isActualJobPosting: false,
          isHomepageOrGenericPortal: true,
          postingLifecycle: 'unconfirmed',
          descriptionPresent: false,
          structuredDataFound: false,
          suspiciousContentSignals: [],
          note: 'Careers hub.',
        },
      })
    );
    expect(resolveVerificationMilestones(unconfirmedReport).listingState.label).toBe(
      'Job listing could not be confirmed'
    );

    const expiredReport = buildCareerGuardAssessment(
      baseCleanAnswers(),
      ALL_COMPANIES,
      makeVerifiedServerResponse({
        jobPostingInspection: {
          status: 'warning',
          isActualJobPosting: false,
          isHomepageOrGenericPortal: false,
          postingLifecycle: 'expired',
          descriptionPresent: true,
          structuredDataFound: true,
          suspiciousContentSignals: [],
          note: 'Job closed.',
        },
      })
    );
    expect(resolveVerificationMilestones(expiredReport).listingState.label).toBe(
      'Job listing expired or unavailable'
    );

    const lookalikeReport = buildCareerGuardAssessment(
      baseCleanAnswers({
        companyName: 'Infosys',
        submittedUrl: 'https://infosys-careers-india.xyz/apply',
      }),
      ALL_COMPANIES,
      null
    );
    expect(resolveVerificationMilestones(lookalikeReport).companyState).toEqual({
      label: 'Company domain mismatch',
      tone: 'critical',
    });
  });
});
