import { describe, expect, it } from 'vitest';
import type { ActiveOpportunity } from '../../types/activeOpportunity';
import {
  buildContextualOpportunityLinks,
  deriveSourceButtonLabel,
  extractHttpUrlsFromText,
  isDocumentLikeUrl,
  normalizeUrlKey,
  sanitizeOpportunityText,
} from '../activeOpportunityLinks';

function makeUidaiLiveOpportunity(
  overrides: Partial<ActiveOpportunity> = {},
): ActiveOpportunity {
  return {
    id: 'e0ff49f6-da50-4e8f-ba9d-4e612995c828',
    slug: 'uidai-technology-centre-uidai-bengaluru-internship-programme-2026-e0ff49f6',
    companyId: null,
    title: 'UIDAI Bengaluru Internship Programme 2026',
    companyName: 'UIDAI Technology Centre',
    opportunityType: 'Internship',
    location: 'Bengaluru',
    salaryMin: null,
    salaryMax: null,
    compensationCurrency: 'INR',
    compensationPeriod: null,
    compensationStatus: 'Not disclosed',
    applicationStart: null,
    applicationEnd: '2027-01-04',
    sourceName: 'UIDAI LinkedIn Announcement',
    sourceUrl: 'https://lnkd.in/p/g-_Ax2Ep',
    applicationUrl:
      'https://docs.google.com/forms/d/e/1FAIpQLSc9Mz9PK8y8Sfob4MEhZI_UY1zcYVUpAV01XRo3IIWAw44dMA/viewform',
    description:
      'UIDAI Technology Centre in Bengaluru has announced the Internship Programme 2026. The official announcement mentions an attractive stipend without disclosing an exact numerical figure or opening date. Refer to official details link: https://lnkd.in/dtxkaBTb',
    eligibility:
      'Refer to the official UIDAI Technology Centre announcement and details link (https://lnkd.in/dtxkaBTb) for full eligibility criteria.',
    status: 'Active',
    approvedAt: '2026-12-30T10:00:00Z',
    createdAt: '2026-12-30T09:50:00Z',
    updatedAt: '2026-12-30T10:00:00Z',
    ...overrides,
  };
}

describe('activeOpportunityLinks — Contextual Binding & Deduplication', () => {
  it('binds UIDAI links cleanly without repeating URLs across prose or sections', () => {
    const uidai = makeUidaiLiveOpportunity();
    const bundle = buildContextualOpportunityLinks(uidai);

    // 1. Primary application & official source appear in distinct primary/secondary roles
    expect(bundle.applyLink?.url).toBe(uidai.applicationUrl);
    expect(bundle.applyLink?.label).toBe('Apply on Official Website');
    expect(bundle.applyLink?.variant).toBe('primary');

    expect(bundle.sourceLink?.url).toBe('https://lnkd.in/p/g-_Ax2Ep');
    expect(bundle.sourceLink?.label).toBe('Official UIDAI Announcement');
    expect(bundle.sourceLink?.variant).toBe('secondary');

    // 2. Programme details URL https://lnkd.in/dtxkaBTb appears ONCE under Programme Details ONLY
    expect(bundle.programmeDetailsLinks).toHaveLength(1);
    expect(bundle.programmeDetailsLinks[0].url).toBe('https://lnkd.in/dtxkaBTb');
    expect(bundle.programmeDetailsLinks[0].label).toBe('View Programme Details');

    // 3. Same URL in eligibility MUST BE DEDUPLICATED and NOT repeated under Eligibility
    expect(bundle.eligibilityLinks).toHaveLength(0);
    expect(bundle.documentLinks).toHaveLength(0);
    expect(bundle.organizationLink).toBeNull();

    // 4. Narrative text has ZERO raw https:// URLs
    const allRenderedText = [
      ...bundle.cleanedDescriptionParagraphs,
      ...bundle.cleanedEligibilityItems,
    ].join('\n');
    expect(allRenderedText).not.toMatch(/https?:\/\//i);
    expect(bundle.cleanedDescriptionParagraphs[0]).toContain(
      'UIDAI Technology Centre in Bengaluru has announced the Internship Programme 2026.',
    );
    expect(bundle.cleanedEligibilityItems[0]).toBe(
      'Refer to the official UIDAI Technology Centre announcement and programme details for full eligibility criteria.',
    );
  });

  it('deduplicates identical URLs across fields (source == details == eligibility)', () => {
    const sharedAnnouncement = 'https://lnkd.in/p/g-_Ax2Ep';
    const opp = makeUidaiLiveOpportunity({
      sourceUrl: `${sharedAnnouncement}/?utm_source=share`,
      detailsUrl: sharedAnnouncement,
      eligibilityUrl: sharedAnnouncement,
      description: `Official announcement published on LinkedIn. Details link: ${sharedAnnouncement}`,
      eligibility: `See eligibility at ${sharedAnnouncement}`,
    });

    const bundle = buildContextualOpportunityLinks(opp);

    // Claimed once under Official Source; omitted everywhere else
    expect(bundle.sourceLink).not.toBeNull();
    expect(bundle.programmeDetailsLinks).toHaveLength(0);
    expect(bundle.eligibilityLinks).toHaveLength(0);
    expect(bundle.documentLinks).toHaveLength(0);
    expect(bundle.cleanedDescriptionParagraphs[0]).toBe(
      'Official announcement published on LinkedIn.',
    );
    expect(bundle.cleanedEligibilityItems[0]).toBe(
      'Refer to the official source announcement for complete eligibility criteria.',
    );
  });

  it('deduplicates when applicationUrl and sourceUrl are identical', () => {
    const opp = makeUidaiLiveOpportunity({
      sourceName: 'Stripe Careers',
      companyName: 'Stripe',
      sourceUrl: 'https://stripe.com/jobs/listing/backend/123',
      applicationUrl: 'https://stripe.com/jobs/listing/backend/123/',
      organizationUrl: 'https://stripe.com/jobs/listing/backend/123',
    });

    const bundle = buildContextualOpportunityLinks(opp);

    expect(bundle.applyLink?.url).toBe('https://stripe.com/jobs/listing/backend/123/');
    expect(bundle.sourceLink).toBeNull();
    expect(bundle.organizationLink).toBeNull();
  });

  it('maps PDF notifications to documentLinks and distinct portal URLs to eligibility/organization', () => {
    const opp = makeUidaiLiveOpportunity({
      companyName: 'Infosys Limited',
      sourceName: 'Infosys Official Website',
      sourceUrl: 'https://www.infosys.com/careers/off-campus-2026',
      applicationUrl: 'https://careers.infosys.com/apply/12345',
      detailsUrl: 'https://www.infosys.com/careers/programme-overview.html',
      eligibilityUrl: 'https://www.infosys.com/careers/eligibility-rules',
      organizationUrl: 'https://www.infosys.com/careers/',
      documentUrls: ['https://www.infosys.com/careers/notification-2026.pdf'],
      description: 'Infosys is inviting applications from fresh graduates for systems engineering roles.',
      eligibility: 'B.E. / B.Tech graduates from 2025 and 2026 batches with strong problem-solving fundamentals.',
    });

    const bundle = buildContextualOpportunityLinks(opp);

    expect(bundle.applyLink?.url).toBe('https://careers.infosys.com/apply/12345');
    expect(bundle.sourceLink?.url).toBe('https://www.infosys.com/careers/off-campus-2026');
    expect(bundle.programmeDetailsLinks.map((l) => l.url)).toEqual([
      'https://www.infosys.com/careers/programme-overview.html',
    ]);
    expect(bundle.eligibilityLinks.map((l) => l.url)).toEqual([
      'https://www.infosys.com/careers/eligibility-rules',
    ]);
    expect(bundle.documentLinks).toEqual([
      {
        category: 'documents',
        label: 'View Official PDF',
        url: 'https://www.infosys.com/careers/notification-2026.pdf',
        variant: 'subtle',
        isPdf: true,
      },
    ]);
    expect(bundle.organizationLink).toEqual({
      category: 'organization',
      label: 'Official Organization Careers Portal',
      url: 'https://www.infosys.com/careers/',
      variant: 'subtle',
    });
  });

  it('preserves case-sensitive URL shortener tokens during normalization', () => {
    expect(normalizeUrlKey('https://lnkd.in/dtxkaBTb')).not.toBe(
      normalizeUrlKey('https://lnkd.in/dtxkabtb'),
    );
    expect(normalizeUrlKey('https://www.Example.com/careers/?utm_source=linkedin')).toBe(
      'https://example.com/careers',
    );
    expect(normalizeUrlKey('javascript:alert(1)')).toBeNull();
  });

  it('detects document URLs and derives clear contextual labels', () => {
    expect(isDocumentLikeUrl('https://uidai.gov.in/files/internship-2026.pdf')).toBe(true);
    expect(isDocumentLikeUrl('https://lnkd.in/dtxkaBTb')).toBe(false);

    expect(
      deriveSourceButtonLabel(
        'UIDAI LinkedIn Announcement',
        'https://lnkd.in/p/g-_Ax2Ep',
        'UIDAI Technology Centre',
      ),
    ).toBe('Official UIDAI Announcement');

    expect(
      deriveSourceButtonLabel(
        'Gazette Recruitment Circular',
        'https://nic.in/circular',
        'National Informatics Centre',
      ),
    ).toBe('Official Notification');

    expect(
      deriveSourceButtonLabel(
        'Engineering Team LinkedIn',
        'https://linkedin.com/posts/abc',
        'VeryLongOrganizationNameThatExceedsCompactLimit Pvt Ltd',
      ),
    ).toBe('Original LinkedIn Post');
  });

  it('extracts and cleans inline URLs without damaging valid narrative text', () => {
    const sample =
      'Selected interns work on core platform services. Check PDF at https://example.org/brochure.pdf and apply online.';
    expect(extractHttpUrlsFromText(sample)).toEqual(['https://example.org/brochure.pdf']);
    expect(sanitizeOpportunityText(sample)).toBe(
      'Selected interns work on core platform services. Check PDF and apply online.',
    );
  });
});
