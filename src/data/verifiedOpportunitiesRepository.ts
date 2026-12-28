import type { ExperienceLevel, Job, JobType, WorkMode } from '../types/job.ts';
import rawVerifiedOpportunities from './verifiedOpportunities.json';
import type { CategoryPageDefinition } from './categoryPages.ts';
import {
  isOpportunityEligibleForPublicPage,
  type VerifiedOpportunityEntry,
} from '../utils/jobPostingSeo.ts';

export const ALL_VERIFIED_OPPORTUNITIES: VerifiedOpportunityEntry[] =
  rawVerifiedOpportunities as VerifiedOpportunityEntry[];

export function getActiveVerifiedOpportunities(
  referenceTimeMs = Date.now(),
): VerifiedOpportunityEntry[] {
  return ALL_VERIFIED_OPPORTUNITIES.filter((opp) =>
    isOpportunityEligibleForPublicPage(opp, referenceTimeMs),
  );
}

export const VERIFIED_OPPORTUNITIES: VerifiedOpportunityEntry[] =
  getActiveVerifiedOpportunities();

export function resolveOpportunityParam(
  param: string | undefined,
  opportunities: readonly VerifiedOpportunityEntry[] = ALL_VERIFIED_OPPORTUNITIES,
): {
  opportunity: VerifiedOpportunityEntry | undefined;
  matchedBy: 'slug' | 'id' | null;
  needsRedirect: boolean;
} {
  const clean = (param || '').trim().toLowerCase();
  if (!clean) {
    return { opportunity: undefined, matchedBy: null, needsRedirect: false };
  }

  const bySlug = opportunities.find((o) => o.slug.toLowerCase() === clean);
  if (bySlug) {
    return {
      opportunity: bySlug,
      matchedBy: 'slug',
      needsRedirect: (param || '').trim() !== bySlug.slug,
    };
  }

  const byId = opportunities.find((o) => o.id.toLowerCase() === clean);
  if (byId) {
    return {
      opportunity: byId,
      matchedBy: 'id',
      needsRedirect: true,
    };
  }

  return { opportunity: undefined, matchedBy: null, needsRedirect: false };
}

export function getVerifiedOpportunityPath(opp: Pick<VerifiedOpportunityEntry, 'slug'>): string {
  return `/opportunities/${opp.slug}`;
}

/**
 * Matches verified active opportunities relevant to a curated domain/category hub.
 * Uses strict domain, skill, work mode, and opportunity type matching without fabrication.
 */
export function filterVerifiedOpportunitiesForCategory(
  opportunities: readonly VerifiedOpportunityEntry[],
  definition: Pick<CategoryPageDefinition, 'slug' | 'matchRule'> & {
    matchRule: CategoryPageDefinition['matchRule'] & { skills?: string[] };
  },
  referenceTimeMs = Date.now(),
): VerifiedOpportunityEntry[] {
  const active = opportunities.filter((opp) =>
    isOpportunityEligibleForPublicPage(opp, referenceTimeMs),
  );

  const slug = definition.slug;
  const { categories = [], industries = [], workModes = [], skills = [] } = definition.matchRule;

  return active.filter((opp) => {
    const titleLow = opp.title.toLowerCase();
    const catLow = (opp.jobCategory || '').toLowerCase();
    const domLow = (opp.domain || '').toLowerCase();
    const skillSet = new Set(opp.requiredSkills.map((s) => s.toLowerCase()));

    if (slug === 'internships' || categories.includes('Internships')) {
      return opp.opportunityType === 'Internship' || /\bintern\b/.test(titleLow);
    }

    if (slug === 'fresher-opportunities') {
      return (
        opp.experienceLevel === 'Fresher / Entry-level' ||
        opp.experienceLevel === 'Intern' ||
        opp.opportunityType === 'Graduate / Fresher' ||
        (opp.minExperienceYears != null && opp.minExperienceYears <= 1)
      );
    }

    if (slug === 'remote-opportunities' || workModes.includes('Remote')) {
      return (opp.workMode || '').toLowerCase() === 'remote';
    }

    if (slug === 'java-developer') {
      return (
        skillSet.has('java') ||
        /\bjava\b(?!script)/i.test(titleLow) ||
        /\bjava\b(?!script)/i.test(opp.description)
      );
    }

    if (slug === 'mobile-development') {
      return (
        skillSet.has('ios') ||
        skillSet.has('swift') ||
        skillSet.has('android') ||
        skillSet.has('kotlin') ||
        skillSet.has('react native') ||
        skillSet.has('flutter') ||
        ['mobile application development', 'ios development', 'android development'].includes(catLow) ||
        /\b(ios|android|mobile|swift|kotlin)\b/i.test(titleLow)
      );
    }

    if (slug === 'web-development') {
      return (
        skillSet.has('react') ||
        skillSet.has('next.js') ||
        ['web development', 'frontend development'].includes(catLow) ||
        /\b(front[- ]?end|web engineer|react)\b/i.test(titleLow)
      );
    }

    if (slug === 'ai-machine-learning') {
      return (
        catLow === 'artificial intelligence & machine learning' ||
        skillSet.has('ai') ||
        skillSet.has('machine learning') ||
        skillSet.has('llm') ||
        /\b(ai\b|ml\b|machine learning|llm|deep learning)\b/i.test(titleLow)
      );
    }

    if (slug === 'data-science') {
      return (
        catLow === 'data science & analytics' ||
        /\b(data analy|analytics|data scien|bi analyst)\b/i.test(titleLow)
      );
    }

    if (slug === 'design') {
      return (
        catLow === 'ui/ux design' ||
        catLow === 'graphic design' ||
        skillSet.has('figma') ||
        /\b(design|ui\/ux|ux)\b/i.test(titleLow)
      );
    }

    if (skills.some((sk) => skillSet.has(sk.toLowerCase()))) {
      return true;
    }

    if (
      categories.some(
        (c) => c.toLowerCase() === catLow || c.toLowerCase() === domLow,
      )
    ) {
      return true;
    }

    if (
      industries.length > 0 &&
      (industries.includes(opp.companyIndustry || '') ||
        industries.includes(opp.domain || ''))
    ) {
      return true;
    }

    return false;
  });
}

function normalizeOppJobType(opp: VerifiedOpportunityEntry): JobType {
  const combined = `${opp.opportunityType || ''} ${opp.employmentType || ''} ${opp.title}`.toLowerCase();
  if (/\bintern\b|\binternship\b/.test(combined)) return 'Internship';
  if (/part[- ]?time/.test(combined)) return 'Part-time';
  if (/contract|freelance/.test(combined)) return 'Contract';
  return 'Full-time';
}

function normalizeOppExperience(opp: VerifiedOpportunityEntry): ExperienceLevel {
  const combined = `${opp.experienceLevel || ''} ${opp.experienceRaw || ''} ${opp.opportunityType || ''} ${opp.title}`.toLowerCase();
  if (opp.minExperienceYears != null) {
    if (opp.minExperienceYears === 0 && /intern|fresher|grad|entry/.test(combined)) {
      return 'Fresher';
    }
    if (opp.minExperienceYears <= 1) return '0-1 years';
    if (opp.minExperienceYears <= 3) return '1-3 years';
    if (opp.minExperienceYears <= 5) return '3-5 years';
    return '5+ years';
  }
  if (/fresher|grad|intern/.test(combined)) return 'Fresher';
  if (/entry|junior|0-1/.test(combined)) return '0-1 years';
  if (/senior|staff|principal|lead/.test(combined)) return '5+ years';
  if (/mid/.test(combined)) return '1-3 years';
  return '1-3 years';
}

function normalizeOppWorkMode(mode?: string | null): WorkMode {
  const lower = (mode || '').toLowerCase();
  if (lower.includes('remote')) return 'Remote';
  if (lower.includes('hybrid')) return 'Hybrid';
  return 'On-site';
}

/**
 * Maps a real verified Supabase opportunity entry into the directory card Job shape
 * with internal canonical URL `/opportunities/:slug` and isSample = false.
 */
export function mapVerifiedOpportunityToJob(opp: VerifiedOpportunityEntry): Job {
  const skills = Array.from(
    new Set([...(opp.requiredSkills || []), ...(opp.preferredSkills || [])]),
  ).filter(Boolean);

  const location =
    opp.locationRaw ||
    [opp.city, opp.state, opp.country].filter(Boolean).join(', ') ||
    'Listed on Official Portal';

  const postedDate = (opp.postingDate || opp.lastVerifiedAt || opp.lastDiscoveredAt || '2026-01-01').slice(
    0,
    10,
  );
  const lastVerified = (opp.lastVerifiedAt || opp.postingDate || postedDate).slice(0, 10);

  return {
    id: opp.id,
    detailPath: getVerifiedOpportunityPath(opp),
    company: opp.companyName,
    companyLogo: opp.companyLogoUrl,
    role: opp.title,
    category: opp.jobCategory || 'Software Development',
    jobType: normalizeOppJobType(opp),
    experience: normalizeOppExperience(opp),
    location,
    workMode: normalizeOppWorkMode(opp.workMode),
    eligibility: opp.experienceRaw || opp.experienceLevel || 'See official role details',
    skills,
    description: opp.description,
    responsibilities: [],
    requirements: [],
    postedDate,
    applicationDeadline: opp.applicationDeadline ? opp.applicationDeadline.slice(0, 10) : null,
    lastVerified,
    status: opp.verificationStatus === 'VERIFIED' && opp.isActive ? 'active' : 'expired',
    applicationUrl: opp.officialApplicationUrl,
    sourceUrl: opp.originalSourceUrl,
    isSample: false,
  };
}

export const VERIFIED_JOBS: Job[] = VERIFIED_OPPORTUNITIES.map(mapVerifiedOpportunityToJob);
