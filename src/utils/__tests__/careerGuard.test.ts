import { describe, expect, it } from 'vitest';
import { ALL_COMPANIES } from '../../data/companiesRepository';
import {
  CAREER_GUARD_QUESTIONS,
  CAREER_GUARD_STAGES,
  getVisibleQuestions,
} from '../../data/careerGuardQuestions';
import { runCareerGuardVerification, submitCareerGuardReport } from '../../services/careerGuardService';
import type { CareerGuardAnswers, ServerVerificationResponse } from '../../types/careerGuard';
import { RESTRICTED_ACCESS_MESSAGE } from '../careerGuardScoring';
import { buildCareerGuardAssessment } from '../careerGuardEngine';
import { resolveVerificationMilestones } from '../../components/CareerGuardResults';
import {
  analyzeOpportunityUrl,
  getRegistrableDomain,
  normalizeCanonicalUrl,
  parseDomainWithPsl,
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
    accessibilityStatus: 'accessible',
    accessibilityRestricted: false,
    submittedUrl: 'https://www.accenture.com/in-en/careers/jobdetails?id=R00238742',
    normalizedHostname: 'www.accenture.com',
    publicSuffix: 'com',
    finalUrl: 'https://www.accenture.com/in-en/careers/jobdetails?id=R00238742',
    finalHostname: 'www.accenture.com',
    registrableDomain: 'accenture.com',
    httpsAvailable: true,
    dnsResult: {
      status: 'passed',
      resolved: true,
      resolverUsed: 'native_and_doh',
      hasA: true,
      hasAAAA: true,
      hasMX: true,
      hasSPF: true,
      hasDMARC: true,
      ipsCount: 4,
      note: 'DNS resolved via Native DNS & Google DoH to 4 public IP(s), MX, SPF, DMARC.',
    },
    rdapInfo: {
      status: 'passed',
      domain: 'accenture.com',
      registeredAt: '1995-08-30',
      domainAgeDays: 11000,
      registrar: 'MarkMonitor',
      note: 'RDAP confirms domain registered on 1995-08-30.',
    },
    redirectResult: {
      status: 'passed',
      accessibilityStatus: 'accessible',
      httpsAvailable: true,
      tlsValid: true,
      finalUrl: 'https://www.accenture.com/in-en/careers/jobdetails?id=R00238742',
      finalHostname: 'www.accenture.com',
      httpStatus: 200,
      wafProtected: false,
      captchaDetected: false,
      redirectChain: [],
      shortenerDetected: false,
      thirdPartyFormDetected: false,
      chatRedirectDetected: false,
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
      jobId: 'R00238742',
      companyName: 'Accenture',
      location: 'Bengaluru, India',
      employmentType: 'FULL_TIME',
      descriptionPresent: true,
      structuredDataFound: true,
      matchesUserJobTitle: true,
      suspiciousContentSignals: [],
      note: 'Verified active job posting: "Cloud Engineer" (ID: R00238742).',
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
      provider: 'optional_reputation_unconfigured',
      threats: [],
      note: 'External reputation APIs are optional or unconfigured.',
    },
    ...overrides,
  };
}

describe('Layer A: PSL Domain Parser, Normalization & SSRF Security Guardrails', () => {
  it('blocks localhost, private/reserved IPs, hex/integer IPs, metadata endpoints, embedded userinfo, and unsafe protocols', () => {
    const unsafeUrls = [
      'http://localhost:3000/jobs',
      'http://127.0.0.1/careers',
      'http://[::1]/careers',
      'http://169.254.169.254/latest/meta-data/',
      'http://10.0.0.5/internal',
      'http://172.16.0.4/internal',
      'http://192.168.1.10/portal',
      'http://100.64.0.1/cgnat',
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'https://tcs.com@evil-portal.com/apply',
      'http://2130706433/loopback',
      'http://0x7f.1/loopback',
      'not-a-valid-url',
    ];

    for (const url of unsafeUrls) {
      const res = validateExternalUrlSyntax(url);
      expect(res.valid, `Expected "${url}" to be blocked`).toBe(false);
    }
  });

  it('parses ICANN multi-label TLDs and private shared hosting suffixes accurately via PSL parser', () => {
    const coIn = parseDomainWithPsl('careers.example.co.in');
    expect(coIn.publicSuffix).toBe('co.in');
    expect(coIn.registrableDomain).toBe('example.co.in');
    expect(coIn.domainStem).toBe('example');
    expect(coIn.subdomain).toBe('careers');
    expect(coIn.isPrivateSuffixHosting).toBe(false);

    const ghPages = parseDomainWithPsl('tcs-careers.github.io');
    expect(ghPages.publicSuffix).toBe('github.io');
    expect(ghPages.registrableDomain).toBe('tcs-careers.github.io');
    expect(ghPages.domainStem).toBe('tcs-careers');
    expect(ghPages.isPrivateSuffixHosting).toBe(true);

    expect(getRegistrableDomain('www.bbc.co.uk')).toBe('bbc.co.uk');
    expect(normalizeCanonicalUrl(new URL('https://WWW.ACCENTURE.com/careers/?id=ATCI-1&utm_source=x#top'))).toBe(
      'https://www.accenture.com/careers?id=ATCI-1'
    );
  });

  it('recognizes official domains plus expanded ATS providers (Workday, Greenhouse, TurboHire, Pinpoint)', () => {
    const workday = analyzeOpportunityUrl(
      'https://accenture.wd3.myworkdayjobs.com/AccentureCareers/job/Bengaluru/Cloud-Engineer_R001',
      undefined,
      'Accenture',
      ALL_COMPANIES
    );
    expect(workday.directoryMatch.matched).toBe(true);
    expect(workday.recognizedAtsName).toBe('Workday');

    const greenhouse = analyzeOpportunityUrl(
      'https://job-boards.greenhouse.io/inmobi/jobs/12345',
      undefined,
      'InMobi',
      ALL_COMPANIES
    );
    expect(greenhouse.directoryMatch.matched).toBe(true);
    expect(greenhouse.directoryMatch.companyId).toBe('COMP-417');

    const pinpoint = analyzeOpportunityUrl(
      'https://gloryglobal.pinpointhq.com/postings/0c24169c-4083-42ae-9143-97cf017a2189',
      undefined,
      'Glory',
      ALL_COMPANIES
    );
    expect(pinpoint.recognizedAtsName).toBe('Pinpoint');
    expect(pinpoint.atsTenantSlug).toBe('gloryglobal');

    const turbohire = analyzeOpportunityUrl(
      'https://byteridge.turbohire.co/job/publicjobs/abc123',
      undefined,
      'Byteridge',
      ALL_COMPANIES
    );
    expect(turbohire.recognizedAtsName).toBe('TurboHire');
    expect(turbohire.atsTenantSlug).toBe('byteridge');
  });

  it('detects lookalikes, shared hosting impersonations, Punycode, and shorteners', () => {
    const ghLookalike = analyzeOpportunityUrl(
      'https://infosys-careers.github.io/apply',
      undefined,
      'Infosys',
      ALL_COMPANIES
    );
    expect(Boolean(ghLookalike.lookalikeTarget)).toBe(true);

    const subdomainSpoof = analyzeOpportunityUrl(
      'https://tcs.verify-offer.top/onboarding',
      undefined,
      'TCS',
      ALL_COMPANIES
    );
    expect(Boolean(subdomainSpoof.lookalikeTarget)).toBe(true);

    const punycode = analyzeOpportunityUrl(
      'https://xn--gogle-1qa.com/careers',
      undefined,
      'Google',
      ALL_COMPANIES
    );
    expect(punycode.hasPunycode).toBe(true);

    const shortener = analyzeOpportunityUrl('https://bit.ly/3xFakeJob', undefined, 'Google', ALL_COMPANIES);
    expect(shortener.isShortener).toBe(true);
  });
});

describe('Evidence-Based 4-Verdict Engine (All 14 Required Scenarios)', () => {
  it('1. Official company career URL -> VERIFIED LEGITIMATE (even for career portal / JS SPA hubs)', () => {
    const report = buildCareerGuardAssessment(baseCleanAnswers(), ALL_COMPANIES, makeVerifiedServerResponse());
    expect(report.classification).toBe('VERIFIED LEGITIMATE');
    expect(report.verificationConfidence).toBe('High');

    // Official JS-rendered portal hub with HTTP 200 and no static JobPosting schema also returns VERIFIED LEGITIMATE
    const portalHubServer = makeVerifiedServerResponse({
      submittedUrl: 'https://www.infosys.com/careers',
      finalUrl: 'https://www.infosys.com/careers',
      finalHostname: 'www.infosys.com',
      registrableDomain: 'infosys.com',
      companyVerification: {
        status: 'passed',
        identifiedCompanyName: 'Infosys',
        matchedDirectoryCompanyId: 'COMP-002',
        matchedDirectoryCompanyName: 'Infosys',
        matchedCareersUrl: 'https://www.infosys.com/careers.html',
        authorizedPlatform: false,
        matchesUserCompany: true,
        note: 'Final domain matches Infosys in verified directory.',
      },
      jobPostingInspection: {
        status: 'unavailable',
        isActualJobPosting: false,
        isHomepageOrGenericPortal: true,
        postingLifecycle: 'unconfirmed',
        descriptionPresent: true,
        structuredDataFound: false,
        suspiciousContentSignals: [],
        note: 'Page accessible; static HTML did not include Schema.org JobPosting markup.',
      },
      applicationDestination: {
        status: 'passed',
        finalUrl: 'https://www.infosys.com/careers',
        finalHostname: 'www.infosys.com',
        registrableDomain: 'infosys.com',
        isOfficialDomain: true,
        isRecognizedAts: false,
        unexpectedExternalRedirect: false,
        wafProtected: false,
        note: 'Application destination remains on infosys.com.',
      },
    });
    const portalReport = buildCareerGuardAssessment(
      baseCleanAnswers({ companyName: 'Infosys', submittedUrl: 'https://www.infosys.com/careers' }),
      ALL_COMPANIES,
      portalHubServer
    );
    expect(portalReport.classification).toBe('VERIFIED LEGITIMATE');
  });

  it('2. Official career URL protected by Cloudflare -> LIKELY LEGITIMATE (never Suspicious, 0 missing penalty)', () => {
    const cfServer = makeVerifiedServerResponse({
      assessmentStatus: 'inconclusive',
      scanStatus: 'inconclusive',
      accessibilityStatus: 'captcha_protected',
      accessibilityRestricted: true,
      redirectResult: {
        status: 'passed',
        accessibilityStatus: 'captcha_protected',
        httpsAvailable: true,
        tlsValid: true,
        finalUrl: 'https://www.accenture.com/in-en/careers/jobdetails?id=R00238742',
        finalHostname: 'www.accenture.com',
        httpStatus: 403,
        wafProtected: true,
        captchaDetected: true,
        redirectChain: [],
        shortenerDetected: false,
        thirdPartyFormDetected: false,
        note: `HTTPS reachable (HTTP 403 Cloudflare challenge). ${RESTRICTED_ACCESS_MESSAGE}`,
      },
      jobPostingInspection: {
        status: 'unavailable',
        isActualJobPosting: false,
        isHomepageOrGenericPortal: false,
        postingLifecycle: 'restricted_by_waf',
        descriptionPresent: false,
        structuredDataFound: false,
        suspiciousContentSignals: [],
        note: RESTRICTED_ACCESS_MESSAGE,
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
        note: 'Destination remains on accenture.com.',
      },
    });
    const report = buildCareerGuardAssessment(baseCleanAnswers(), ALL_COMPANIES, cfServer);
    expect(report.classification).toBe('LIKELY LEGITIMATE');
    expect(report.accessibilityRestricted).toBe(true);
    expect(report.accessibilityNotice).toBe(RESTRICTED_ACCESS_MESSAGE);
    expect(report.evidenceBreakdown.negativeScore).toBe(0);
    expect(report.evidenceBreakdown.missingEvidenceCount).toBeGreaterThanOrEqual(1);
  });

  it('3. HTTP 403 legitimate website -> LIKELY LEGITIMATE with zero negative penalty', () => {
    const http403 = makeVerifiedServerResponse({
      accessibilityStatus: 'restricted_403',
      accessibilityRestricted: true,
      redirectResult: {
        status: 'passed',
        accessibilityStatus: 'restricted_403',
        httpsAvailable: true,
        tlsValid: true,
        finalUrl: 'https://www.accenture.com/in-en/careers/jobdetails?id=R00238742',
        finalHostname: 'www.accenture.com',
        httpStatus: 403,
        wafProtected: true,
        captchaDetected: false,
        redirectChain: [],
        shortenerDetected: false,
        thirdPartyFormDetected: false,
        note: `HTTPS server reachable on www.accenture.com (HTTP 403). ${RESTRICTED_ACCESS_MESSAGE}`,
      },
      jobPostingInspection: {
        status: 'unavailable',
        isActualJobPosting: false,
        isHomepageOrGenericPortal: false,
        postingLifecycle: 'restricted_by_waf',
        descriptionPresent: false,
        structuredDataFound: false,
        suspiciousContentSignals: [],
        note: RESTRICTED_ACCESS_MESSAGE,
      },
    });
    const report = buildCareerGuardAssessment(baseCleanAnswers(), ALL_COMPANIES, http403);
    expect(report.classification).toBe('LIKELY LEGITIMATE');
    expect(report.evidenceBreakdown.negativeScore).toBe(0);
  });

  it('4. CAPTCHA-protected website -> LIKELY LEGITIMATE when company-linked, NEEDS MANUAL VERIFICATION if unlinked (never Suspicious)', () => {
    const linkedCaptcha = makeVerifiedServerResponse({
      accessibilityStatus: 'captcha_protected',
      accessibilityRestricted: true,
    });
    expect(buildCareerGuardAssessment(baseCleanAnswers(), ALL_COMPANIES, linkedCaptcha).classification).toBe(
      'LIKELY LEGITIMATE'
    );

    const unknownCaptchaUrl = 'https://some-custom-recruiter-portal.com/apply';
    const unlinkedCaptcha = makeVerifiedServerResponse({
      accessibilityStatus: 'captcha_protected',
      accessibilityRestricted: true,
      submittedUrl: unknownCaptchaUrl,
      finalUrl: unknownCaptchaUrl,
      finalHostname: 'some-custom-recruiter-portal.com',
      registrableDomain: 'some-custom-recruiter-portal.com',
      companyVerification: {
        status: 'warning',
        authorizedPlatform: false,
        note: 'Domain not verified against an official company record.',
      },
      applicationDestination: {
        status: 'passed',
        finalUrl: unknownCaptchaUrl,
        finalHostname: 'some-custom-recruiter-portal.com',
        registrableDomain: 'some-custom-recruiter-portal.com',
        isOfficialDomain: true,
        isRecognizedAts: false,
        unexpectedExternalRedirect: false,
        wafProtected: true,
        note: 'Remains on some-custom-recruiter-portal.com.',
      },
    });
    const unlinkedReport = buildCareerGuardAssessment(
      baseCleanAnswers({ companyName: 'Unknown Startup', submittedUrl: unknownCaptchaUrl }),
      ALL_COMPANIES,
      unlinkedCaptcha
    );
    expect(unlinkedReport.classification).toBe('NEEDS MANUAL VERIFICATION');
    expect(unlinkedReport.classification).not.toBe('SUSPICIOUS / POTENTIALLY UNSAFE');
  });

  it('5. Official Workday application link -> VERIFIED LEGITIMATE', () => {
    const wdUrl = 'https://blackrock.wd1.myworkdayjobs.com/en-US/BlackRock_Professional/details/Data-Engineer_R267439';
    const wdServer = makeVerifiedServerResponse({
      submittedUrl: wdUrl,
      finalUrl: wdUrl,
      normalizedHostname: 'blackrock.wd1.myworkdayjobs.com',
      finalHostname: 'blackrock.wd1.myworkdayjobs.com',
      registrableDomain: 'myworkdayjobs.com',
      companyVerification: {
        status: 'passed',
        identifiedCompanyName: 'BlackRock',
        matchedDirectoryCompanyId: 'COMP-242',
        matchedDirectoryCompanyName: 'BlackRock',
        matchedCareersUrl: 'https://blackrock.wd1.myworkdayjobs.com/BlackRock_Professional',
        authorizedPlatform: true,
        platformName: 'Workday',
        matchesUserCompany: true,
        note: 'Verified BlackRock Workday tenant.',
      },
      jobPostingInspection: {
        status: 'passed',
        isActualJobPosting: true,
        isHomepageOrGenericPortal: false,
        postingLifecycle: 'active',
        jobTitle: 'Data Engineer',
        jobId: 'R267439',
        companyName: 'BlackRock',
        descriptionPresent: true,
        structuredDataFound: true,
        matchesUserJobTitle: true,
        suspiciousContentSignals: [],
        note: 'Verified active Workday posting.',
      },
      applicationDestination: {
        status: 'passed',
        finalUrl: wdUrl,
        finalHostname: 'blackrock.wd1.myworkdayjobs.com',
        registrableDomain: 'myworkdayjobs.com',
        isOfficialDomain: true,
        isRecognizedAts: true,
        atsName: 'Workday',
        unexpectedExternalRedirect: false,
        wafProtected: false,
        note: 'Uses Workday ATS.',
      },
    });
    const report = buildCareerGuardAssessment(
      baseCleanAnswers({ companyName: 'BlackRock', jobTitle: 'Data Engineer', submittedUrl: wdUrl }),
      ALL_COMPANIES,
      wdServer
    );
    expect(report.classification).toBe('VERIFIED LEGITIMATE');
    expect(report.atsProvider).toBe('Workday');
  });

  it('6. Official Greenhouse application link & reverse corporate website link -> VERIFIED LEGITIMATE', () => {
    const ghUrl = 'https://job-boards.greenhouse.io/inmobi/jobs/445566';
    const ghServer = makeVerifiedServerResponse({
      submittedUrl: ghUrl,
      finalUrl: ghUrl,
      normalizedHostname: 'job-boards.greenhouse.io',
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
        atsBacklinkVerified: true,
        atsBacklinkSourceUrl: 'https://www.inmobi.com/company/careers',
        matchesUserCompany: true,
        note: 'Confirmed InMobi website links to Greenhouse ATS.',
      },
      applicationDestination: {
        status: 'passed',
        finalUrl: ghUrl,
        finalHostname: 'job-boards.greenhouse.io',
        registrableDomain: 'greenhouse.io',
        isOfficialDomain: true,
        isRecognizedAts: true,
        atsName: 'Greenhouse',
        unexpectedExternalRedirect: false,
        wafProtected: false,
        note: 'Uses Greenhouse ATS.',
      },
    });
    const report = buildCareerGuardAssessment(
      baseCleanAnswers({ companyName: 'InMobi', jobTitle: 'Cloud Engineer', submittedUrl: ghUrl }),
      ALL_COMPANIES,
      ghServer
    );
    expect(report.classification).toBe('VERIFIED LEGITIMATE');
    expect(report.evidenceBreakdown.items.some((i) => i.id === 'ev-verified-ats')).toBe(true);
  });

  it('7. Legitimate company redirect (e.g. corporate site -> recognized ATS) -> VERIFIED LEGITIMATE', () => {
    const startUrl = 'https://www.accenture.com/careers/apply';
    const destUrl = 'https://accenture.wd3.myworkdayjobs.com/AccentureCareers/job/Bengaluru/Cloud-Engineer_R00238742';
    const redirServer = makeVerifiedServerResponse({
      submittedUrl: startUrl,
      finalUrl: destUrl,
      normalizedHostname: 'www.accenture.com',
      finalHostname: 'accenture.wd3.myworkdayjobs.com',
      registrableDomain: 'myworkdayjobs.com',
      redirectResult: {
        status: 'passed',
        accessibilityStatus: 'accessible',
        httpsAvailable: true,
        tlsValid: true,
        finalUrl: destUrl,
        finalHostname: 'accenture.wd3.myworkdayjobs.com',
        httpStatus: 200,
        redirectChain: [{ url: startUrl, hostname: 'www.accenture.com', registrableDomain: 'accenture.com', status: 302 }],
        shortenerDetected: false,
        thirdPartyFormDetected: false,
        note: 'Resolved cleanly to Accenture Workday ATS.',
      },
      companyVerification: {
        status: 'passed',
        identifiedCompanyName: 'Accenture',
        matchedDirectoryCompanyId: 'COMP-007',
        matchedDirectoryCompanyName: 'Accenture',
        authorizedPlatform: true,
        platformName: 'Workday',
        matchesUserCompany: true,
        note: 'Workday tenant linked to Accenture.',
      },
    });
    const report = buildCareerGuardAssessment(baseCleanAnswers({ submittedUrl: startUrl }), ALL_COMPANIES, redirServer);
    expect(report.classification).toBe('VERIFIED LEGITIMATE');
    expect(report.redirectChain.length).toBe(1);
  });

  it('8. Lookalike company domain -> SUSPICIOUS / POTENTIALLY UNSAFE (cannot be overridden by HTTPS)', () => {
    const spoofUrl = 'https://accenture-careers-india.xyz/apply';
    const spoofServer = makeVerifiedServerResponse({
      submittedUrl: spoofUrl,
      finalUrl: spoofUrl,
      normalizedHostname: 'accenture-careers-india.xyz',
      finalHostname: 'accenture-careers-india.xyz',
      registrableDomain: 'accenture-careers-india.xyz',
      companyVerification: {
        status: 'warning',
        authorizedPlatform: false,
        note: 'Domain is not an official Accenture domain.',
      },
    });
    const report = buildCareerGuardAssessment(
      baseCleanAnswers({ submittedUrl: spoofUrl }),
      ALL_COMPANIES,
      spoofServer
    );
    expect(report.classification).toBe('SUSPICIOUS / POTENTIALLY UNSAFE');
    expect(report.riskLevelLabel).toBe('High');
  });

  it('9. Fake company career website claiming verified employer -> SUSPICIOUS / POTENTIALLY UNSAFE', () => {
    const fakeServer = makeVerifiedServerResponse({
      submittedUrl: 'https://tcs.verify-onboarding.top/offer',
      finalUrl: 'https://tcs.verify-onboarding.top/offer',
      normalizedHostname: 'tcs.verify-onboarding.top',
      finalHostname: 'tcs.verify-onboarding.top',
      registrableDomain: 'verify-onboarding.top',
      companyVerification: {
        status: 'failed',
        authorizedPlatform: false,
        matchesUserCompany: false,
        note: 'Domain belongs to unrelated unverified host rather than TCS.',
      },
    });
    const report = buildCareerGuardAssessment(
      baseCleanAnswers({ companyName: 'TCS', submittedUrl: 'https://tcs.verify-onboarding.top/offer' }),
      ALL_COMPANIES,
      fakeServer
    );
    expect(report.classification).toBe('SUSPICIOUS / POTENTIALLY UNSAFE');
  });

  it('10 & 11. Known phishing & malware URLs -> SUSPICIOUS / POTENTIALLY UNSAFE even if company name is entered cleanly', () => {
    const phishingServer = makeVerifiedServerResponse({
      reputationResult: {
        status: 'failed',
        provider: 'WEB_RISK:SOCIAL_ENGINEERING',
        threats: ['SOCIAL_ENGINEERING'],
        note: 'Flagged by Google Web Risk (SOCIAL_ENGINEERING).',
      },
    });
    expect(buildCareerGuardAssessment(baseCleanAnswers(), ALL_COMPANIES, phishingServer).classification).toBe(
      'SUSPICIOUS / POTENTIALLY UNSAFE'
    );

    const malwareServer = makeVerifiedServerResponse({
      reputationResult: {
        status: 'failed',
        provider: 'URLHAUS:MALWARE_DOWNLOAD',
        threats: ['URLHAUS:MALWARE_DOWNLOAD'],
        note: 'Flagged by URLhaus (malware_download).',
      },
    });
    expect(buildCareerGuardAssessment(baseCleanAnswers(), ALL_COMPANIES, malwareServer).classification).toBe(
      'SUSPICIOUS / POTENTIALLY UNSAFE'
    );

    const testThreatReport = buildCareerGuardAssessment(
      baseCleanAnswers({ submittedUrl: 'https://testsafebrowsing.appspot.com/s/phishing.html' }),
      ALL_COMPANIES,
      null
    );
    expect(testThreatReport.classification).toBe('SUSPICIOUS / POTENTIALLY UNSAFE');
  });

  it('12. Broken URL (invalid syntax or HTTP 404/410) -> NEEDS MANUAL VERIFICATION (not Suspicious)', () => {
    const invalidSyntax = buildCareerGuardAssessment(
      baseCleanAnswers({ submittedUrl: 'not-a-valid-url' }),
      ALL_COMPANIES,
      null
    );
    expect(invalidSyntax.classification).toBe('NEEDS MANUAL VERIFICATION');

    const expired404 = makeVerifiedServerResponse({
      accessibilityStatus: 'not_found',
      redirectResult: {
        status: 'warning',
        accessibilityStatus: 'not_found',
        httpsAvailable: true,
        tlsValid: true,
        finalUrl: 'https://www.accenture.com/in-en/careers/jobdetails?id=OLD123',
        finalHostname: 'www.accenture.com',
        httpStatus: 404,
        redirectChain: [],
        shortenerDetected: false,
        thirdPartyFormDetected: false,
        note: 'Server responded with HTTP 404 (not found).',
      },
      jobPostingInspection: {
        status: 'warning',
        isActualJobPosting: false,
        isHomepageOrGenericPortal: false,
        postingLifecycle: 'expired',
        descriptionPresent: false,
        structuredDataFound: false,
        suspiciousContentSignals: [],
        note: 'Listing returned HTTP 404.',
      },
    });
    const report404 = buildCareerGuardAssessment(
      baseCleanAnswers({ submittedUrl: 'https://www.accenture.com/in-en/careers/jobdetails?id=OLD123' }),
      ALL_COMPANIES,
      expired404
    );
    expect(report404.classification).toBe('NEEDS MANUAL VERIFICATION');
    expect(report404.postingLifecycle).toBe('expired');
  });

  it('13. Timeout -> LIKELY LEGITIMATE when company-linked, NEEDS MANUAL VERIFICATION when unknown (never Suspicious)', () => {
    const companyTimeout = makeVerifiedServerResponse({
      assessmentStatus: 'inconclusive',
      scanStatus: 'inconclusive',
      accessibilityStatus: 'timeout',
      accessibilityRestricted: true,
      redirectResult: {
        status: 'unavailable',
        accessibilityStatus: 'timeout',
        httpsAvailable: true,
        finalUrl: 'https://www.accenture.com/in-en/careers/jobdetails?id=R00238742',
        finalHostname: 'www.accenture.com',
        wafProtected: true,
        redirectChain: [],
        shortenerDetected: false,
        thirdPartyFormDetected: false,
        note: `Request timed out. ${RESTRICTED_ACCESS_MESSAGE}`,
      },
    });
    const linkedTimeoutReport = buildCareerGuardAssessment(baseCleanAnswers(), ALL_COMPANIES, companyTimeout);
    expect(linkedTimeoutReport.classification).toBe('LIKELY LEGITIMATE');
    expect(linkedTimeoutReport.accessibilityNotice).toBe(RESTRICTED_ACCESS_MESSAGE);

    const unknownUrl = 'https://unknown-employer-timeout.org/careers';
    const unknownTimeout = makeVerifiedServerResponse({
      assessmentStatus: 'inconclusive',
      scanStatus: 'inconclusive',
      accessibilityStatus: 'timeout',
      accessibilityRestricted: true,
      submittedUrl: unknownUrl,
      finalUrl: unknownUrl,
      finalHostname: 'unknown-employer-timeout.org',
      registrableDomain: 'unknown-employer-timeout.org',
      companyVerification: { status: 'warning', authorizedPlatform: false, note: 'Unlinked domain.' },
      applicationDestination: {
        status: 'unavailable',
        finalUrl: unknownUrl,
        finalHostname: 'unknown-employer-timeout.org',
        registrableDomain: 'unknown-employer-timeout.org',
        isOfficialDomain: true,
        isRecognizedAts: false,
        unexpectedExternalRedirect: false,
        wafProtected: true,
        note: 'Destination timed out.',
      },
    });
    const unknownTimeoutReport = buildCareerGuardAssessment(
      baseCleanAnswers({ companyName: 'Unknown Org', submittedUrl: unknownUrl }),
      ALL_COMPANIES,
      unknownTimeout
    );
    expect(unknownTimeoutReport.classification).toBe('NEEDS MANUAL VERIFICATION');
    expect(unknownTimeoutReport.classification).not.toBe('SUSPICIOUS / POTENTIALLY UNSAFE');
  });

  it('14. Unavailable reputation APIs & HTTPS-only unknown domains obey non-overclaim invariants', async () => {
    const unknownHttpsUrl = 'https://unverified-example-careers.org/jobs/101';
    const unknownHttpsCleanFeed = makeVerifiedServerResponse({
      submittedUrl: unknownHttpsUrl,
      finalUrl: unknownHttpsUrl,
      normalizedHostname: 'unverified-example-careers.org',
      finalHostname: 'unverified-example-careers.org',
      registrableDomain: 'unverified-example-careers.org',
      reputationResult: {
        status: 'passed',
        provider: 'zero_cost_reputation_apis',
        threats: [],
        note: 'No matches found.',
      },
      companyVerification: {
        status: 'warning',
        authorizedPlatform: false,
        note: 'Domain could not be confirmed against any verified employer record.',
      },
      applicationDestination: {
        status: 'warning',
        finalUrl: unknownHttpsUrl,
        finalHostname: 'unverified-example-careers.org',
        registrableDomain: 'unverified-example-careers.org',
        isOfficialDomain: true,
        isRecognizedAts: false,
        unexpectedExternalRedirect: false,
        wafProtected: false,
        note: 'Unverified employer domain.',
      },
    });

    // Must NEVER mark an unverified domain VERIFIED/LIKELY LEGITIMATE merely because HTTPS + threat feeds are clean
    const unknownReport = buildCareerGuardAssessment(
      baseCleanAnswers({ companyName: 'Unknown Co', submittedUrl: unknownHttpsUrl }),
      ALL_COMPANIES,
      unknownHttpsCleanFeed
    );
    expect(unknownReport.classification).toBe('NEEDS MANUAL VERIFICATION');

    // Network fetch failure returns clean NEEDS MANUAL VERIFICATION (never faking pass or crashing)
    const failingFetch: typeof fetch = async () => {
      throw new Error('Network timeout');
    };
    const offlineReport = await runCareerGuardVerification(baseCleanAnswers(), { fetchImpl: failingFetch });
    expect(offlineReport.serverVerified).toBe(false);
    expect(offlineReport.classification).toBe('NEEDS MANUAL VERIFICATION');
    expect(offlineReport.persistenceError).toContain('Network timeout');
  });

  it('handles real-world unlinked ATS & official website reverse-linked ATS (TurboHire / Pinpoint) cleanly', () => {
    const turboUrl = 'https://byteridge.turbohire.co/job/publicjobs/abc123';
    const unlinkedAts = makeVerifiedServerResponse({
      submittedUrl: turboUrl,
      finalUrl: turboUrl,
      normalizedHostname: 'byteridge.turbohire.co',
      finalHostname: 'byteridge.turbohire.co',
      registrableDomain: 'turbohire.co',
      companyVerification: {
        status: 'warning',
        identifiedCompanyName: 'Byteridge Software Private Limited',
        authorizedPlatform: true,
        platformName: 'TurboHire',
        atsBacklinkVerified: false,
        matchesUserCompany: true,
        note: 'Hosted on TurboHire identifying Byteridge.',
      },
      jobPostingInspection: {
        status: 'passed',
        isActualJobPosting: true,
        isHomepageOrGenericPortal: false,
        postingLifecycle: 'active',
        jobTitle: 'Software Development Engineer - Freshers',
        companyName: 'Byteridge Software Private Limited',
        descriptionPresent: true,
        structuredDataFound: true,
        matchesUserJobTitle: true,
        suspiciousContentSignals: [],
        note: 'Verified active TurboHire job posting.',
      },
      applicationDestination: {
        status: 'passed',
        finalUrl: turboUrl,
        finalHostname: 'byteridge.turbohire.co',
        registrableDomain: 'turbohire.co',
        isOfficialDomain: true,
        isRecognizedAts: true,
        atsName: 'TurboHire',
        unexpectedExternalRedirect: false,
        wafProtected: false,
        note: 'Uses TurboHire ATS.',
      },
    });
    expect(
      buildCareerGuardAssessment(
        baseCleanAnswers({
          companyName: 'Byteridge',
          jobTitle: 'Software Development Engineer - Freshers',
          submittedUrl: turboUrl,
        }),
        ALL_COMPANIES,
        unlinkedAts
      ).classification
    ).toBe('LIKELY LEGITIMATE');

    const linkedPinpoint = makeVerifiedServerResponse({
      submittedUrl: 'https://gloryglobal.pinpointhq.com/postings/0c24169c',
      finalUrl: 'https://gloryglobal.pinpointhq.com/postings/0c24169c',
      normalizedHostname: 'gloryglobal.pinpointhq.com',
      finalHostname: 'gloryglobal.pinpointhq.com',
      registrableDomain: 'pinpointhq.com',
      companyVerification: {
        status: 'passed',
        identifiedCompanyName: 'GLORY',
        authorizedPlatform: true,
        platformName: 'Pinpoint',
        atsBacklinkVerified: true,
        atsBacklinkSourceUrl: 'https://www.glory-global.com/careers',
        matchesUserCompany: true,
        note: 'Official corporate website links directly to Pinpoint ATS.',
      },
      applicationDestination: {
        status: 'passed',
        finalUrl: 'https://gloryglobal.pinpointhq.com/postings/0c24169c',
        finalHostname: 'gloryglobal.pinpointhq.com',
        registrableDomain: 'pinpointhq.com',
        isOfficialDomain: true,
        isRecognizedAts: true,
        atsName: 'Pinpoint',
        unexpectedExternalRedirect: false,
        wafProtected: false,
        note: 'Uses Pinpoint ATS.',
      },
    });
    expect(
      buildCareerGuardAssessment(
        baseCleanAnswers({
          companyName: 'GLORY',
          submittedUrl: 'https://gloryglobal.pinpointhq.com/postings/0c24169c',
        }),
        ALL_COMPANIES,
        linkedPinpoint
      ).classification
    ).toBe('VERIFIED LEGITIMATE');
  });

  it('maintains adaptive questionnaire checks and safe report validation', async () => {
    expect(CAREER_GUARD_STAGES.length).toBe(4);
    const q10 = CAREER_GUARD_QUESTIONS.find((q) => q.id === 'q10');
    expect(q10?.getWarning?.({ submittedUrl: '', paymentRequested: 'Registration fee' })?.severity).toBe('critical');

    const visibleIds = getVisibleQuestions({
      submittedUrl: '',
      contactChannel: 'Official company email',
      recruitmentProcess: 'Selection through a Google Form',
      paymentRequested: 'Training fee',
    }).map((q) => q.id);
    expect(visibleIds).toContain('q5');
    expect(visibleIds).toContain('q7b');
    expect(visibleIds).toContain('q10b');

    const res = await submitCareerGuardReport({
      reportCategory: 'upfront_payment_demand',
      description: 'Requested ₹1500 registration deposit.',
    });
    expect(res.success).toBe(false);
    expect(res.persisted).toBe('failed');

    const verifiedReport = buildCareerGuardAssessment(
      baseCleanAnswers(),
      ALL_COMPANIES,
      makeVerifiedServerResponse()
    );
    expect(resolveVerificationMilestones(verifiedReport).companyState.tone).toBe('positive');
  });
});
