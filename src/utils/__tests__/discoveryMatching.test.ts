import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MATCHING_WEIGHTS,
  matchAndRankOpportunities,
  type VerifiedOpportunityRecord,
} from '../jobMatchingEngine';
import {
  interpretQueryWithPluggableAi,
  parseNaturalLanguageSearchIntent,
} from '../searchIntentParser';
import { ALL_COMPANIES } from '../../data/companiesRepository';

const SAMPLE_VERIFIED_RECORDS: VerifiedOpportunityRecord[] = [
  {
    id: 'opp-1',
    companyId: 'COMP-RAZORPAY',
    companyName: 'Razorpay',
    title: 'iOS Developer Intern',
    description: 'Build iOS payments SDK with Swift and SwiftUI. Open to freshers and final-year students in Bengaluru, India. Monthly stipend ₹35,000/mo.',
    jobCategory: 'iOS Development',
    domain: 'Mobile Engineering',
    specialization: 'iOS / Apple Platform',
    requiredSkills: ['iOS', 'Swift', 'SwiftUI'],
    preferredSkills: ['UIKit'],
    experienceLevel: 'Intern',
    minExperienceYears: 0,
    maxExperienceYears: 1,
    opportunityType: 'Internship',
    locationRaw: 'Bengaluru, India',
    country: 'India',
    city: 'Bengaluru',
    workMode: 'Onsite',
    stipendAmount: 35000,
    currency: 'INR',
    compensationRaw: 'stipend ₹35,000/mo',
    originalSourceUrl: 'https://boards-api.greenhouse.io/v1/boards/razorpay/jobs',
    officialApplicationUrl: 'https://boards.greenhouse.io/razorpay/jobs/101',
    sourceType: 'greenhouse_api',
    verificationStatus: 'VERIFIED',
    isActive: true,
    lastVerifiedAt: '2026-12-27T12:00:00Z',
  },
  {
    id: 'opp-2',
    companyId: 'COMP-STRIPE',
    companyName: 'Stripe',
    title: 'Senior iOS Engineer',
    description: '5+ years building high-scale iOS applications in Swift.',
    jobCategory: 'iOS Development',
    domain: 'Mobile Engineering',
    requiredSkills: ['iOS', 'Swift'],
    preferredSkills: [],
    experienceLevel: 'Senior',
    minExperienceYears: 5,
    opportunityType: 'Full-time Job',
    locationRaw: 'San Francisco, United States',
    country: 'United States',
    city: 'San Francisco',
    workMode: 'Hybrid',
    originalSourceUrl: 'https://stripe.com/jobs',
    officialApplicationUrl: 'https://stripe.com/jobs/listing/senior-ios/102',
    sourceType: 'official_career_page',
    verificationStatus: 'VERIFIED',
    isActive: true,
    lastVerifiedAt: '2026-12-27T12:00:00Z',
  },
  {
    id: 'opp-3',
    companyId: 'COMP-VERCEL',
    companyName: 'Vercel',
    title: 'Frontend Developer (React & TypeScript)',
    description: 'Remote engineering role working with React, Next.js, and TypeScript across international distributed teams.',
    jobCategory: 'Frontend Development',
    domain: 'Web Engineering',
    requiredSkills: ['React', 'TypeScript', 'Next.js'],
    preferredSkills: [],
    experienceLevel: 'Mid-level',
    minExperienceYears: 2,
    opportunityType: 'Full-time Job',
    locationRaw: 'Remote - Global',
    country: 'Global',
    workMode: 'Remote',
    originalSourceUrl: 'https://api.ashbyhq.com/posting-api/job-board/vercel',
    officialApplicationUrl: 'https://jobs.ashbyhq.com/vercel/103',
    sourceType: 'ashby_api',
    verificationStatus: 'VERIFIED',
    isActive: true,
    lastVerifiedAt: '2026-12-27T12:00:00Z',
  },
  {
    id: 'opp-4',
    companyId: 'COMP-ACME',
    companyName: 'Acme UI Labs',
    title: 'Product & UI/UX Design Intern',
    description: 'UI/UX design internship in Bangalore crafting mobile interfaces in Figma. Stipend INR 25,000/month.',
    jobCategory: 'UI/UX Design',
    domain: 'Design & Product',
    requiredSkills: ['Figma', 'UI/UX'],
    preferredSkills: [],
    experienceLevel: 'Intern',
    minExperienceYears: 0,
    opportunityType: 'Internship',
    locationRaw: 'Bengaluru, Karnataka, India',
    country: 'India',
    city: 'Bengaluru',
    workMode: 'Hybrid',
    stipendAmount: 25000,
    currency: 'INR',
    compensationRaw: 'Stipend INR 25,000',
    originalSourceUrl: 'https://acme.example.com/careers',
    officialApplicationUrl: 'https://acme.example.com/careers/uiux-intern',
    sourceType: 'jsonld_career_page',
    verificationStatus: 'VERIFIED',
    isActive: true,
    lastVerifiedAt: '2026-12-27T12:00:00Z',
  },
  {
    id: 'opp-5',
    companyId: 'COMP-FRESHJAVA',
    companyName: 'Zoho',
    title: 'Software Developer - Java (Freshers)',
    description: 'Entry-level Java backend developer role for graduates with 0-1 years experience.',
    jobCategory: 'Software Development',
    domain: 'Software Engineering',
    requiredSkills: ['Java', 'SQL'],
    preferredSkills: ['Spring Boot'],
    experienceLevel: 'Fresher / Entry-level',
    minExperienceYears: 0,
    maxExperienceYears: 1,
    opportunityType: 'Graduate / Fresher',
    locationRaw: 'Chennai, India',
    country: 'India',
    city: 'Chennai',
    workMode: 'Onsite',
    originalSourceUrl: 'https://zoho.com/careers',
    officialApplicationUrl: 'https://zoho.com/careers/java-fresher',
    sourceType: 'official_career_page',
    verificationStatus: 'VERIFIED',
    isActive: true,
    lastVerifiedAt: '2026-12-27T12:00:00Z',
  },
  {
    id: 'opp-6',
    companyId: 'COMP-DATA',
    companyName: 'Razorpay',
    title: 'Data Analyst',
    description: 'Analyze payment funnels using Python and SQL across merchant datasets.',
    jobCategory: 'Data Science & Analytics',
    domain: 'Data & Analytics',
    requiredSkills: ['Python', 'SQL'],
    preferredSkills: ['Tableau'],
    experienceLevel: 'Fresher / Entry-level',
    minExperienceYears: 0,
    opportunityType: 'Full-time Job',
    locationRaw: 'Bengaluru, India',
    country: 'India',
    city: 'Bengaluru',
    workMode: 'Hybrid',
    originalSourceUrl: 'https://boards-api.greenhouse.io/v1/boards/razorpay/jobs',
    officialApplicationUrl: 'https://boards.greenhouse.io/razorpay/jobs/106',
    sourceType: 'greenhouse_api',
    verificationStatus: 'VERIFIED',
    isActive: true,
    lastVerifiedAt: '2026-12-27T12:00:00Z',
  },
  {
    id: 'opp-expired',
    companyId: 'COMP-OLD',
    companyName: 'Old Corp',
    title: 'iOS Developer Intern',
    description: 'Expired listing from 2020.',
    jobCategory: 'iOS Development',
    domain: 'Mobile Engineering',
    requiredSkills: ['iOS', 'Swift'],
    preferredSkills: [],
    experienceLevel: 'Intern',
    minExperienceYears: 0,
    opportunityType: 'Internship',
    country: 'India',
    city: 'Bengaluru',
    workMode: 'Remote',
    applicationDeadline: '2020-01-01T00:00:00Z',
    originalSourceUrl: 'https://oldcorp.example.com/careers',
    officialApplicationUrl: 'https://oldcorp.example.com/careers/expired',
    sourceType: 'official_career_page',
    verificationStatus: 'VERIFIED',
    isActive: true,
  },
  {
    id: 'opp-unverified',
    companyId: 'COMP-UNV',
    companyName: 'Suspect Corp',
    title: 'Remote React Developer',
    description: 'Unverified destination',
    jobCategory: 'Frontend Development',
    requiredSkills: ['React'],
    preferredSkills: [],
    workMode: 'Remote',
    opportunityType: 'Full-time Job',
    originalSourceUrl: 'https://suspect.example.com/careers',
    officialApplicationUrl: 'https://bit.ly/not-official',
    sourceType: 'official_career_page',
    verificationStatus: 'UNVERIFIED',
    isActive: true,
  },
];

describe('Discovery AI Matching Engine — 10 Mandatory Scenarios', () => {
  it('1. iOS internship for freshers in India', () => {
    const intent = parseNaturalLanguageSearchIntent('Find iOS developer internships for freshers in India.');
    const ranked = matchAndRankOpportunities(SAMPLE_VERIFIED_RECORDS, intent, ALL_COMPANIES);
    expect(ranked.opportunities.map((r) => r.opportunity.id)).toEqual(['opp-1']);
    expect(ranked.opportunities[0].whyMatches).toMatch(/iOS/i);
    expect(ranked.opportunities[0].whyMatches).toMatch(/Swift/i);
  });

  it('2. Remote React developer jobs', () => {
    const intent = parseNaturalLanguageSearchIntent('Remote frontend developer jobs requiring React.');
    const ranked = matchAndRankOpportunities(SAMPLE_VERIFIED_RECORDS, intent, ALL_COMPANIES);
    expect(ranked.opportunities.map((r) => r.opportunity.id)).toEqual(['opp-3']);
    expect(ranked.opportunities[0].relevanceScore).toBeGreaterThanOrEqual(80);
  });

  it('3. Java jobs without experience', () => {
    const intent = parseNaturalLanguageSearchIntent('Java developer jobs for candidates with no experience.');
    const ranked = matchAndRankOpportunities(SAMPLE_VERIFIED_RECORDS, intent, ALL_COMPANIES);
    expect(ranked.opportunities.map((r) => r.opportunity.id)).toEqual(['opp-5']);
  });

  it('4. UI/UX internships in Bangalore', () => {
    const intent = parseNaturalLanguageSearchIntent('UI/UX design internships in Bangalore.');
    expect(intent.city).toBe('Bengaluru');
    expect(intent.country).toBe('India');
    const ranked = matchAndRankOpportunities(SAMPLE_VERIFIED_RECORDS, intent, ALL_COMPANIES);
    expect(ranked.opportunities.map((r) => r.opportunity.id)).toEqual(['opp-4']);
  });

  it('5. Data analyst jobs requiring Python and SQL', () => {
    const intent = parseNaturalLanguageSearchIntent('Data analyst jobs requiring Python and SQL.');
    expect(intent.requiredSkills).toEqual(expect.arrayContaining(['Python', 'SQL']));
    const ranked = matchAndRankOpportunities(SAMPLE_VERIFIED_RECORDS, intent, ALL_COMPANIES);
    expect(ranked.opportunities.map((r) => r.opportunity.id)).toEqual(['opp-6']);
  });

  it('6. International software engineering jobs', () => {
    const intent = parseNaturalLanguageSearchIntent('International software engineering jobs');
    const ranked = matchAndRankOpportunities(SAMPLE_VERIFIED_RECORDS, intent, ALL_COMPANIES);
    expect(ranked.opportunities.some((r) => r.opportunity.id === 'opp-3' || r.opportunity.id === 'opp-5')).toBe(true);
  });

  it('7. Detects conflicting requirements and prevents contradictory false positives', () => {
    const intent = parseNaturalLanguageSearchIntent('Remote onsite iOS internship for freshers with 8 years experience in Bangalore');
    expect(intent.conflicts.length).toBeGreaterThanOrEqual(2);
    const ranked = matchAndRankOpportunities(SAMPLE_VERIFIED_RECORDS, intent, ALL_COMPANIES);
    expect(ranked.hasZeroVerifiedMatches).toBe(true);
    expect(ranked.opportunities).toEqual([]);
    expect(ranked.conflictNotices.length).toBeGreaterThanOrEqual(2);
  });

  it('8. Zero matching opportunities returns exact honest empty message + relevant company pages separately', () => {
    const intent = parseNaturalLanguageSearchIntent('Mechanical engineering internships with a stipend in Bengaluru');
    expect(intent.mandatoryConstraints.stipendRequired).toBe(true);
    const ranked = matchAndRankOpportunities(SAMPLE_VERIFIED_RECORDS, intent, ALL_COMPANIES);
    expect(ranked.hasZeroVerifiedMatches).toBe(true);
    expect(ranked.emptyStateMessage).toBe('No verified matching opportunities found right now.');
  });

  it('9. Expired official job listing is automatically excluded even if marked VERIFIED', () => {
    const intent = parseNaturalLanguageSearchIntent('iOS internships in India');
    const ranked = matchAndRankOpportunities(SAMPLE_VERIFIED_RECORDS, intent, ALL_COMPANIES);
    expect(ranked.opportunities.some((r) => r.opportunity.id === 'opp-expired')).toBe(false);
  });

  it('10. Unverified or broken/shortened application URL is strictly excluded', () => {
    const intent = parseNaturalLanguageSearchIntent('Remote React developer jobs');
    const ranked = matchAndRankOpportunities(SAMPLE_VERIFIED_RECORDS, intent, ALL_COMPANIES);
    expect(ranked.opportunities.some((r) => r.opportunity.id === 'opp-unverified')).toBe(false);
  });

  it('Supports custom configurable scoring weights and pluggable AI interpreter hook cleanly', async () => {
    expect(DEFAULT_MATCHING_WEIGHTS.roleAndDomain).toBe(0.30);
    expect(DEFAULT_MATCHING_WEIGHTS.skills).toBe(0.25);

    const intent = await interpretQueryWithPluggableAi(
      'Data analyst jobs requiring Python and SQL',
      {},
      async () => ({ preferredSkills: ['Tableau'] }),
    );
    expect(intent.interpreterSource).toBe('pluggable_ai_merged');
    expect(intent.preferredSkills).toContain('Tableau');

    const custom = matchAndRankOpportunities(SAMPLE_VERIFIED_RECORDS, intent, ALL_COMPANIES, {
      skills: 0.70,
      roleAndDomain: 0.15,
      location: 0.15,
      experience: 0,
      opportunityType: 0,
      workMode: 0,
    });
    expect(custom.weightsUsed.skills).toBeCloseTo(0.7, 2);
  });
});
