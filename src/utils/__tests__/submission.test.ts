import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { submitActiveOpportunity, submitOpportunity } from '../../services/submissionService';

// Mock localStorage for node test environment
const storageMock: Record<string, string> = {};
const localStorageMock = {
  getItem: (key: string) => storageMock[key] ?? null,
  setItem: (key: string, value: string) => {
    storageMock[key] = value;
  },
  removeItem: (key: string) => {
    delete storageMock[key];
  },
  clear: () => {
    Object.keys(storageMock).forEach((k) => delete storageMock[k]);
  },
};
vi.stubGlobal('localStorage', localStorageMock);

describe('Opportunity Submission Service & Google Sheets Integration', () => {
  beforeEach(() => {
    localStorageMock.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    localStorageMock.clear();
    vi.restoreAllMocks();
  });

  it('rejects submissions with invalid or missing email', async () => {
    const emptyEmail = await submitOpportunity({
      submissionType: 'submit',
      email: '   ',
      companyName: 'Infosys',
      officialUrl: 'https://careers.infosys.com',
      message: 'IT services major.',
    });
    expect(emptyEmail.success).toBe(false);
    expect(emptyEmail.error?.message).toContain('valid email address');

    const invalidEmail = await submitOpportunity({
      submissionType: 'submit',
      email: 'not-an-email',
      companyName: 'Infosys',
      officialUrl: 'https://careers.infosys.com',
      message: 'IT services major.',
    });
    expect(invalidEmail.success).toBe(false);
    expect(invalidEmail.error?.message).toContain('valid email address');
  });

  it('rejects submissions with missing company name', async () => {
    const result = await submitOpportunity({
      submissionType: 'submit',
      email: 'test@example.com',
      companyName: '   ',
      officialUrl: 'https://careers.infosys.com',
      message: 'IT services major.',
    });
    expect(result.success).toBe(false);
    expect(result.error?.message).toContain('Company name is required');
  });

  it('rejects submissions with invalid or missing career URL for submit/report types', async () => {
    const emptyUrl = await submitOpportunity({
      submissionType: 'submit',
      email: 'test@example.com',
      companyName: 'Google',
      officialUrl: '   ',
      message: 'Tech giant.',
    });
    expect(emptyUrl.success).toBe(false);
    expect(emptyUrl.error?.message).toContain('valid HTTPS URL');

    const invalidUrl = await submitOpportunity({
      submissionType: 'submit',
      email: 'test@example.com',
      companyName: 'Google',
      officialUrl: 'not_a_valid_url',
      message: 'Tech giant.',
    });
    expect(invalidUrl.success).toBe(false);
    expect(invalidUrl.error?.message).toContain('valid HTTPS URL');
  });

  it('allows general feedback submissions without a career URL', async () => {
    const feedbackResult = await submitOpportunity({
      submissionType: 'feedback',
      email: 'user@example.com',
      companyName: 'Search Filter Suggestion',
      officialUrl: '',
      message: 'Please add more remote design roles.',
    });
    expect(feedbackResult.success).toBe(true);
    expect(feedbackResult.persisted).toBe('local_queued');
  });

  it('rejects submissions with empty message or details', async () => {
    const result = await submitOpportunity({
      submissionType: 'submit',
      email: 'test@example.com',
      companyName: 'Razorpay',
      officialUrl: 'https://razorpay.com/jobs',
      message: '   ',
    });
    expect(result.success).toBe(false);
    expect(result.error?.message).toContain('brief description or context');
  });

  it('saves to localStorage queue when in offline fallback mode', async () => {
    const result = await submitOpportunity({
      submissionType: 'submit',
      fullName: 'Vikram Mehta',
      email: 'vikram@example.com',
      companyName: 'Swiggy',
      officialUrl: 'https://careers.swiggy.com',
      message: 'Food delivery and quick commerce leader in India.',
    });

    expect(result.success).toBe(true);
    expect(result.persisted).toBe('local_queued');
    expect(result.submissionId).toMatch(/^SUB-\d{8}-\d{4}$/);

    const queued = JSON.parse(localStorageMock.getItem('of_pending_submissions') || '[]');
    expect(queued.length).toBe(1);
    expect(queued[0].companyName).toBe('Swiggy');
    expect(queued[0].email).toBe('vikram@example.com');
  });

  it('normalizes and trims whitespace from all fields', async () => {
    await submitOpportunity({
      submissionType: 'submit',
      fullName: '  Pooja Hegde  ',
      email: '  POOJA@EXAMPLE.COM  ',
      companyName: '  Zomato  ',
      officialUrl: '  https://www.zomato.com/careers  ',
      message: '  Restaurant discovery and food delivery.  ',
    });

    const queued = JSON.parse(localStorageMock.getItem('of_pending_submissions') || '[]');
    expect(queued[0].fullName).toBe('Pooja Hegde');
    expect(queued[0].email).toBe('pooja@example.com');
    expect(queued[0].companyName).toBe('Zomato');
    expect(queued[0].officialUrl).toBe('https://www.zomato.com/careers');
    expect(queued[0].message).toBe('Restaurant discovery and food delivery.');
  });

  it('queues UIDAI Bengaluru Internship Programme 2026 as Pending, rejects duplicates, and strips undisclosed numbers', async () => {
    const uidaiRes = await submitActiveOpportunity({
      companyName: 'UIDAI Technology Centre',
      title: 'UIDAI Bengaluru Internship Programme 2026',
      opportunityType: 'Internship',
      location: 'Bengaluru',
      compensationStatus: 'Not disclosed',
      salaryMin: 99999, // Must be cleared to null when Not disclosed
      salaryMax: 99999,
      compensationPeriod: 'monthly',
      applicationStart: null,
      applicationEnd: '2027-01-04',
      sourceName: 'UIDAI LinkedIn Announcement',
      sourceUrl: 'https://lnkd.in/p/g-_Ax2Ep',
      applicationUrl: 'https://lnkd.in/d53WBznY',
      eligibility: 'Refer to official announcement details link (https://lnkd.in/dtxkaBTb).',
      description: 'UIDAI Technology Centre in Bengaluru Internship Programme 2026 with attractive stipend.',
      email: 'curator@example.com',
    });

    expect(uidaiRes.success).toBe(true);
    expect(uidaiRes.submissionId).toMatch(/^SUB-/);

    const queued = JSON.parse(localStorageMock.getItem('of_pending_submissions') || '[]');
    expect(queued).toHaveLength(1);
    expect(queued[0].reviewStatus).toBe('Pending');
    expect(queued[0].salaryMin).toBeNull();
    expect(queued[0].salaryMax).toBeNull();
    expect(queued[0].applicationStart).toBeNull();
    expect(queued[0].applicationEnd).toBe('2027-01-04');

    // Duplicate submission must be rejected cleanly
    const dupRes = await submitActiveOpportunity({
      companyName: '  uidai technology centre ',
      title: 'UIDAI Bengaluru Internship Programme 2026',
      opportunityType: 'Internship',
      location: 'Bengaluru',
      compensationStatus: 'Not disclosed',
      applicationEnd: '2027-01-04',
      sourceName: 'UIDAI LinkedIn Announcement',
      sourceUrl: 'https://lnkd.in/p/g-_Ax2Ep',
      applicationUrl: 'https://lnkd.in/d53WBznY',
      eligibility: 'Same criteria',
      description: 'Duplicate submission test for UIDAI Bengaluru Internship Programme 2026.',
      email: 'curator@example.com',
    });
    expect(dupRes.success).toBe(false);
    expect(dupRes.error?.message).toContain('already submitted');
  });
});
