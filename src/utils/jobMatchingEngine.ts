/**
 * Configurable Weighted AI Job Matching & Domain Discovery Engine.
 *
 * Default Weights (configurable):
 * - Job role and domain: 30%
 * - Skills:              25%
 * - Experience:          15%
 * - Location:            15%
 * - Opportunity type:    10%
 * - Work mode:            5%
 *
 * Guarantees:
 * - Strictly enforces mandatory constraints & rejects CLOSED / UNVERIFIED / expired jobs.
 * - Never equates relevance score with legitimacy/verification status.
 * - Penalizes missing or contradictory metadata rather than hallucinating alignment.
 * - Explains clearly why each result matched (exact vs partial factors).
 */

import type { Company } from '../types/company';
import { parseLocationList } from './locationUtils';
import type { StructuredSearchIntent } from './searchIntentParser';

export interface MatchingWeights {
  roleAndDomain: number;
  skills: number;
  experience: number;
  location: number;
  opportunityType: number;
  workMode: number;
}

export const DEFAULT_MATCHING_WEIGHTS: MatchingWeights = {
  roleAndDomain: 0.30,
  skills: 0.25,
  experience: 0.15,
  location: 0.15,
  opportunityType: 0.10,
  workMode: 0.05,
};

export type VerificationStatus = 'VERIFIED' | 'NEEDS_RECHECK' | 'CLOSED' | 'UNVERIFIED';

export interface VerifiedOpportunityRecord {
  id: string;
  companyId: string;
  companyName: string;
  companySlug?: string | null;
  companyLogoUrl?: string | null;
  companyIndustry?: string | null;
  companyCareersUrl?: string | null;
  careerSourceId?: string | null;
  atsJobId?: string | null;
  title: string;
  description?: string | null;
  jobCategory?: string | null;
  domain?: string | null;
  specialization?: string | null;
  requiredSkills: string[];
  preferredSkills: string[];
  experienceLevel?: string | null;
  minExperienceYears?: number | null;
  maxExperienceYears?: number | null;
  experienceRaw?: string | null;
  opportunityType?: string | null;
  employmentType?: string | null;
  locationRaw?: string | null;
  country?: string | null;
  state?: string | null;
  city?: string | null;
  workMode?: 'Remote' | 'Hybrid' | 'Onsite' | string | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  stipendAmount?: number | null;
  currency?: string | null;
  compensationRaw?: string | null;
  applicationDeadline?: string | null;
  postingDate?: string | null;
  originalSourceUrl: string;
  officialApplicationUrl: string;
  sourceType: string;
  sourceOrigin?: 'official_scraper' | 'community_curated_live';
  verificationStatus: VerificationStatus;
  isActive?: boolean;
  lastDiscoveredAt?: string | null;
  lastVerifiedAt?: string | null;
  ftsRank?: number;
  semanticSimilarity?: number;
  trigramSimilarity?: number;
}

export interface OpportunityFactorScores {
  roleAndDomain: number;
  skills: number;
  experience: number;
  location: number;
  opportunityType: number;
  workMode: number;
}

export interface MatchedOpportunityResult {
  opportunity: VerifiedOpportunityRecord;
  relevanceScore: number;
  matchQuality: 'exact' | 'strong' | 'partial';
  factorScores: OpportunityFactorScores;
  exactMatches: string[];
  partialMatches: string[];
  missingOrUnverifiedNotes: string[];
  whyMatches: string;
  verificationNotice: string;
}

export interface RelevantCompanyFallback {
  company: Company;
  relevanceScore: number;
  matchReason: string;
  isConfirmedVacancy: false;
}

export interface RankedOpportunitySearchOutput {
  opportunities: MatchedOpportunityResult[];
  fallbackCompanies: RelevantCompanyFallback[];
  weightsUsed: MatchingWeights;
  hasZeroVerifiedMatches: boolean;
  emptyStateMessage: string | null;
  conflictNotices: string[];
}

function normalizeWeights(custom?: Partial<MatchingWeights>): MatchingWeights {
  const merged: MatchingWeights = {
    roleAndDomain: custom?.roleAndDomain ?? DEFAULT_MATCHING_WEIGHTS.roleAndDomain,
    skills: custom?.skills ?? DEFAULT_MATCHING_WEIGHTS.skills,
    experience: custom?.experience ?? DEFAULT_MATCHING_WEIGHTS.experience,
    location: custom?.location ?? DEFAULT_MATCHING_WEIGHTS.location,
    opportunityType: custom?.opportunityType ?? DEFAULT_MATCHING_WEIGHTS.opportunityType,
    workMode: custom?.workMode ?? DEFAULT_MATCHING_WEIGHTS.workMode,
  };
  const total =
    merged.roleAndDomain +
    merged.skills +
    merged.experience +
    merged.location +
    merged.opportunityType +
    merged.workMode;
  if (total <= 0) return DEFAULT_MATCHING_WEIGHTS;
  return {
    roleAndDomain: merged.roleAndDomain / total,
    skills: merged.skills / total,
    experience: merged.experience / total,
    location: merged.location / total,
    opportunityType: merged.opportunityType / total,
    workMode: merged.workMode / total,
  };
}

function isOpportunityActiveAndVerified(opp: VerifiedOpportunityRecord, nowMs: number): boolean {
  if (opp.verificationStatus !== 'VERIFIED') return false;
  if (opp.isActive === false) return false;
  if (opp.applicationDeadline) {
    const deadlineMs = Date.parse(opp.applicationDeadline);
    if (!Number.isNaN(deadlineMs) && deadlineMs <= nowMs) {
      return false;
    }
  }
  return /^https?:\/\//i.test(opp.officialApplicationUrl || '');
}

function scoreRoleAndDomain(
  opp: VerifiedOpportunityRecord,
  intent: StructuredSearchIntent,
): { score: number; passedMandatory: boolean; exact?: string; partial?: string } {
  const titleLower = opp.title.toLowerCase();
  const domainLower = `${opp.jobCategory ?? ''} ${opp.domain ?? ''} ${opp.specialization ?? ''}`.toLowerCase();
  const descLower = (opp.description ?? '').slice(0, 1500).toLowerCase();

  const targetRole = (intent.jobRole || intent.jobTitle || '').toLowerCase();
  const targetCategory = (intent.category || '').toLowerCase();
  const targetDomain = (intent.primaryDomain || '').toLowerCase();

  if (!targetRole && !targetCategory && !targetDomain) {
    const q = intent.normalizedQuery.toLowerCase();
    if (!q) return { score: 0.7, passedMandatory: true };
    const words = q.split(/\s+/).filter((w) => w.length >= 3);
    const hits = words.filter((w) => titleLower.includes(w) || opp.companyName.toLowerCase().includes(w));
    if (hits.length === 0 && (opp.ftsRank ?? 0) <= 0 && (opp.semanticSimilarity ?? 0) < 0.65) {
      return { score: 0, passedMandatory: false };
    }
    const ratio = words.length > 0 ? Math.min(1, hits.length / Math.max(1, words.length)) : 0.5;
    return {
      score: Math.max(ratio, opp.semanticSimilarity ?? 0),
      passedMandatory: true,
      partial: hits.length > 0 ? `Matches "${hits.join(', ')}" in role or company` : undefined,
    };
  }

  // Strictly prevent false positive domain leakage (e.g. matching HR or Sales jobs on "iOS developer")
  const domainKeywords: Record<string, RegExp> = {
    'ios development': /\b(ios|swift|swiftui|uikit|xcode|apple developer|mobile engineer)\b/i,
    'android development': /\b(android|kotlin|jetpack compose|mobile engineer)\b/i,
    'mobile application development': /\b(mobile|ios|android|flutter|react native)\b/i,
    'ui/ux design': /\b(ui\/ux|ux\/ui|ux|ui designer|product design|figma|interaction design)\b/i,
    'animation & vfx': /\b(animat|vfx|3d|blender|maya|motion graphic|cgi)\b/i,
    'frontend development': /\b(frontend|front-end|front end|ui engineer|react|web developer)\b/i,
    'backend development': /\b(backend|back-end|back end|api engineer|distributed systems|java|golang|python)\b/i,
    'web development': /\b(web|frontend|front-end|full[- ]?stack|react|next\.js|javascript|typescript)\b/i,
    'data science & analytics': /\b(data analy|business intelligence|bi analyst|data scien|analytics|sql|python|tableau|power bi)\b/i,
    'artificial intelligence & machine learning': /\b(ai\b|ml\b|machine learning|deep learning|data scientist|llm|nlp)\b/i,
    'core engineering': /\b(mechanical|mechatronic|robotics|cad|solidworks|autocad|hardware|thermal|manufacturing)\b/i,
  };

  const domainRegex = domainKeywords[targetCategory] || null;
  const titleHitsRole = Boolean(
    (targetRole && titleLower.includes(targetRole.replace(/ developer| engineer| artist/g, '').trim())) ||
      (domainRegex && domainRegex.test(titleLower)),
  );
  const categoryAligned = Boolean(
    (targetCategory && opp.jobCategory?.toLowerCase() === targetCategory) ||
      (targetDomain && opp.domain?.toLowerCase() === targetDomain),
  );

  if (titleHitsRole && categoryAligned) {
    return { score: 1.0, passedMandatory: true, exact: `${opp.jobCategory || opp.title} role match` };
  }
  if (titleHitsRole || categoryAligned) {
    return { score: 0.85, passedMandatory: true, exact: `${opp.jobCategory || intent.jobRole || opp.title} alignment` };
  }

  // Broad "Software Development" allows engineering titles cleanly
  if (targetCategory === 'software development' && /\b(software|developer|engineer|java|python|sde|full[- ]?stack|backend|frontend|forward deployed|technical services)\b/i.test(`${titleLower} ${domainLower}`)) {
    return { score: 0.78, passedMandatory: true, partial: `Software engineering role (${opp.title})` };
  }

  // If query specifies explicit required skills without a narrow category rule (e.g. "React companies hiring in India")
  const skillTokens = intent.requiredSkills.map((s) => s.toLowerCase());
  const oppAllSkills = new Set([...opp.requiredSkills, ...opp.preferredSkills].map((s) => s.toLowerCase()));
  if (!domainRegex && skillTokens.length > 0 && skillTokens.some((sk) => oppAllSkills.has(sk) || titleLower.includes(sk) || descLower.includes(sk))) {
    return { score: 0.9, passedMandatory: true, exact: `${intent.requiredSkills.join(', ')} alignment` };
  }

  // If query specifically asked for a specialized domain (like Mechanical, iOS, Animation, UI/UX) and job lacks it in title/domain -> reject!
  if (domainRegex && !domainRegex.test(`${titleLower} ${domainLower}`)) {
    return { score: 0, passedMandatory: false };
  }

  if (targetCategory === 'internships' || targetCategory === 'graduate & fresher opportunities') {
    return { score: 0.65, passedMandatory: true };
  }

  if ((opp.semanticSimilarity ?? 0) >= 0.72 && domainRegex && domainRegex.test(descLower)) {
    return { score: 0.45, passedMandatory: true, partial: 'Related technical responsibilities' };
  }

  return { score: 0.25, passedMandatory: !intent.mandatoryConstraints.domainOrRole };
}

function scoreSkills(
  opp: VerifiedOpportunityRecord,
  intent: StructuredSearchIntent,
): { score: number; passedMandatory: boolean; matched: string[]; missing: string[] } {
  const mandatorySkills = intent.mandatoryConstraints.requiredSkills ?? [];
  const allRequested = Array.from(new Set([...intent.requiredSkills, ...intent.preferredSkills]));

  if (allRequested.length === 0) {
    return { score: 0.8, passedMandatory: true, matched: [], missing: [] };
  }

  const haystackSkills = new Set(
    [...opp.requiredSkills, ...opp.preferredSkills].map((s) => s.toLowerCase()),
  );
  const fullText = `${opp.title} ${opp.description ?? ''}`.toLowerCase();

  const matched: string[] = [];
  const missingMandatory: string[] = [];
  const missingOptional: string[] = [];

  for (const sk of allRequested) {
    const low = sk.toLowerCase();
    const isAiAlias = low === 'ai' || low === 'machine learning';
    const hasSkill =
      haystackSkills.has(low) ||
      new RegExp(`(?:^|\\W)${low.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|\\W)`, 'i').test(fullText) ||
      (isAiAlias &&
        (haystackSkills.has('ai') ||
          haystackSkills.has('machine learning') ||
          haystackSkills.has('llm') ||
          /\b(?:ai|ml|machine learning|llm|deep learning)\b/i.test(fullText)));

    if (hasSkill) {
      matched.push(sk);
    } else if (mandatorySkills.includes(sk)) {
      missingMandatory.push(sk);
    } else {
      missingOptional.push(sk);
    }
  }

  if (missingMandatory.length > 0) {
    return { score: 0, passedMandatory: false, matched, missing: missingMandatory };
  }

  const ratio = matched.length / allRequested.length;
  return {
    score: ratio,
    passedMandatory: true,
    matched,
    missing: missingOptional,
  };
}

function scoreExperience(
  opp: VerifiedOpportunityRecord,
  intent: StructuredSearchIntent,
): { score: number; passedMandatory: boolean; exact?: string; partial?: string; note?: string } {
  const maxYears = intent.mandatoryConstraints.maxExperienceYears;
  const reqExp = intent.experienceLevel;

  if (!reqExp && maxYears === undefined) {
    return { score: 0.8, passedMandatory: true };
  }

  const oppExp = opp.experienceLevel ?? null;
  const oppMin = opp.minExperienceYears ?? null;

  // Enforce fresher / no-experience / intern requirement strictly
  if (maxYears !== undefined && maxYears <= 1) {
    if (oppMin !== null && oppMin > 1.5) {
      return { score: 0, passedMandatory: false };
    }
    if (oppExp === 'Senior' || oppExp === 'Mid-level') {
      return { score: 0, passedMandatory: false };
    }
    if (oppExp === 'Intern' || oppExp === 'Fresher / Entry-level' || oppMin === 0) {
      return { score: 1.0, passedMandatory: true, exact: `${oppExp || '0+ yrs'} experience fit` };
    }
    // Missing experience metadata: penalize instead of fabricating fresher fit
    if (reqExp === 'Fresher / Entry-level' && oppExp === null && /\bsenior|staff|lead|manager|architect\b/i.test(opp.title)) {
      return { score: 0, passedMandatory: false };
    }
    return {
      score: 0.35,
      passedMandatory: true,
      note: 'Experience years not explicitly stated on listing',
    };
  }

  if (oppExp && reqExp && oppExp.toLowerCase() === reqExp.toLowerCase()) {
    return { score: 1.0, passedMandatory: true, exact: `${oppExp} level` };
  }

  return {
    score: oppExp ? 0.5 : 0.35,
    passedMandatory: true,
    note: oppExp ? undefined : 'Experience level unspecified by employer',
  };
}

function scoreLocation(
  opp: VerifiedOpportunityRecord,
  intent: StructuredSearchIntent,
): { score: number; passedMandatory: boolean; exact?: string; partial?: string; note?: string } {
  const reqCountry = intent.mandatoryConstraints.country ?? (intent.country && intent.country !== 'Global' ? intent.country : null);
  const reqCity = intent.mandatoryConstraints.city ?? intent.city;

  if (!reqCountry && !reqCity) {
    return { score: 0.85, passedMandatory: true };
  }

  const oppCountry = (opp.country ?? '').toLowerCase();
  const oppCity = (opp.city ?? '').toLowerCase();
  const oppLocRaw = (opp.locationRaw ?? '').toLowerCase();

  if (reqCity) {
    const cityLow = reqCity.toLowerCase();
    const altCityLow = cityLow === 'bengaluru' ? 'bangalore' : cityLow;
    if (
      oppCity.includes(cityLow) ||
      oppCity.includes(altCityLow) ||
      oppLocRaw.includes(cityLow) ||
      oppLocRaw.includes(altCityLow)
    ) {
      return { score: 1.0, passedMandatory: true, exact: `${opp.city || reqCity} location` };
    }
    // City explicitly required -> do not falsely pass non-matching city
    return { score: 0, passedMandatory: false };
  }

  if (reqCountry) {
    const cLow = reqCountry.toLowerCase();
    if (oppCountry === cLow || oppLocRaw.includes(cLow)) {
      return { score: 1.0, passedMandatory: true, exact: `${opp.country || reqCountry}` };
    }
    return { score: 0, passedMandatory: false };
  }

  return { score: 0.6, passedMandatory: true };
}

function scoreOpportunityType(
  opp: VerifiedOpportunityRecord,
  intent: StructuredSearchIntent,
): { score: number; passedMandatory: boolean; exact?: string } {
  const reqType = intent.opportunityType;
  if (!reqType) return { score: 0.85, passedMandatory: true };

  const oppType = (opp.opportunityType ?? '').toLowerCase();
  const titleLower = opp.title.toLowerCase();

  if (reqType === 'Internship') {
    if (oppType === 'internship' || /\b(?:intern|internship|co-op|trainee)\b/.test(titleLower)) {
      return { score: 1.0, passedMandatory: true, exact: 'Verified Internship opportunity' };
    }
    return { score: 0, passedMandatory: false };
  }

  if (oppType === reqType.toLowerCase()) {
    return { score: 1.0, passedMandatory: true, exact: `${opp.opportunityType}` };
  }

  if (reqType === 'Graduate / Fresher' && (oppType === 'full-time job' || oppType === 'graduate / fresher')) {
    return { score: 0.8, passedMandatory: true };
  }

  return {
    score: 0.4,
    passedMandatory: !intent.mandatoryConstraints.opportunityType,
  };
}

function scoreWorkMode(
  opp: VerifiedOpportunityRecord,
  intent: StructuredSearchIntent,
): { score: number; passedMandatory: boolean; exact?: string; note?: string } {
  const reqMode = intent.mandatoryConstraints.workMode ?? intent.workMode;
  if (!reqMode) return { score: 0.85, passedMandatory: true };

  const oppMode = (opp.workMode ?? '').toLowerCase();
  const normalizedReq = reqMode.toLowerCase().replace('on-site', 'onsite');

  if (!oppMode) {
    if (intent.mandatoryConstraints.workMode) {
      return { score: 0, passedMandatory: false };
    }
    return { score: 0.25, passedMandatory: true, note: 'Work mode not stated' };
  }

  if (oppMode === normalizedReq) {
    return { score: 1.0, passedMandatory: true, exact: `${opp.workMode} work mode` };
  }

  return {
    score: 0,
    passedMandatory: !intent.mandatoryConstraints.workMode,
  };
}

/**
 * Evaluates and ranks verified active opportunities using configurable weights,
 * strictly enforcing mandatory requirements and separating legitimacy from relevance.
 */
export function matchAndRankOpportunities(
  candidates: VerifiedOpportunityRecord[],
  intent: StructuredSearchIntent,
  companies: Company[],
  customWeights?: Partial<MatchingWeights>,
): RankedOpportunitySearchOutput {
  const weightsUsed = normalizeWeights(customWeights);
  const nowMs = Date.now();

  if (intent.conflicts.length > 0) {
    return {
      opportunities: [],
      fallbackCompanies: [],
      weightsUsed,
      hasZeroVerifiedMatches: true,
      emptyStateMessage: 'No verified matching opportunities found right now.',
      conflictNotices: intent.conflicts,
    };
  }

  const matched: MatchedOpportunityResult[] = [];

  for (const opp of candidates) {
    if (!isOpportunityActiveAndVerified(opp, nowMs)) continue;

    // Enforce verified stipend if user explicitly requested "with a stipend"
    if (intent.mandatoryConstraints.stipendRequired) {
      const hasComp = Boolean((opp.stipendAmount && opp.stipendAmount > 0) || (opp.salaryMin && opp.salaryMin > 0));
      if (!hasComp) continue;
    }

    const rRole = scoreRoleAndDomain(opp, intent);
    if (!rRole.passedMandatory) continue;

    const rSkills = scoreSkills(opp, intent);
    if (!rSkills.passedMandatory) continue;

    const rExp = scoreExperience(opp, intent);
    if (!rExp.passedMandatory) continue;

    const rLoc = scoreLocation(opp, intent);
    if (!rLoc.passedMandatory) continue;

    const rType = scoreOpportunityType(opp, intent);
    if (!rType.passedMandatory) continue;

    const rMode = scoreWorkMode(opp, intent);
    if (!rMode.passedMandatory) continue;

    const factorScores: OpportunityFactorScores = {
      roleAndDomain: Number(rRole.score.toFixed(2)),
      skills: Number(rSkills.score.toFixed(2)),
      experience: Number(rExp.score.toFixed(2)),
      location: Number(rLoc.score.toFixed(2)),
      opportunityType: Number(rType.score.toFixed(2)),
      workMode: Number(rMode.score.toFixed(2)),
    };

    const weighted =
      factorScores.roleAndDomain * weightsUsed.roleAndDomain +
      factorScores.skills * weightsUsed.skills +
      factorScores.experience * weightsUsed.experience +
      factorScores.location * weightsUsed.location +
      factorScores.opportunityType * weightsUsed.opportunityType +
      factorScores.workMode * weightsUsed.workMode;

    const relevanceScore = Math.max(1, Math.min(100, Math.round(weighted * 100)));

    const exactMatches: string[] = [];
    const partialMatches: string[] = [];
    const missingOrUnverifiedNotes: string[] = [];

    if (rRole.exact) exactMatches.push(rRole.exact);
    else if (rRole.partial) partialMatches.push(rRole.partial);

    if (rSkills.matched.length > 0) exactMatches.push(`${rSkills.matched.join(', ')} skill match`);
    if (rSkills.missing.length > 0) missingOrUnverifiedNotes.push(`Optional skills not listed: ${rSkills.missing.join(', ')}`);

    if (rExp.exact) exactMatches.push(rExp.exact);
    else if (rExp.partial) partialMatches.push(rExp.partial);
    if (rExp.note) missingOrUnverifiedNotes.push(rExp.note);

    if (rLoc.exact) exactMatches.push(rLoc.exact);
    else if (rLoc.partial) partialMatches.push(rLoc.partial);

    if (rType.exact) exactMatches.push(rType.exact);
    if (rMode.exact) exactMatches.push(rMode.exact);
    else if (rMode.note) missingOrUnverifiedNotes.push(rMode.note);

    const matchQuality: MatchedOpportunityResult['matchQuality'] =
      relevanceScore >= 85 && missingOrUnverifiedNotes.length === 0
        ? 'exact'
        : relevanceScore >= 65
        ? 'strong'
        : 'partial';

    const reasonParts = [...exactMatches, ...partialMatches].slice(0, 4);
    const verifiedTopSkills = opp.requiredSkills
      .filter((sk) => !reasonParts.some((rp) => rp.toLowerCase().includes(sk.toLowerCase())))
      .slice(0, 2);
    if (verifiedTopSkills.length > 0) {
      reasonParts.push(`${verifiedTopSkills.join(', ')} skills`);
    }
    const whyMatches =
      reasonParts.length > 0
        ? `Matches your ${reasonParts.join(', ')}.`
        : `Matches official opportunity details in ${opp.jobCategory || opp.domain || opp.companyName}.`;

    matched.push({
      opportunity: opp,
      relevanceScore,
      matchQuality,
      factorScores,
      exactMatches,
      partialMatches,
      missingOrUnverifiedNotes,
      whyMatches,
      verificationNotice: `Verified from ${opp.sourceType.replace(/_/g, ' ')} (independent of match score).`,
    });
  }

  matched.sort((a, b) => {
    if (b.relevanceScore !== a.relevanceScore) return b.relevanceScore - a.relevanceScore;
    const ta = a.opportunity.lastVerifiedAt ? Date.parse(a.opportunity.lastVerifiedAt) : 0;
    const tb = b.opportunity.lastVerifiedAt ? Date.parse(b.opportunity.lastVerifiedAt) : 0;
    return tb - ta;
  });

  const fallbackCompanies = rankRelevantCompaniesForDiscovery(companies, intent, 8);

  return {
    opportunities: matched,
    fallbackCompanies,
    weightsUsed,
    hasZeroVerifiedMatches: matched.length === 0,
    emptyStateMessage: matched.length === 0 ? 'No verified matching opportunities found right now.' : null,
    conflictNotices: [],
  };
}

/**
 * Discovers relevant official corporate career pages by domain, departments,
 * products, and technologies — explicitly marked NOT as confirmed vacancies.
 */
export function rankRelevantCompaniesForDiscovery(
  companies: Company[],
  intent: StructuredSearchIntent,
  limit = 8,
): RelevantCompanyFallback[] {
  if (intent.conflicts.length > 0) return [];

  const targetCategory = (intent.category || '').toLowerCase();
  const reqCountry = intent.country && intent.country !== 'Global' ? intent.country.toLowerCase() : null;
  const reqCity = intent.city ? intent.city.toLowerCase() : null;
  const reqSkills = intent.requiredSkills.map((s) => s.toLowerCase());

  const scored: RelevantCompanyFallback[] = [];

  for (const company of companies) {
    if (!company.careersUrl || !/^https?:\/\//i.test(company.careersUrl)) continue;

    // Geo guard for company directory fallback
    if (reqCountry) {
      const parsedLocs = parseLocationList(company.locations);
      const matchesCountry =
        parsedLocs.some((loc) => loc.country?.toLowerCase() === reqCountry) ||
        company.locations.some((loc) => loc.toLowerCase().includes(reqCountry) || loc.toLowerCase() === 'global');
      if (!matchesCountry) continue;
    }
    if (reqCity) {
      const cityAlt = reqCity === 'bengaluru' ? 'bangalore' : reqCity;
      const hasCity = company.locations.some((loc) => {
        const l = loc.toLowerCase();
        return l.includes(reqCity) || l.includes(cityAlt) || l.includes('india');
      });
      if (!hasCity) continue;
    }

    if (intent.workMode) {
      const modeNorm = intent.workMode.toLowerCase().replace('on-site', 'onsite');
      const hasMode = company.workModes.some((w) => w.toLowerCase().replace('on-site', 'onsite') === modeNorm);
      if (!hasMode && intent.explicitFilters.workMode) continue;
    }

    let score = 0;
    const reasons: string[] = [];

    const catsLower = company.categories.map((c) => c.toLowerCase());
    if (targetCategory && catsLower.some((c) => c === targetCategory || c.includes(targetCategory))) {
      score += 45;
      reasons.push(`${intent.category} career track`);
    }

    const companyTextLow = `${company.famousFor ?? ''} ${company.description} ${company.categories.join(' ')}`.toLowerCase();
    const skillHits = reqSkills.filter((sk) => companyTextLow.includes(sk));
    if (skillHits.length > 0) {
      score += Math.min(30, skillHits.length * 15);
      reasons.push(`works with ${skillHits.join(', ')}`);
    }

    if (intent.companyType === 'Startup' && /startup/i.test(`${company.industry} ${company.famousFor}`)) {
      score += 20;
      reasons.push('startup ecosystem');
    }

    if (intent.isLikelyCompanyName && company.name.toLowerCase().includes(intent.normalizedQuery.toLowerCase())) {
      score += 60;
      reasons.push('direct company name match');
    }

    if (score === 0 && !targetCategory && !reqSkills.length && company.featured) {
      score = 20;
      reasons.push(`${company.industry} employer`);
    }

    if (score <= 0) continue;

    if (company.featured) score += 5;

    scored.push({
      company,
      relevanceScore: Math.min(100, score),
      matchReason: reasons.length > 0
        ? `Official ${company.industry} career portal (${reasons.join(' · ')})`
        : `Official ${company.industry} corporate career portal`,
      isConfirmedVacancy: false,
    });
  }

  scored.sort((a, b) => b.relevanceScore - a.relevanceScore || a.company.name.localeCompare(b.company.name));
  return scored.slice(0, limit);
}

export const NO_VERIFIED_OPENING_LABEL =
  'Career page available — no matching active opening currently verified.';

export interface UnifiedCompanyDiscoveryItem {
  company: Company & {
    companyType?: string;
    technologies?: string[];
    jobRoles?: string[];
    countries?: string[];
    opportunityTypes?: string[];
    experienceLevels?: string[];
  };
  companyRelevanceScore: number;
  companyMatchReason: string;
  matchingOpportunities: MatchedOpportunityResult[];
  hasMatchingOpportunities: boolean;
  vacancyStatusLabel: string;
}

export interface UnifiedCompanySearchResult {
  query: string;
  intent: StructuredSearchIntent;
  weightsUsed: MatchingWeights;
  results: UnifiedCompanyDiscoveryItem[];
  totalCompanies: number;
  totalMatchingOpportunities: number;
  hasZeroResults: boolean;
  conflictNotices: string[];
  meta: {
    searchMode: 'unified_hybrid' | 'unified_fts' | 'offline_directory';
    embeddingGenerated: boolean;
    totalLatencyMs: number;
  };
  fromCache?: boolean;
}

function dedupCompanyOpportunities(items: MatchedOpportunityResult[]): MatchedOpportunityResult[] {
  const seen = new Set<string>();
  const out: MatchedOpportunityResult[] = [];
  for (const item of items) {
    const key = `${item.opportunity.id}::${item.opportunity.officialApplicationUrl}::${item.opportunity.title.trim().toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

/**
 * Computes standalone company relevance strictly from company attributes
 * (domain, role, product/business, technology, geography) — NEVER from vacancy count.
 */
export function scoreCompanyAttributesRelevance(
  company: Company,
  intent: StructuredSearchIntent,
): { score: number; reason: string; exactNameMatch: boolean } {
  const qLower = intent.normalizedQuery.toLowerCase();
  const nameLower = company.name.toLowerCase();
  const exactNameMatch = Boolean(qLower) && (nameLower === qLower || (nameLower.startsWith(qLower) && qLower.length >= 3));

  let score = 0;
  const reasons: string[] = [];

  if (qLower && nameLower === qLower) {
    score += 96;
    reasons.push(`Exact company match for ${company.name}`);
  } else if (qLower && (nameLower.includes(qLower) || qLower.includes(nameLower))) {
    score += 82;
    reasons.push(`Company name matches "${intent.normalizedQuery}"`);
  }

  const targetCat = (intent.category || '').toLowerCase();
  const catsLower = company.categories.map((c) => c.toLowerCase());
  if (targetCat && catsLower.some((c) => c === targetCat || c.includes(targetCat))) {
    score += 42;
    reasons.push(`${intent.category}`);
  } else if (
    targetCat &&
    ((targetCat === 'frontend development' && catsLower.includes('web development')) ||
      (targetCat === 'backend development' && catsLower.includes('software development')) ||
      (targetCat === 'data science & analytics' && catsLower.includes('artificial intelligence & machine learning')))
  ) {
    score += 26;
    reasons.push(`${company.industry}`);
  }

  const textHaystack = `${company.name} ${company.famousFor ?? ''} ${company.description} ${company.industry} ${company.categories.join(' ')}`.toLowerCase();
  const skillHits = intent.requiredSkills.filter((sk) => {
    const low = sk.toLowerCase();
    if (low === 'ai' || low === 'machine learning') {
      return /\b(?:ai|ml|machine learning|llm|artificial intelligence)\b/i.test(textHaystack);
    }
    return textHaystack.includes(low);
  });
  if (skillHits.length > 0) {
    score += Math.min(28, skillHits.length * 14);
    reasons.push(`Focus: ${skillHits.join(', ')}`);
  }

  if (intent.industry && company.industry.toLowerCase() === intent.industry.toLowerCase()) {
    score += 18;
    if (!reasons.includes(company.industry)) reasons.push(company.industry);
  }
  if (intent.companyType === 'Startup' && /startup/i.test(`${company.industry} ${company.famousFor ?? ''}`)) {
    score += 16;
    reasons.push('Startup / Product');
  }

  const reqCountry = intent.country && intent.country !== 'Global' ? intent.country : null;
  if (reqCountry) {
    const parsed = parseLocationList(company.locations);
    const hasExactCountry =
      parsed.some((l) => l.country?.toLowerCase() === reqCountry.toLowerCase()) ||
      company.locations.some((l) => l.toLowerCase().includes(reqCountry.toLowerCase()));
    if (hasExactCountry) {
      score += 14;
      reasons.push(reqCountry);
    }
  }

  if (intent.workMode) {
    const normReq = intent.workMode.toLowerCase().replace('on-site', 'onsite');
    if (company.workModes.some((w) => w.toLowerCase().replace('on-site', 'onsite') === normReq)) {
      score += 8;
    }
  }

  if (score === 0 && !intent.category && !intent.requiredSkills.length && intent.normalizedQuery) {
    const tokens = intent.normalizedQuery.toLowerCase().split(/\s+/).filter((t) => t.length >= 3);
    const textHits = tokens.filter((t) => textHaystack.includes(t));
    if (textHits.length > 0) {
      score += Math.min(50, textHits.length * 20);
      reasons.push(`Relevant to ${textHits.join(', ')}`);
    }
  }

  if (company.featured && score > 0) score += 3;

  return {
    score: Math.min(100, Math.max(0, score)),
    reason: reasons.slice(0, 3).join(' · ') || `${company.industry} official career portal`,
    exactNameMatch,
  };
}

/**
 * Unifies matched opportunities and relevant directory companies into ONE
 * deduplicated company-first results array with separate Company & Opportunity scores.
 */
export function buildUnifiedCompanySearchResults(
  companies: Company[],
  candidateOpportunities: VerifiedOpportunityRecord[],
  intent: StructuredSearchIntent,
  customWeights?: Partial<MatchingWeights>,
  limit = 24,
): Omit<UnifiedCompanySearchResult, 'query' | 'meta'> {
  const weightsUsed = normalizeWeights(customWeights);

  if (intent.conflicts.length > 0) {
    return {
      intent,
      weightsUsed,
      results: [],
      totalCompanies: 0,
      totalMatchingOpportunities: 0,
      hasZeroResults: true,
      conflictNotices: intent.conflicts,
    };
  }

  const companyById = new Map<string, Company>();
  for (const c of companies) companyById.set(c.id, c);

  // Bypass strict keyword role-gate for opportunities belonging to an explicitly searched company
  const exactEntityCompany = companies.find(
    (c) => intent.normalizedQuery && c.name.toLowerCase() === intent.normalizedQuery.toLowerCase(),
  );

  const oppIntent: StructuredSearchIntent = exactEntityCompany
    ? {
        ...intent,
        isLikelyCompanyName: true,
        category: intent.explicitFilters.category ?? null,
        requiredSkills: [],
        mandatoryConstraints: {
          ...intent.mandatoryConstraints,
          domainOrRole: undefined,
          requiredSkills: undefined,
        },
      }
    : intent;

  const ranked = matchAndRankOpportunities(candidateOpportunities, oppIntent, companies, customWeights);
  const groupedOpps = new Map<string, MatchedOpportunityResult[]>();
  for (const oppMatch of ranked.opportunities) {
    const cid = oppMatch.opportunity.companyId;
    const list = groupedOpps.get(cid) ?? [];
    list.push(oppMatch);
    groupedOpps.set(cid, list);
  }

  const unifiedMap = new Map<string, UnifiedCompanyDiscoveryItem>();

  // 1. Seed relevant directory companies
  for (const company of companies) {
    if (company.isSample) continue;
    if (!company.careersUrl || !/^https?:\/\//i.test(company.careersUrl)) continue;

    // Respect explicit UI filters strictly
    if (intent.explicitFilters.category && !company.categories.includes(intent.explicitFilters.category as never)) continue;
    if (intent.explicitFilters.industry && company.industry !== intent.explicitFilters.industry) continue;
    if (intent.explicitFilters.country) {
      const parsed = parseLocationList(company.locations);
      const ok =
        parsed.some((l) => l.country?.toLowerCase() === intent.explicitFilters.country!.toLowerCase()) ||
        company.locations.some((l) => l.toLowerCase().includes(intent.explicitFilters.country!.toLowerCase()));
      if (!ok) continue;
    }
    if (intent.explicitFilters.state) {
      const stLow = intent.explicitFilters.state.toLowerCase();
      const alt = stLow.includes('bengaluru') || stLow.includes('karnataka') ? 'bangalore' : stLow;
      if (!company.locations.some((l) => l.toLowerCase().includes(stLow) || l.toLowerCase().includes(alt))) continue;
    }
    if (intent.explicitFilters.workMode) {
      const wmReq = intent.explicitFilters.workMode.toLowerCase().replace('on-site', 'onsite');
      if (!company.workModes.some((w) => w.toLowerCase().replace('on-site', 'onsite') === wmReq)) continue;
    }

    const oppMatches = dedupCompanyOpportunities(groupedOpps.get(company.id) ?? []);
    const { score, reason } = scoreCompanyAttributesRelevance(company, intent);

    // Prevent unrelated companies from appearing when they have neither verified opportunities nor relevance
    const reqCountry = intent.country && intent.country !== 'Global' ? intent.country : null;
    if (reqCountry && oppMatches.length === 0) {
      const parsed = parseLocationList(company.locations);
      const hasGeo =
        parsed.some((l) => l.country?.toLowerCase() === reqCountry.toLowerCase()) ||
        company.locations.some((l) => l.toLowerCase().includes(reqCountry.toLowerCase()) || l.toLowerCase() === 'global');
      if (!hasGeo) continue;
    }

    if (score < 20 && oppMatches.length === 0) continue;

    unifiedMap.set(company.id, {
      company,
      companyRelevanceScore: Math.max(score, oppMatches.length > 0 ? 45 : score),
      companyMatchReason: reason,
      matchingOpportunities: oppMatches,
      hasMatchingOpportunities: oppMatches.length > 0,
      vacancyStatusLabel:
        oppMatches.length > 0
          ? `${oppMatches.length} verified active ${oppMatches.length === 1 ? 'opening' : 'openings'}`
          : NO_VERIFIED_OPENING_LABEL,
    });
  }

  // 2. Ensure any company with matching verified opportunities (even if missed above) appears once
  for (const [cid, matches] of groupedOpps.entries()) {
    if (unifiedMap.has(cid)) continue;
    const company = companyById.get(cid);
    if (!company) continue;
    const deduped = dedupCompanyOpportunities(matches);
    const { score, reason } = scoreCompanyAttributesRelevance(company, intent);
    unifiedMap.set(cid, {
      company,
      companyRelevanceScore: Math.max(45, score),
      companyMatchReason: reason,
      matchingOpportunities: deduped,
      hasMatchingOpportunities: deduped.length > 0,
      vacancyStatusLabel: `${deduped.length} verified active ${deduped.length === 1 ? 'opening' : 'openings'}`,
    });
  }

  const results = Array.from(unifiedMap.values()).sort((a, b) => {
    const aExact = a.company.name.toLowerCase() === intent.normalizedQuery.toLowerCase() ? 1 : 0;
    const bExact = b.company.name.toLowerCase() === intent.normalizedQuery.toLowerCase() ? 1 : 0;
    if (aExact !== bExact) return bExact - aExact;

    // Combine companyRelevanceScore with presence/quality of best opportunity ONLY (never count!)
    const aBestOpp = a.matchingOpportunities[0]?.relevanceScore ?? 0;
    const bBestOpp = b.matchingOpportunities[0]?.relevanceScore ?? 0;
    const aRank = a.companyRelevanceScore + (aBestOpp > 0 ? 20 + Math.round(aBestOpp * 0.12) : 0);
    const bRank = b.companyRelevanceScore + (bBestOpp > 0 ? 20 + Math.round(bBestOpp * 0.12) : 0);
    if (bRank !== aRank) return bRank - aRank;
    return a.company.name.localeCompare(b.company.name);
  });

  const sliced = results.slice(0, limit);
  const totalMatchingOpportunities = sliced.reduce(
    (sum, item) => sum + item.matchingOpportunities.length,
    0,
  );

  return {
    intent,
    weightsUsed,
    results: sliced,
    totalCompanies: sliced.length,
    totalMatchingOpportunities,
    hasZeroResults: sliced.length === 0,
    conflictNotices: [],
  };
}
