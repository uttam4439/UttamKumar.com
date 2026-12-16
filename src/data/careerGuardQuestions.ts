import type { CareerGuardAnswers } from '../types/careerGuard';

export interface QuestionWarning {
  severity: 'critical' | 'warning' | 'info';
  message: string;
}

export type CareerGuardStageIcon =
  | 'building'
  | 'mail'
  | 'briefcase'
  | 'wallet'
  | 'shield'
  | 'link';

export interface CareerGuardStageMeta {
  stepNumber: number;
  shortLabel: string;
  title: string;
  icon: CareerGuardStageIcon;
}

export const CAREER_GUARD_STAGES: CareerGuardStageMeta[] = [
  { stepNumber: 1, shortLabel: 'Opportunity', title: 'Company & Opportunity', icon: 'building' },
  { stepNumber: 2, shortLabel: 'Recruiter', title: 'Recruiter Verification', icon: 'mail' },
  { stepNumber: 3, shortLabel: 'Process', title: 'Hiring Process', icon: 'briefcase' },
  { stepNumber: 4, shortLabel: 'Safety & URL', title: 'Payment & Personal Data Safety', icon: 'shield' },
];

export interface CareerGuardQuestion {
  id: string;
  stageNumber: number;
  sectionLabel: string;
  sectionIcon: CareerGuardStageIcon;
  field: keyof CareerGuardAnswers;
  prompt: string;
  helperText?: string;
  inputType: 'single' | 'multi' | 'text' | 'textarea';
  options?: string[];
  placeholder?: string;
  privacyWarning?: string;
  shouldAsk?: (answers: CareerGuardAnswers) => boolean;
  getWarning?: (answers: CareerGuardAnswers) => QuestionWarning | null;
}

const EMAIL_CHANNELS = new Set([
  'Official company email',
  'Personal Gmail or Outlook address',
]);

const SENSITIVE_DOCUMENT_OPTIONS = new Set([
  'Government identity document',
  'Bank account details',
  'OTP or UPI PIN',
  'Password',
  'Credit or debit card information',
  'Other',
]);

export function shouldAskEmailDomainQuestion(answers: CareerGuardAnswers): boolean {
  if (answers.contactChannel) {
    return EMAIL_CHANNELS.has(answers.contactChannel);
  }
  return answers.discoverySource === 'Email';
}

export function shouldAskSensitiveInfoTiming(answers: CareerGuardAnswers): boolean {
  const docs = answers.requestedDocuments ?? [];
  return docs.some((doc) => SENSITIVE_DOCUMENT_OPTIONS.has(doc));
}

export const CAREER_GUARD_QUESTIONS: CareerGuardQuestion[] = [
  // Stage 1: Company & Opportunity
  {
    id: 'q1',
    stageNumber: 1,
    sectionLabel: 'Company & Opportunity',
    sectionIcon: 'building',
    field: 'opportunityType',
    prompt: 'What type of opportunity is this?',
    inputType: 'single',
    options: [
      'Full-time job',
      'Part-time job',
      'Internship',
      'Work from home',
      'Freelance opportunity',
      'Training or placement programme',
      'Other',
    ],
    getWarning: (a) =>
      a.opportunityType === 'Training or placement programme'
        ? {
            severity: 'info',
            message:
              'Legitimate educational programmes exist; we will check next whether any fee is tied to a fake job guarantee.',
          }
        : a.opportunityType === 'Work from home'
        ? {
            severity: 'info',
            message:
              'Remote roles are legitimate when verified on the employer site, though task or deposit scams often use this format.',
          }
        : null,
  },
  {
    id: 'q2',
    stageNumber: 1,
    sectionLabel: 'Company & Opportunity',
    sectionIcon: 'building',
    field: 'companyName',
    prompt: 'Which company or organization is offering it?',
    helperText: 'Matched against verified corporate domains in Opportunity Finder.',
    inputType: 'text',
    placeholder: 'e.g., Infosys, Razorpay, TCS',
  },
  {
    id: 'q3',
    stageNumber: 1,
    sectionLabel: 'Company & Opportunity',
    sectionIcon: 'building',
    field: 'discoverySource',
    prompt: 'Where did you find this opportunity?',
    inputType: 'single',
    options: [
      'Official company website',
      'LinkedIn',
      'Naukri or Indeed',
      'WhatsApp',
      'Telegram',
      'Email',
      'College or university',
      'Instagram or Facebook',
      'Other',
    ],
    getWarning: (a) =>
      a.discoverySource === 'WhatsApp' ||
      a.discoverySource === 'Telegram' ||
      a.discoverySource === 'Instagram or Facebook'
        ? {
            severity: 'info',
            message: `Roles shared on ${a.discoverySource} are not automatically fraudulent, but always confirm the vacancy on the official company site.`,
          }
        : null,
  },

  // Stage 2: Recruiter Verification
  {
    id: 'q4',
    stageNumber: 2,
    sectionLabel: 'Recruiter Verification',
    sectionIcon: 'mail',
    field: 'contactChannel',
    prompt: 'How did the recruiter contact you?',
    inputType: 'single',
    options: [
      'Official company email',
      'Personal Gmail or Outlook address',
      'WhatsApp',
      'Telegram',
      'Phone call',
      'LinkedIn',
      'Other',
    ],
    getWarning: (a) =>
      a.contactChannel === 'Personal Gmail or Outlook address'
        ? {
            severity: 'warning',
            message:
              'Corporate recruiters rarely hire using free @gmail.com or @outlook.com addresses. Verify sender identity independently.',
          }
        : a.contactChannel === 'WhatsApp' || a.contactChannel === 'Telegram'
        ? {
            severity: 'info',
            message: `Communication on ${a.contactChannel} alone does not prove fraud, but requires verifying the official employer portal.`,
          }
        : null,
  },
  {
    id: 'q5',
    stageNumber: 2,
    sectionLabel: 'Recruiter Verification',
    sectionIcon: 'mail',
    field: 'emailDomainMatchesOfficial',
    prompt: "Does the recruiter's email domain match the company's official website?",
    helperText: 'Example: careers@company.com matches company.com; company.hr@gmail.com does not.',
    inputType: 'single',
    options: ['Yes', 'No', "I don't know", 'I was not contacted through email'],
    shouldAsk: shouldAskEmailDomainQuestion,
    getWarning: (a) =>
      a.emailDomainMatchesOfficial === 'No'
        ? {
            severity: 'critical',
            message:
              'Recruiter email domain does not match the company website—a strong indicator of impersonation.',
          }
        : null,
  },
  {
    id: 'q6',
    stageNumber: 2,
    sectionLabel: 'Recruiter Verification',
    sectionIcon: 'building',
    field: 'listedOnOfficialSite',
    prompt: "Is this role or recruiter listed on the company's official website?",
    inputType: 'single',
    options: ['Yes', 'No', "I couldn't find it", "I haven't checked"],
    getWarning: (a) =>
      a.listedOnOfficialSite === 'No' || a.listedOnOfficialSite === "I couldn't find it"
        ? {
            severity: 'warning',
            message:
              "Confirm the vacancy directly through the company's verified careers page or official contact.",
          }
        : null,
  },

  // Stage 3: Hiring Process
  {
    id: 'q7',
    stageNumber: 3,
    sectionLabel: 'Hiring Process',
    sectionIcon: 'briefcase',
    field: 'recruitmentProcess',
    prompt: 'What hiring process did they follow?',
    inputType: 'single',
    options: [
      'Multiple interview rounds',
      'Technical or practical assessment',
      'HR interview',
      'Direct selection without an interview',
      'Selection through a Google Form',
      'Only document submission',
      'Other',
    ],
    getWarning: (a) =>
      a.recruitmentProcess === 'Direct selection without an interview' ||
      a.recruitmentProcess === 'Only document submission'
        ? {
            severity: 'critical',
            message:
              'Direct offers without skill evaluation or solely after document collection are strong scam indicators.',
          }
        : a.recruitmentProcess === 'Selection through a Google Form'
        ? {
            severity: 'info',
            message:
              'Some organizations use Google Forms for campus intake, provided the form is linked directly from their official website.',
          }
        : null,
  },
  {
    id: 'q7b',
    stageNumber: 3,
    sectionLabel: 'Hiring Process',
    sectionIcon: 'link',
    field: 'googleFormOnOfficialSite',
    prompt: "Is the Google Form linked from the company's official website?",
    inputType: 'single',
    options: ['Yes', 'No', "I don't know"],
    shouldAsk: (a) => a.recruitmentProcess === 'Selection through a Google Form',
    getWarning: (a) =>
      a.googleFormOnOfficialSite === 'No' || a.googleFormOnOfficialSite === "I don't know"
        ? {
            severity: 'warning',
            message:
              'A standalone Google Form not linked from an official company website cannot verify employer authenticity.',
          }
        : null,
  },
  {
    id: 'q8',
    stageNumber: 3,
    sectionLabel: 'Hiring Process',
    sectionIcon: 'briefcase',
    field: 'promisedGuaranteedOrHighSalary',
    prompt: 'Did they promise guaranteed selection or unusually high pay without evaluating you?',
    inputType: 'single',
    options: ['Yes', 'No', 'Not sure'],
    getWarning: (a) =>
      a.promisedGuaranteedOrHighSalary === 'Yes'
        ? {
            severity: 'critical',
            message:
              'Guaranteed selection or inflated compensation without evaluation is a common recruitment scam pattern.',
          }
        : null,
  },
  {
    id: 'q9',
    stageNumber: 3,
    sectionLabel: 'Hiring Process',
    sectionIcon: 'briefcase',
    field: 'pressuredImmediateAcceptance',
    prompt: 'Are they pressuring you to accept the offer immediately?',
    inputType: 'single',
    options: ['Yes', 'No', 'Not sure'],
    getWarning: (a) =>
      a.pressuredImmediateAcceptance === 'Yes'
        ? {
            severity: 'warning',
            message:
              'Artificial urgency ("accept today or lose your slot") is often used to prevent independent verification.',
          }
        : null,
  },

  // Stage 4: Payment & Personal Data Safety
  {
    id: 'q10',
    stageNumber: 4,
    sectionLabel: 'Payment & Data Safety',
    sectionIcon: 'wallet',
    field: 'paymentRequested',
    prompt: 'Have they asked you to pay any money or deposit?',
    inputType: 'single',
    options: [
      'No payment requested',
      'Registration fee',
      'Internship fee',
      'Training fee',
      'Security deposit',
      'Certificate or placement fee',
      'Equipment or onboarding fee',
      'Other payment request',
    ],
    getWarning: (a) => {
      if (!a.paymentRequested || a.paymentRequested === 'No payment requested') return null;
      if (a.paymentRequested === 'Training fee') {
        return {
          severity: 'warning',
          message:
            'Legitimate paid courses exist, but verify independently before paying and watch for fake placement promises.',
        };
      }
      return {
        severity: 'critical',
        message:
          'Legitimate employers generally do not require candidates to pay recruitment fees. Verify independently before paying.',
      };
    },
  },
  {
    id: 'q10b',
    stageNumber: 4,
    sectionLabel: 'Payment & Data Safety',
    sectionIcon: 'wallet',
    field: 'trainingFeeRequestedBy',
    prompt: 'Who requested the training fee?',
    inputType: 'single',
    options: [
      'Course or institute directly',
      'Recruiter claiming it is mandatory before joining',
      'Third-party agent or chat contact',
      'Not sure',
    ],
    shouldAsk: (a) => a.paymentRequested === 'Training fee',
    getWarning: (a) =>
      a.trainingFeeRequestedBy === 'Recruiter claiming it is mandatory before joining' ||
      a.trainingFeeRequestedBy === 'Third-party agent or chat contact'
        ? {
            severity: 'critical',
            message:
              'Mandatory pre-joining training fees demanded by a recruiter or agent are a strong indicator of a fee scam.',
          }
        : null,
  },
  {
    id: 'q11',
    stageNumber: 4,
    sectionLabel: 'Payment & Data Safety',
    sectionIcon: 'wallet',
    field: 'guaranteedJobAfterPaidTraining',
    prompt: 'Did they promise a guaranteed job or internship after paying?',
    inputType: 'single',
    options: ['Yes', 'No', 'Not sure'],
    shouldAsk: (a) => Boolean(a.paymentRequested && a.paymentRequested !== 'No payment requested'),
    getWarning: (a) =>
      a.guaranteedJobAfterPaidTraining === 'Yes'
        ? {
            severity: 'critical',
            message:
              'Tying paid fees or training to a guaranteed job is a frequent placement-scam pattern.',
          }
        : null,
  },
  {
    id: 'q12',
    stageNumber: 4,
    sectionLabel: 'Payment & Data Safety',
    sectionIcon: 'wallet',
    field: 'paymentViaPersonalAccount',
    prompt: 'Did they ask for payment to a personal UPI ID, bank account, or individual wallet?',
    inputType: 'single',
    options: ['Yes', 'No', 'Not applicable'],
    shouldAsk: (a) => Boolean(a.paymentRequested && a.paymentRequested !== 'No payment requested'),
    getWarning: (a) =>
      a.paymentViaPersonalAccount === 'Yes'
        ? {
            severity: 'critical',
            message:
              "Do not transfer money to a recruiter's personal UPI ID or bank account.",
          }
        : null,
  },
  {
    id: 'q13',
    stageNumber: 4,
    sectionLabel: 'Payment & Data Safety',
    sectionIcon: 'shield',
    field: 'requestedDocuments',
    prompt: 'Which information or documents are they asking for?',
    helperText: 'Select all that apply.',
    inputType: 'multi',
    options: [
      'Resume',
      'Educational certificates',
      'Government identity document',
      'Bank account details',
      'OTP or UPI PIN',
      'Password',
      'Credit or debit card information',
      'Other',
    ],
    getWarning: (a) => {
      const docs = a.requestedDocuments ?? [];
      const critical = docs.filter(
        (d) => d === 'OTP or UPI PIN' || d === 'Password' || d === 'Credit or debit card information'
      );
      if (critical.length > 0) {
        return {
          severity: 'critical',
          message:
            'Never share your OTP, UPI PIN or password. Stop the interaction.',
        };
      }
      if (docs.includes('Bank account details') || docs.includes('Government identity document')) {
        return {
          severity: 'warning',
          message:
            'Only submit government IDs or bank details through verified official onboarding systems after confirming an authentic offer.',
        };
      }
      return null;
    },
  },
  {
    id: 'q14',
    stageNumber: 4,
    sectionLabel: 'Payment & Data Safety',
    sectionIcon: 'shield',
    field: 'sensitiveInfoBeforeVerification',
    prompt: 'Are they requesting sensitive details before establishing a legitimate hiring process?',
    helperText: 'Early ID or banking requests create identity-theft risk.',
    inputType: 'single',
    options: ['Yes', 'No', 'Not sure'],
    shouldAsk: shouldAskSensitiveInfoTiming,
    getWarning: (a) =>
      a.sensitiveInfoBeforeVerification === 'Yes'
        ? {
            severity: 'critical',
            message:
              'Requesting sensitive documents or banking details before verifying an employer is a major identity-theft risk.',
          }
        : null,
  },
];

export function getVisibleQuestions(answers: CareerGuardAnswers): CareerGuardQuestion[] {
  return CAREER_GUARD_QUESTIONS.filter((q) => (q.shouldAsk ? q.shouldAsk(answers) : true));
}
