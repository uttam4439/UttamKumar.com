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
  { stepNumber: 1, shortLabel: 'Opportunity', title: 'Opportunity Details', icon: 'building' },
  { stepNumber: 2, shortLabel: 'Recruiter', title: 'Recruiter Identity', icon: 'mail' },
  { stepNumber: 3, shortLabel: 'Process', title: 'Hiring Process', icon: 'briefcase' },
  { stepNumber: 4, shortLabel: 'Payments', title: 'Payment & Fees', icon: 'wallet' },
  { stepNumber: 5, shortLabel: 'Data Safety', title: 'Information & Documents', icon: 'shield' },
  { stepNumber: 6, shortLabel: 'Verify URL', title: 'Source Verification', icon: 'link' },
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

const NON_EMAIL_CHANNELS = new Set(['WhatsApp', 'Telegram', 'Phone call', 'LinkedIn']);

export const CAREER_GUARD_QUESTIONS: CareerGuardQuestion[] = [
  // Stage 1: Opportunity Information
  {
    id: 'q1',
    stageNumber: 1,
    sectionLabel: 'Opportunity Details',
    sectionIcon: 'building',
    field: 'opportunityType',
    prompt: 'What type of opportunity did you receive?',
    helperText: 'Select the category that best matches the offer or message you received.',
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
              'Legitimate educational programmes exist, while some schemes attach fake placement guarantees to paid courses. The next steps help separate them.',
          }
        : a.opportunityType === 'Work from home'
        ? {
            severity: 'info',
            message:
              'Remote and work-from-home roles are commonly targeted by task-based or deposit scams—verify the employer source carefully.',
          }
        : null,
  },
  {
    id: 'q2',
    stageNumber: 1,
    sectionLabel: 'Opportunity Details',
    sectionIcon: 'building',
    field: 'companyName',
    prompt: 'Which company or organization is offering it?',
    helperText: 'Used to compare against verified corporate domains in Opportunity Finder.',
    inputType: 'text',
    placeholder: 'e.g., Infosys, Razorpay, TCS',
  },
  {
    id: 'q3',
    stageNumber: 1,
    sectionLabel: 'Opportunity Details',
    sectionIcon: 'building',
    field: 'discoverySource',
    prompt: 'Where did you find this opportunity?',
    helperText: 'Where you first saw the posting helps evaluate impersonation risk.',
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
            severity: 'warning',
            message: `Opportunities shared via ${a.discoverySource} carry higher impersonation risk and should be verified on the company's official website.`,
          }
        : null,
  },

  // Stage 2: Recruiter Identity
  {
    id: 'q4',
    stageNumber: 2,
    sectionLabel: 'Recruiter Communication',
    sectionIcon: 'mail',
    field: 'contactChannel',
    prompt: 'How did the recruiter contact you?',
    helperText: 'Corporate hiring teams typically communicate through verified domain emails or official portals.',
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
              'Corporate recruiters rarely hire exclusively from free @gmail.com or @outlook.com addresses. Verify sender identity carefully.',
          }
        : a.contactChannel === 'WhatsApp' || a.contactChannel === 'Telegram'
        ? {
            severity: 'warning',
            message: `Messages on ${a.contactChannel} cannot be verified against a corporate domain without independent confirmation.`,
          }
        : null,
  },
  {
    id: 'q5',
    stageNumber: 2,
    sectionLabel: 'Recruiter Communication',
    sectionIcon: 'mail',
    field: 'emailDomainMatchesOfficial',
    prompt: "Does the recruiter's email domain match the company's official website?",
    helperText: 'For example, careers@company.com matches company.com, whereas company.hr@gmail.com does not.',
    inputType: 'single',
    options: ['Yes', 'No', "I don't know", 'I was not contacted through email'],
    shouldAsk: (a) => !a.contactChannel || !NON_EMAIL_CHANNELS.has(a.contactChannel),
    getWarning: (a) =>
      a.emailDomainMatchesOfficial === 'No'
        ? {
            severity: 'critical',
            message:
              'An email domain mismatch is a strong indicator of recruiter impersonation.',
          }
        : null,
  },
  {
    id: 'q6',
    stageNumber: 2,
    sectionLabel: 'Company Verification',
    sectionIcon: 'building',
    field: 'listedOnOfficialSite',
    prompt: "Can you find the recruiter or job opening on the company's official website?",
    helperText: 'Checking the employer careers page confirms whether a role is publicly listed.',
    inputType: 'single',
    options: ['Yes', 'No', "I couldn't find it", "I haven't checked"],
    getWarning: (a) =>
      a.listedOnOfficialSite === 'No' || a.listedOnOfficialSite === "I couldn't find it"
        ? {
            severity: 'warning',
            message:
              'If the opening is missing from the official site, confirm directly via the company’s listed corporate contact.',
          }
        : null,
  },

  // Stage 3: Hiring Process
  {
    id: 'q7',
    stageNumber: 3,
    sectionLabel: 'Recruitment Process',
    sectionIcon: 'briefcase',
    field: 'recruitmentProcess',
    prompt: 'What recruitment process did they follow?',
    helperText: 'Legitimate hiring evaluates candidates before issuing an official offer.',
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
              'Direct offers without interviews or solely after document collection are strong indicators of fraudulent recruitment.',
          }
        : a.recruitmentProcess === 'Selection through a Google Form'
        ? {
            severity: 'warning',
            message:
              'Selection conducted solely via a Google Form without official domain confirmation requires verification.',
          }
        : null,
  },
  {
    id: 'q7b',
    stageNumber: 3,
    sectionLabel: 'Third-Party Form Check',
    sectionIcon: 'link',
    field: 'googleFormOnOfficialSite',
    prompt: "Is the Google Form linked directly from the company's official website?",
    helperText: 'Third-party forms can be created by anyone unless explicitly linked from a verified corporate page.',
    inputType: 'single',
    options: ['Yes', 'No', "I don't know"],
    shouldAsk: (a) => a.recruitmentProcess === 'Selection through a Google Form',
    getWarning: (a) =>
      a.googleFormOnOfficialSite === 'No' || a.googleFormOnOfficialSite === "I don't know"
        ? {
            severity: 'warning',
            message:
              'A standalone Google Form not linked from the company website cannot verify employer authenticity.',
          }
        : null,
  },
  {
    id: 'q8',
    stageNumber: 3,
    sectionLabel: 'Recruitment Process',
    sectionIcon: 'briefcase',
    field: 'promisedGuaranteedOrHighSalary',
    prompt: 'Did they promise guaranteed selection or an unusually high salary without evaluating your skills?',
    helperText: 'Genuine roles require assessment and offer compensation aligned with role scope.',
    inputType: 'single',
    options: ['Yes', 'No', 'Not sure'],
    getWarning: (a) =>
      a.promisedGuaranteedOrHighSalary === 'Yes'
        ? {
            severity: 'critical',
            message:
              'Promises of guaranteed selection or inflated pay without skill assessment are common scam tactics.',
          }
        : null,
  },
  {
    id: 'q9',
    stageNumber: 3,
    sectionLabel: 'Recruitment Process',
    sectionIcon: 'briefcase',
    field: 'pressuredImmediateAcceptance',
    prompt: 'Are they pressuring you to accept the offer immediately?',
    helperText: 'Urgent countdown deadlines are often used to prevent candidates from verifying an offer.',
    inputType: 'single',
    options: ['Yes', 'No', 'Not sure'],
    getWarning: (a) =>
      a.pressuredImmediateAcceptance === 'Yes'
        ? {
            severity: 'warning',
            message:
              'Artificial urgency ("respond within 2 hours or lose your slot") is a common red flag.',
          }
        : null,
  },

  // Stage 4: Payment and Fees
  {
    id: 'q10',
    stageNumber: 4,
    sectionLabel: 'Payment and Fees',
    sectionIcon: 'wallet',
    field: 'paymentRequested',
    prompt: 'Has anyone asked you to pay money to get this opportunity?',
    helperText: 'Legitimate recruitment should be independently verified before you make any payment.',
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
            'Upfront recruitment or internship fees are a significant warning sign and should be independently verified. Paid educational courses are not automatically scams if no deceptive job guarantee is tied to payment.',
        };
      }
      return {
        severity: 'critical',
        message:
          'Upfront recruitment, registration, internship, security deposit, certificate, or onboarding fees are a significant warning sign and should be independently verified.',
      };
    },
  },
  {
    id: 'q10b',
    stageNumber: 4,
    sectionLabel: 'Payment and Fees',
    sectionIcon: 'wallet',
    field: 'trainingFeeRequestedBy',
    prompt: 'Who requested the training fee?',
    helperText: 'Distinguishing between independent course providers and recruiters helps evaluate intent.',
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
              'Mandatory pre-joining training fees demanded by a recruiter or third-party agent are a major hiring scam indicator.',
          }
        : null,
  },
  {
    id: 'q11',
    stageNumber: 4,
    sectionLabel: 'Payment and Fees',
    sectionIcon: 'wallet',
    field: 'guaranteedJobAfterPaidTraining',
    prompt: 'Did they promise a guaranteed job or internship after completing paid training?',
    helperText: 'Genuine training programs teach skills without guaranteeing placement in exchange for fees.',
    inputType: 'single',
    options: ['Yes', 'No', 'Not sure'],
    shouldAsk: (a) => Boolean(a.paymentRequested && a.paymentRequested !== 'No payment requested'),
    getWarning: (a) =>
      a.guaranteedJobAfterPaidTraining === 'Yes'
        ? {
            severity: 'critical',
            message:
              'Bundling paid training with guaranteed placement or stipend is a frequent fee-scam tactic.',
          }
        : null,
  },
  {
    id: 'q12',
    stageNumber: 4,
    sectionLabel: 'Payment and Fees',
    sectionIcon: 'wallet',
    field: 'paymentViaPersonalAccount',
    prompt: 'Did they request payment through a personal UPI ID, bank account or individual wallet?',
    helperText: 'Unverified personal payment handles are virtually impossible to audit or recover.',
    inputType: 'single',
    options: ['Yes', 'No', 'Not applicable'],
    shouldAsk: (a) => Boolean(a.paymentRequested && a.paymentRequested !== 'No payment requested'),
    getWarning: (a) =>
      a.paymentViaPersonalAccount === 'Yes'
        ? {
            severity: 'critical',
            message:
              'Payment requests to a personal UPI ID, individual bank account, or personal wallet are a severe warning sign. Do not pay.',
          }
        : null,
  },

  // Stage 5: Data Safety & Additional Details
  {
    id: 'q13',
    stageNumber: 5,
    sectionLabel: 'Personal Information & Documents',
    sectionIcon: 'shield',
    field: 'requestedDocuments',
    prompt: 'What information or documents are they requesting?',
    helperText: 'Select all options that apply.',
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
          message: `Security alert: No legitimate hiring process asks for ${critical.join(', ')}. Never share OTPs, passwords, UPI PINs, or card details anywhere (including CareerGuard).`,
        };
      }
      if (docs.includes('Bank account details') || docs.includes('Government identity document')) {
        return {
          severity: 'warning',
          message:
            'Bank details and government IDs should only be submitted through verified corporate onboarding systems after confirming an authentic offer.',
        };
      }
      return null;
    },
  },
  {
    id: 'q14',
    stageNumber: 5,
    sectionLabel: 'Data Safety Check',
    sectionIcon: 'shield',
    field: 'sensitiveInfoBeforeVerification',
    prompt: 'Are they requesting sensitive information before verifying your identity or establishing a legitimate recruitment process?',
    helperText: 'Early collection of IDs or banking credentials poses identity-theft risk.',
    inputType: 'single',
    options: ['Yes', 'No', 'Not sure'],
    getWarning: (a) =>
      a.sensitiveInfoBeforeVerification === 'Yes'
        ? {
            severity: 'critical',
            message:
              'Demanding sensitive personal documents prior to legitimate interviews is a warning sign for identity theft.',
          }
        : null,
  },
  {
    id: 'q15',
    stageNumber: 5,
    sectionLabel: 'Additional Context',
    sectionIcon: 'shield',
    field: 'additionalDetails',
    prompt: 'Describe anything unusual about this opportunity or recruitment process.',
    helperText: 'Optional — skip if you have already covered everything above.',
    privacyWarning:
      'Remove personal details, phone numbers, email addresses, ID numbers, and confidential text before writing or pasting here.',
    inputType: 'textarea',
    placeholder:
      'Optional notes (e.g., recruiter asked for ₹1,200 registration fee after WhatsApp message)...',
  },
];

export function getVisibleQuestions(answers: CareerGuardAnswers): CareerGuardQuestion[] {
  return CAREER_GUARD_QUESTIONS.filter((q) => (q.shouldAsk ? q.shouldAsk(answers) : true));
}
