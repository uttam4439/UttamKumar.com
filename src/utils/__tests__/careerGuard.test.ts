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
import { analyzeOpportunityUrl, validateExternalUrlSyntax } from '../careerGuardUrl';

function baseCleanAnswers(overrides: Partial<CareerGuardAnswers> = {}): CareerGuardAnswers {
  return {
    opportunityType: 'Full-time job',
    companyName: 'Tata Consultancy Services (TCS)',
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
    submittedUrl: 'https://www.tcs.com/careers/india',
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

  it('matches normal official company career URLs and shared ATS slugs accurately', () => {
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

  it('flags controlled malicious test URLs safely offline without making external requests', () => {
    const report = buildCareerGuardAssessment(
      baseCleanAnswers({
        companyName: 'Unknown Test',
        listedOnOfficialSite: "I haven't checked",
        submittedUrl: 'https://testsafebrowsing.appspot.com/s/phishing.html',
      }),
      ALL_COMPANIES,
      null
    );

    expect(report.classification).toBe('High Risk – Suspicious Activity');
    expect(report.failedOrWarningChecks.some((c) => c.id === 'reputation_check' && c.status === 'failed')).toBe(true);
  });
});

describe('CareerGuard Risk Assessment Engine & Edge Cases', () => {
  it('marks unavailable server checks honestly instead of claiming Lower Risk offline', () => {
    const report = buildCareerGuardAssessment(baseCleanAnswers(), ALL_COMPANIES, null);

    expect(report.directoryMatch.matched).toBe(true);
    expect(report.unavailableChecks.some((c) => c.id === 'redirect_check')).toBe(true);
    expect(report.unavailableChecks.some((c) => c.id === 'reputation_check')).toBe(true);
    expect(report.classification).toBe('Caution – Needs Verification');
  });

  it('returns Lower Risk – Verified Source when official domain matches, questionnaire is clean, and server checks pass', () => {
    const verifiedServer: ServerVerificationResponse = {
      assessmentId: '11111111-1111-1111-1111-111111111111',
      serverVerified: true,
      submittedUrl: 'https://www.tcs.com/careers/india',
      normalizedHostname: 'www.tcs.com',
      finalUrl: 'https://www.tcs.com/careers/india',
      finalHostname: 'www.tcs.com',
      registrableDomain: 'tcs.com',
      httpsAvailable: true,
      redirectResult: {
        status: 'passed',
        httpsAvailable: true,
        finalUrl: 'https://www.tcs.com/careers/india',
        finalHostname: 'www.tcs.com',
        redirectChain: [],
        shortenerDetected: false,
        thirdPartyFormDetected: false,
        note: 'Responded directly from www.tcs.com (HTTP 200).',
      },
      reputationResult: {
        status: 'passed',
        provider: 'google_web_risk',
        threats: [],
        note: 'No known threats reported.',
      },
    };

    const report = buildCareerGuardAssessment(baseCleanAnswers(), ALL_COMPANIES, verifiedServer);
    expect(report.classification).toBe('Lower Risk – Verified Source');
    expect(report.failedOrWarningChecks.length).toBe(0);
    expect(report.verificationTiers.urlReputationChecked).toBe('checked_clean');
  });

  it('detects payment demands, personal UPI, OTP/password requests as High Risk without arbitrary percentages', () => {
    const paymentScam = buildCareerGuardAssessment(
      baseCleanAnswers({
        contactChannel: 'WhatsApp',
        emailDomainMatchesOfficial: 'No',
        listedOnOfficialSite: 'No',
        recruitmentProcess: 'Direct selection without an interview',
        paymentRequested: 'Security deposit',
        paymentViaPersonalAccount: 'Yes',
        requestedDocuments: ['Resume', 'OTP or UPI PIN', 'Credit or debit card information'],
        sensitiveInfoBeforeVerification: 'Yes',
        submittedUrl: 'https://tcs-onboarding-verify.xyz/pay',
      }),
      ALL_COMPANIES,
      null
    );

    expect(paymentScam.classification).toBe('High Risk – Suspicious Activity');
    expect(paymentScam.questionnaireFindings.some((f) => f.id === 'critical_credentials')).toBe(true);
    expect(paymentScam.questionnaireFindings.some((f) => f.id === 'upfront_payment_demand')).toBe(true);
    // Ensure no percentage fraud scores appear
    expect(paymentScam.reasons.join(' ')).not.toMatch(/\d+%/);
  });

  it('does not automatically label a transparent paid training programme without scam signals as High Risk', () => {
    const trainingCourse = buildCareerGuardAssessment(
      {
        opportunityType: 'Training or placement programme',
        companyName: 'Independent Coding Academy',
        discoverySource: 'Official company website',
        contactChannel: 'Official company email',
        emailDomainMatchesOfficial: 'Yes',
        listedOnOfficialSite: 'Yes',
        recruitmentProcess: 'Technical or practical assessment',
        promisedGuaranteedOrHighSalary: 'No',
        pressuredImmediateAcceptance: 'No',
        paymentRequested: 'Training fee',
        guaranteedJobAfterPaidTraining: 'No',
        paymentViaPersonalAccount: 'No',
        requestedDocuments: ['Resume'],
        sensitiveInfoBeforeVerification: 'No',
        submittedUrl: 'https://independent-academy.edu/bootcamp',
      },
      ALL_COMPANIES,
      null
    );

    expect(trainingCourse.classification).toBe('Caution – Needs Verification');
    expect(trainingCourse.questionnaireFindings.some((f) => f.id === 'paid_training_course_note')).toBe(true);
  });

  it('handles skipped questions gracefully without throwing errors', () => {
    const skippedOnlyUrl = buildCareerGuardAssessment(
      {
        submittedUrl: 'https://forms.gle/ExampleCampusInterest',
      },
      ALL_COMPANIES,
      null
    );

    expect(skippedOnlyUrl.companyName).toBe('Unspecified Organization');
    expect(skippedOnlyUrl.opportunityType).toBe('Unspecified Opportunity');
    expect(skippedOnlyUrl.classification).toBe('Caution – Needs Verification');
    expect(skippedOnlyUrl.failedOrWarningChecks.some((c) => c.id === 'third_party_form')).toBe(true);
  });

  it('includes immediate warnings for payment, OTP, and domain mismatch in question bank', () => {
    const q10 = CAREER_GUARD_QUESTIONS.find((q) => q.id === 'q10');
    const q13 = CAREER_GUARD_QUESTIONS.find((q) => q.id === 'q13');
    const q5 = CAREER_GUARD_QUESTIONS.find((q) => q.id === 'q5');

    expect(q10?.getWarning?.({ submittedUrl: '', paymentRequested: 'Registration fee' })?.severity).toBe('critical');
    expect(
      q13?.getWarning?.({ submittedUrl: '', requestedDocuments: ['Resume', 'OTP or UPI PIN'] })?.severity
    ).toBe('critical');
    expect(q5?.getWarning?.({ submittedUrl: '', emailDomainMatchesOfficial: 'No' })?.severity).toBe('critical');
  });

  it('adapts conditional questions cleanly for payment, training fee, email channel, and Google Forms', () => {
    const noPayIds = getVisibleQuestions({
      submittedUrl: '',
      contactChannel: 'WhatsApp',
      paymentRequested: 'No payment requested',
    }).map((q) => q.id);

    expect(noPayIds).not.toContain('q5'); // WhatsApp skips email domain check
    expect(noPayIds).not.toContain('q7b');
    expect(noPayIds).not.toContain('q10b');
    expect(noPayIds).not.toContain('q11');
    expect(noPayIds).not.toContain('q12');

    const trainingGoogleIds = getVisibleQuestions({
      submittedUrl: '',
      contactChannel: 'Official company email',
      recruitmentProcess: 'Selection through a Google Form',
      paymentRequested: 'Training fee',
    }).map((q) => q.id);

    expect(trainingGoogleIds).toContain('q5');
    expect(trainingGoogleIds).toContain('q7b');
    expect(trainingGoogleIds).toContain('q10b');
    expect(trainingGoogleIds).toContain('q11');
    expect(trainingGoogleIds).toContain('q12');

    const mandatoryTrainingByRecruiter = buildCareerGuardAssessment(
      baseCleanAnswers({
        opportunityType: 'Training or placement programme',
        paymentRequested: 'Training fee',
        trainingFeeRequestedBy: 'Recruiter claiming it is mandatory before joining',
        paymentViaPersonalAccount: 'No',
        guaranteedJobAfterPaidTraining: 'No',
      }),
      ALL_COMPANIES,
      null
    );
    expect(mandatoryTrainingByRecruiter.classification).toBe('High Risk – Suspicious Activity');
  });

  it('falls back safely when backend verification times out or fails', async () => {
    const failingFetch: typeof fetch = async () => {
      throw new Error('Network timeout');
    };
    const report = await runCareerGuardVerification(baseCleanAnswers(), { fetchImpl: failingFetch });
    expect(report.serverVerified).toBe(false);
    expect(report.assessmentStatus).toBe('inconclusive');
    expect(report.scanStatus).toBe('inconclusive');
    expect(report.persistenceError).toContain('Network timeout');
    expect(report.unavailableChecks.length).toBeGreaterThanOrEqual(2);
    expect(report.classification).toBe('Caution – Needs Verification');
  });

  it('organizes assessment into 4 adaptive sections and skips sensitive timing follow-up for resume-only', () => {
    expect(CAREER_GUARD_STAGES.length).toBe(4);
    expect(CAREER_GUARD_STAGES.map((s) => s.title)).toEqual([
      'Company & Opportunity',
      'Recruiter Verification',
      'Hiring Process',
      'Payment & Personal Data Safety',
    ]);

    const resumeOnlyIds = getVisibleQuestions({
      submittedUrl: '',
      contactChannel: 'LinkedIn',
      requestedDocuments: ['Resume', 'Educational certificates'],
      paymentRequested: 'No payment requested',
    }).map((q) => q.id);

    expect(resumeOnlyIds).not.toContain('q5');
    expect(resumeOnlyIds).not.toContain('q14');
    expect(resumeOnlyIds.length).toBe(10);

    const sensitiveIds = getVisibleQuestions({
      submittedUrl: '',
      contactChannel: 'Personal Gmail or Outlook address',
      requestedDocuments: ['Resume', 'Bank account details'],
    }).map((q) => q.id);

    expect(sensitiveIds).toContain('q5');
    expect(sensitiveIds).toContain('q14');
  });

  it('does not automatically classify WhatsApp, remote work, or linked Google Forms alone as High Risk', () => {
    const contextCheck = buildCareerGuardAssessment(
      baseCleanAnswers({
        opportunityType: 'Work from home',
        discoverySource: 'WhatsApp',
        contactChannel: 'WhatsApp',
        emailDomainMatchesOfficial: undefined,
        recruitmentProcess: 'Selection through a Google Form',
        googleFormOnOfficialSite: 'Yes',
        submittedUrl: 'https://docs.google.com/forms/d/e/1FAIpQLSdExample/viewform',
      }),
      ALL_COMPANIES,
      null
    );

    expect(contextCheck.classification).toBe('Caution – Needs Verification');
  });

  it('never fakes database success when reporting is called without configured backend', async () => {
    const res = await submitCareerGuardReport({
      reportCategory: 'upfront_payment_demand',
      description: 'Requested ₹1500 registration deposit.',
    });
    expect(res.success).toBe(false);
    expect(res.persisted).toBe('failed');
  });
});
