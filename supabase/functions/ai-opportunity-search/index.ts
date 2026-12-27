// Supabase Edge Function: Unified AI-Powered Company & Opportunity Discovery Search
// Free-first architecture: uses Supabase/gte-small 384-dim embeddings + Postgres FTS + Trigram
// + deterministic intent extraction & configurable weighted matching, grouped cleanly by unique Company.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
};

const RATE_LIMIT_MAX_PER_MIN = 45;
const RATE_LIMIT_WINDOW_MS = 60_000;
const memoryRateMap = new Map<string, { windowStart: number; count: number }>();

const NO_VERIFIED_OPENING_LABEL =
  'Career page available — no matching active opening currently verified.';

type MatchingWeights = {
  roleAndDomain: number;
  skills: number;
  experience: number;
  location: number;
  opportunityType: number;
  workMode: number;
};

const DEFAULT_WEIGHTS: MatchingWeights = {
  roleAndDomain: 0.30,
  skills: 0.25,
  experience: 0.15,
  location: 0.15,
  opportunityType: 0.10,
  workMode: 0.05,
};

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function checkRateLimit(
  supabaseAdmin: ReturnType<typeof createClient> | null,
  req: Request,
): Promise<{ allowed: boolean; retryAfterSec?: number }> {
  const ip =
    req.headers.get('cf-connecting-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown';
  const bucketKey = `ai_opp_search:${await sha256Hex(ip)}`.slice(0, 48);
  const now = Date.now();

  if (supabaseAdmin) {
    try {
      const { data: existing } = await supabaseAdmin
        .from('career_guard_rate_limits')
        .select('window_started_at, request_count')
        .eq('bucket_key', bucketKey)
        .maybeSingle();

      if (existing) {
        const winStart = new Date(existing.window_started_at).getTime();
        if (now - winStart < RATE_LIMIT_WINDOW_MS) {
          if (existing.request_count >= RATE_LIMIT_MAX_PER_MIN) {
            return {
              allowed: false,
              retryAfterSec: Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (now - winStart)) / 1000)),
            };
          }
          await supabaseAdmin
            .from('career_guard_rate_limits')
            .update({ request_count: existing.request_count + 1 })
            .eq('bucket_key', bucketKey);
          return { allowed: true };
        }
      }

      await supabaseAdmin
        .from('career_guard_rate_limits')
        .upsert(
          {
            bucket_key: bucketKey,
            window_started_at: new Date(now).toISOString(),
            request_count: 1,
          },
          { onConflict: 'bucket_key' },
        );
      return { allowed: true };
    } catch {
      // Fallback safely to edge memory limiter
    }
  }

  const prev = memoryRateMap.get(bucketKey);
  if (prev && now - prev.windowStart < RATE_LIMIT_WINDOW_MS) {
    if (prev.count >= RATE_LIMIT_MAX_PER_MIN) {
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (now - prev.windowStart)) / 1000)),
      };
    }
    prev.count += 1;
    return { allowed: true };
  }
  memoryRateMap.set(bucketKey, { windowStart: now, count: 1 });
  return { allowed: true };
}

// ---------- Intent Extraction & Conflict Detection ----------
const CITY_RULES: Array<{ pattern: RegExp; city: string; country: string; state?: string }> = [
  { pattern: /\b(bengaluru|bangalore)\b/i, city: 'Bengaluru', country: 'India', state: 'Karnataka' },
  { pattern: /\bhyderabad\b/i, city: 'Hyderabad', country: 'India', state: 'Telangana' },
  { pattern: /\bmumbai\b/i, city: 'Mumbai', country: 'India', state: 'Maharashtra' },
  { pattern: /\bpune\b/i, city: 'Pune', country: 'India', state: 'Maharashtra' },
  { pattern: /\bchennai\b/i, city: 'Chennai', country: 'India', state: 'Tamil Nadu' },
  { pattern: /\b(gurugram|gurgaon)\b/i, city: 'Gurugram', country: 'India', state: 'Haryana' },
  { pattern: /\bnoida\b/i, city: 'Noida', country: 'India', state: 'Uttar Pradesh' },
  { pattern: /\b(new delhi|delhi)\b/i, city: 'Delhi', country: 'India', state: 'Delhi NCR' },
  { pattern: /\bkolkata\b/i, city: 'Kolkata', country: 'India', state: 'West Bengal' },
  { pattern: /\bsan francisco\b/i, city: 'San Francisco', country: 'United States', state: 'California' },
  { pattern: /\bnew york\b/i, city: 'New York', country: 'United States', state: 'New York' },
  { pattern: /\bseattle\b/i, city: 'Seattle', country: 'United States', state: 'Washington' },
  { pattern: /\baustin\b/i, city: 'Austin', country: 'United States', state: 'Texas' },
  { pattern: /\blondon\b/i, city: 'London', country: 'United Kingdom' },
  { pattern: /\bberlin\b/i, city: 'Berlin', country: 'Germany' },
  { pattern: /\bsingapore\b/i, city: 'Singapore', country: 'Singapore' },
  { pattern: /\btoronto\b/i, city: 'Toronto', country: 'Canada' },
  { pattern: /\bsydney\b/i, city: 'Sydney', country: 'Australia' },
  { pattern: /\bdublin\b/i, city: 'Dublin', country: 'Ireland' },
];

const COUNTRY_RULES: Array<{ pattern: RegExp; country: string }> = [
  { pattern: /\b(india|indian|bharat|bengaluru|bangalore|mumbai|hyderabad|chennai|pune|noida|gurugram|gurgaon|delhi|ncr|kolkata|ahmedabad|kochi|jaipur)\b/i, country: 'India' },
  { pattern: /\b(united states|usa|u\.s\.a\.|u\.s\.|america|san francisco|new york|seattle|austin|california|silicon valley)\b/i, country: 'United States' },
  { pattern: /\b(united kingdom|uk|u\.k\.|britain|england|london)\b/i, country: 'United Kingdom' },
  { pattern: /\b(canada|canadian|toronto|vancouver|montreal)\b/i, country: 'Canada' },
  { pattern: /\b(germany|german|berlin|munich|deutschland)\b/i, country: 'Germany' },
  { pattern: /\b(singapore)\b/i, country: 'Singapore' },
  { pattern: /\b(australia|australian|sydney|melbourne)\b/i, country: 'Australia' },
  { pattern: /\b(global|worldwide|international|abroad|overseas)\b/i, country: 'Global' },
];

const CATEGORY_ROLE_RULES: Array<{
  pattern: RegExp;
  category: string;
  jobRole: string;
  domain: string;
  specialization: string;
}> = [
  { pattern: /\b(ios|swiftui|apple developer|iphone)\b/i, category: 'iOS Development', jobRole: 'iOS Developer', domain: 'Mobile Engineering', specialization: 'iOS / Apple Platform' },
  { pattern: /\b(android|jetpack compose)\b/i, category: 'Android Development', jobRole: 'Android Developer', domain: 'Mobile Engineering', specialization: 'Android Platform' },
  { pattern: /\b(mobile app|mobile application|mobile dev|mobile engineer|flutter|react native)\b/i, category: 'Mobile Application Development', jobRole: 'Mobile App Developer', domain: 'Mobile Engineering', specialization: 'Cross-Platform & Mobile' },
  { pattern: /\b(animation|vfx|3d artist|cgi|visual effects|motion design)\b/i, category: 'Animation & VFX', jobRole: 'Animator & VFX Artist', domain: 'Creative & Animation', specialization: '3D / Animation / VFX' },
  { pattern: /\b(ui\/ux|ux\/ui|ux design|ui design|product design|user experience|user interface|ux research)\b/i, category: 'UI/UX Design', jobRole: 'UI/UX Designer', domain: 'Design & Product', specialization: 'UI/UX & Product Design' },
  { pattern: /\b(front-?end|frontend)\b/i, category: 'Frontend Development', jobRole: 'Frontend Developer', domain: 'Web Engineering', specialization: 'Frontend Engineering' },
  { pattern: /\b(back-?end|backend|distributed systems|microservices)\b/i, category: 'Backend Development', jobRole: 'Backend Developer', domain: 'Software Engineering', specialization: 'Backend Engineering' },
  { pattern: /\b(web dev|web developer|web development|full-?stack|fullstack)\b/i, category: 'Web Development', jobRole: 'Web / Full-Stack Developer', domain: 'Web Engineering', specialization: 'Full-Stack Web' },
  { pattern: /\b(mechanical|mechatronics|cad engineer|robotics|solidworks|thermal)\b/i, category: 'Core Engineering', jobRole: 'Mechanical Engineer', domain: 'Mechanical & Hardware Engineering', specialization: 'Mechanical Engineering & CAD' },
  { pattern: /\b(cyber ?security|infosec|appsec|soc analyst|security engineer)\b/i, category: 'Cybersecurity', jobRole: 'Cybersecurity Engineer', domain: 'Security Engineering', specialization: 'Application & Cloud Security' },
  { pattern: /\b(devops|sre|site reliability|cloud engineer|cloud infrastructure|platform engineer)\b/i, category: 'Cloud & DevOps', jobRole: 'Cloud & DevOps Engineer', domain: 'Cloud & Infrastructure', specialization: 'DevOps & Cloud' },
  { pattern: /\b(artificial intelligence|machine learning|deep learning|generative ai|genai|llm|ml engineer|\bai\b|\bml\b)\b/i, category: 'Artificial Intelligence & Machine Learning', jobRole: 'AI / ML Engineer', domain: 'AI & Data Science', specialization: 'Applied ML & AI' },
  { pattern: /\b(data analy(?:st|tics)|business intelligence|bi analyst)\b/i, category: 'Data Science & Analytics', jobRole: 'Data Analyst', domain: 'Data & Analytics', specialization: 'Data & BI Analytics' },
  { pattern: /\b(data scien|big data|analytics)\b/i, category: 'Data Science & Analytics', jobRole: 'Data Scientist & Analyst', domain: 'Data & Analytics', specialization: 'Data Science & Analytics' },
  { pattern: /\b(quality assurance|qa engineer|sdet|test automation)\b/i, category: 'Quality Assurance & Testing', jobRole: 'QA & Test Engineer', domain: 'Quality Engineering', specialization: 'QA & Test Automation' },
  { pattern: /\b(product manag|product owner|\bpm\b)\b/i, category: 'Product Management', jobRole: 'Product Manager', domain: 'Product', specialization: 'Product Management' },
  { pattern: /\b(java developer|java engineer|java jobs?)\b/i, category: 'Software Development', jobRole: 'Java Developer', domain: 'Software Engineering', specialization: 'Java Backend & Systems' },
  { pattern: /\b(software dev(?:elopment|eloper)?s?|software engineer(?:ing)?|software compan(?:y|ies)|software opportunit(?:y|ies)|software roles?|software jobs?|sde)\b/i, category: 'Software Development', jobRole: 'Software Engineer', domain: 'Software Engineering', specialization: 'Software Engineering' },
];

const TECH_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'iOS', regex: /\biOS\b/i },
  { label: 'Swift', regex: /\bSwift\b/i },
  { label: 'SwiftUI', regex: /\bSwiftUI\b/i },
  { label: 'Android', regex: /\bAndroid\b/i },
  { label: 'Kotlin', regex: /\bKotlin\b/i },
  { label: 'Java', regex: /\bJava\b(?!script)/i },
  { label: 'React', regex: /\bReact(?:\.?js| Native)?\b/i },
  { label: 'Next.js', regex: /\bNext\.?js\b/i },
  { label: 'TypeScript', regex: /\bTypeScript\b/i },
  { label: 'JavaScript', regex: /\bJavaScript\b/i },
  { label: 'Node.js', regex: /\bNode\.?js\b/i },
  { label: 'Python', regex: /\bPython\b/i },
  { label: 'SQL', regex: /\b(?:SQL|PostgreSQL|MySQL)\b/i },
  { label: 'Golang', regex: /\bGolang\b/i },
  { label: 'Rust', regex: /\bRust\b/i },
  { label: 'AWS', regex: /\bAWS\b/i },
  { label: 'Docker', regex: /\bDocker\b/i },
  { label: 'Kubernetes', regex: /\b(?:Kubernetes|K8s)\b/i },
  { label: 'Figma', regex: /\bFigma\b/i },
  { label: 'CAD', regex: /\b(?:AutoCAD|SolidWorks|CAD)\b/i },
  { label: 'AI', regex: /\b(?:AI|GenAI|Artificial Intelligence)\b/i },
  { label: 'Machine Learning', regex: /\b(?:Machine Learning|ML)\b/i },
];

function cleanFilter(val?: string | null): string | undefined {
  if (!val) return undefined;
  const t = val.trim();
  return !t || t === 'All' ? undefined : t;
}

function inferredOppTypeOrExpConflict(
  oppType: string | undefined,
  expLevel: string | undefined,
  explicitYears: number | null,
): boolean {
  return Boolean(
    (oppType === 'Internship' || expLevel === 'Fresher / Entry-level') &&
      explicitYears !== null &&
      explicitYears >= 5,
  );
}

function extractIntent(rawQuery: string, filters: Record<string, unknown>) {
  const normalizedQuery = rawQuery.trim().replace(/\s+/g, ' ');
  const explicitFilters = {
    country: cleanFilter(filters.country as string),
    city: cleanFilter(filters.city as string),
    state: cleanFilter(filters.state as string),
    industry: cleanFilter(filters.industry as string),
    category: cleanFilter(filters.category as string),
    workMode: cleanFilter(filters.workMode as string),
    opportunityType: cleanFilter(filters.opportunityType as string),
    experienceLevel: cleanFilter(filters.experienceLevel as string),
  };

  const matchedCities: string[] = [];
  let inferredCity: string | undefined;
  let cityCountry: string | undefined;
  for (const r of CITY_RULES) {
    if (r.pattern.test(normalizedQuery)) {
      matchedCities.push(r.city);
      if (!inferredCity) {
        inferredCity = r.city;
        cityCountry = r.country;
      }
    }
  }

  const matchedCountries: string[] = [];
  let inferredCountry: string | undefined;
  for (const r of COUNTRY_RULES) {
    if (r.pattern.test(normalizedQuery)) {
      matchedCountries.push(r.country);
      if (!inferredCountry) inferredCountry = r.country;
    }
  }
  if (!inferredCountry && cityCountry) inferredCountry = cityCountry;

  let inferredWorkMode: string | undefined;
  if (/\b(remote|work from home|wfh|distributed team)\b/i.test(normalizedQuery)) inferredWorkMode = 'Remote';
  else if (/\bhybrid\b/i.test(normalizedQuery)) inferredWorkMode = 'Hybrid';
  else if (/\b(on-?site|onsite|in-?office|in person)\b/i.test(normalizedQuery)) inferredWorkMode = 'Onsite';

  const expMatch = normalizedQuery.match(/\b(\d{1,2})\+?\s*years?\s+(?:of\s+)?experience\b/i);
  const explicitYearsParsed = expMatch ? Number(expMatch[1]) : null;
  let inferredOpportunityType: string | undefined;
  let inferredExperienceLevel: string | undefined;
  let requestedExperienceYears: number | null = explicitYearsParsed;

  if (/\b(internships?|interns?|summer intern|winter intern)\b/i.test(normalizedQuery)) {
    inferredOpportunityType = 'Internship';
    inferredExperienceLevel = 'Intern';
    requestedExperienceYears = explicitYearsParsed ?? 0;
  }
  if (/\b(freshers?|fresh graduates?|new grads?|entry[- ]level|campus hiring|graduate|graduates|0-1 years?|no experience|without experience|zero experience)\b/i.test(normalizedQuery)) {
    if (!inferredOpportunityType) inferredOpportunityType = 'Graduate / Fresher';
    inferredExperienceLevel = 'Fresher / Entry-level';
    requestedExperienceYears = explicitYearsParsed ?? 0;
  } else if (explicitYearsParsed !== null) {
    if (explicitYearsParsed >= 5) inferredExperienceLevel = 'Senior';
    else if (explicitYearsParsed >= 2) inferredExperienceLevel = 'Mid-level';
    else inferredExperienceLevel = 'Fresher / Entry-level';
  } else if (/\bsenior\b/i.test(normalizedQuery)) {
    inferredExperienceLevel = 'Senior';
  }

  let inferredCompanyType: string | undefined;
  if (/\b(startups?|early[- ]stage|unicorn|product startup)\b/i.test(normalizedQuery)) inferredCompanyType = 'Startup';

  let inferredCategory: string | undefined;
  let inferredJobRole: string | undefined;
  let inferredDomain: string | undefined;
  let inferredSpecialization: string | undefined;
  for (const r of CATEGORY_ROLE_RULES) {
    if (r.pattern.test(normalizedQuery)) {
      inferredCategory = r.category;
      inferredJobRole = r.jobRole;
      inferredDomain = r.domain;
      inferredSpecialization = r.specialization;
      break;
    }
  }

  if (!inferredCategory && inferredOpportunityType === 'Internship') inferredCategory = 'Internships';
  else if (!inferredCategory && inferredExperienceLevel === 'Fresher / Entry-level') inferredCategory = 'Graduate & Fresher Opportunities';

  const technologies = Array.from(
    new Set(TECH_PATTERNS.filter((t) => t.regex.test(normalizedQuery)).map((t) => t.label)),
  );
  const requiredSkills = [...technologies];
  const preferredSkills: string[] = [];
  if (requiredSkills.includes('AI') && requiredSkills.includes('Machine Learning') && /\bAI\s*\/\s*ML\b/i.test(normalizedQuery)) {
    const idx = requiredSkills.indexOf('Machine Learning');
    if (idx >= 0) {
      requiredSkills.splice(idx, 1);
      preferredSkills.push('Machine Learning');
    }
  }

  const stipendRequested = Boolean(filters.stipendRequired) || /\bstipend\b/i.test(normalizedQuery);

  const conflicts: string[] = [];
  if (/\b(remote|work from home|wfh)\b/i.test(normalizedQuery) && /\b(on-?site|onsite|in-?office|in person)\b/i.test(normalizedQuery)) {
    conflicts.push('Query requires both Remote and Onsite work modes simultaneously.');
  }
  if (/\bunpaid\b/i.test(normalizedQuery) && /\bwith\s+(?:a\s+)?stipend\b|\bpaid\b/i.test(normalizedQuery)) {
    conflicts.push('Query asks for both unpaid and paid/stipend terms simultaneously.');
  }
  if (
    inferredOppTypeOrExpConflict(inferredOpportunityType, inferredExperienceLevel, explicitYearsParsed) ||
    (/\b(?:fresher|freshers|no experience|without experience|entry[- ]level)\b/i.test(normalizedQuery) && /\b(?:senior|principal|staff|lead|director)\b/i.test(normalizedQuery))
  ) {
    conflicts.push('Query combines contradictory experience expectations.');
  }
  if (matchedCities.length >= 2) {
    conflicts.push(`Query specifies multiple incompatible cities (${matchedCities.join(' & ')}).`);
  }

  const country = explicitFilters.country ?? inferredCountry ?? null;
  const city = explicitFilters.city ?? inferredCity ?? null;
  const workMode = explicitFilters.workMode ?? inferredWorkMode ?? null;
  const opportunityType = explicitFilters.opportunityType ?? inferredOpportunityType ?? null;
  const experienceLevel = explicitFilters.experienceLevel ?? inferredExperienceLevel ?? null;
  const category = explicitFilters.category ?? inferredCategory ?? null;

  const mandatoryConstraints = {
    domainOrRole: inferredJobRole || category || undefined,
    requiredSkills: requiredSkills.length > 0 ? requiredSkills : undefined,
    country: explicitFilters.country || (inferredCountry && inferredCountry !== 'Global' ? inferredCountry : undefined),
    city: city || undefined,
    workMode: workMode || undefined,
    opportunityType: opportunityType === 'Internship' || opportunityType === 'Part-time' ? opportunityType : undefined,
    experienceLevel: experienceLevel === 'Fresher / Entry-level' || experienceLevel === 'Intern' ? experienceLevel : undefined,
    maxExperienceYears: experienceLevel === 'Fresher / Entry-level' || experienceLevel === 'Intern' ? 1 : undefined,
    stipendRequired: stipendRequested || undefined,
  };

  return {
    rawQuery,
    normalizedQuery,
    semanticQuery: [normalizedQuery, inferredJobRole, category].filter(Boolean).join(' '),
    isLikelyCompanyName: Boolean(normalizedQuery) && normalizedQuery.split(' ').length <= 4 && !inferredCategory && !inferredCountry && !inferredWorkMode && requiredSkills.length === 0,
    primaryDomain: inferredDomain ?? category ?? null,
    jobTitle: inferredJobRole ?? null,
    specialization: inferredSpecialization ?? null,
    requiredSkills,
    preferredSkills,
    requestedExperienceYears,
    industry: explicitFilters.industry ?? null,
    companyType: inferredCompanyType ?? null,
    category,
    technologies,
    jobRole: inferredJobRole ?? null,
    country,
    state: explicitFilters.state ?? null,
    city,
    preferredCountry: country,
    preferredCity: city,
    opportunityType,
    experienceLevel,
    workMode,
    salaryOrStipendExpectation: {
      requested: stipendRequested,
      type: stipendRequested ? 'stipend' : null,
      minAmount: null,
      currency: null,
      raw: null,
    },
    additionalRequirements: /\bvisa|sponsorship\b/i.test(normalizedQuery) ? ['Visa sponsorship'] : [],
    mandatoryConstraints,
    preferredConstraints: { companyType: inferredCompanyType, preferredSkills },
    conflicts,
    explicitFilters,
    inferredIntent: {
      category,
      domain: inferredDomain,
      specialization: inferredSpecialization,
      jobRole: inferredJobRole,
      country: inferredCountry,
      city: inferredCity,
      opportunityType: inferredOpportunityType,
      experienceLevel: inferredExperienceLevel,
      workMode: inferredWorkMode,
      companyType: inferredCompanyType,
      technologies,
    },
    unverifiedRequests: [],
    interpreterSource: 'deterministic' as const,
  };
}

function normalizeWeights(raw?: Partial<MatchingWeights>): MatchingWeights {
  const m: MatchingWeights = {
    roleAndDomain: raw?.roleAndDomain ?? DEFAULT_WEIGHTS.roleAndDomain,
    skills: raw?.skills ?? DEFAULT_WEIGHTS.skills,
    experience: raw?.experience ?? DEFAULT_WEIGHTS.experience,
    location: raw?.location ?? DEFAULT_WEIGHTS.location,
    opportunityType: raw?.opportunityType ?? DEFAULT_WEIGHTS.opportunityType,
    workMode: raw?.workMode ?? DEFAULT_WEIGHTS.workMode,
  };
  const sum = m.roleAndDomain + m.skills + m.experience + m.location + m.opportunityType + m.workMode;
  if (sum <= 0) return DEFAULT_WEIGHTS;
  return {
    roleAndDomain: m.roleAndDomain / sum,
    skills: m.skills / sum,
    experience: m.experience / sum,
    location: m.location / sum,
    opportunityType: m.opportunityType / sum,
    workMode: m.workMode / sum,
  };
}

function hasSkillKeywordMatch(haystack: string, skillLower: string): boolean {
  if (skillLower === 'java') {
    return /\bjava\b(?!script)/i.test(haystack);
  }
  const escaped = skillLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i').test(haystack);
}

function scoreAndFilterOpportunity(
  row: Record<string, unknown>,
  intent: ReturnType<typeof extractIntent>,
  weights: MatchingWeights,
  matchedCompanyEntityId: string | null,
) {
  if (row.verification_status !== 'VERIFIED') return null;
  if (row.application_deadline && Date.parse(String(row.application_deadline)) <= Date.now()) return null;

  const isExactCompanyMode = Boolean(matchedCompanyEntityId && String(row.company_id) === matchedCompanyEntityId);
  const title = String(row.title || '');
  const titleLow = title.toLowerCase();
  const descLow = String(row.description || '').slice(0, 1500).toLowerCase();
  const reqSkills: string[] = Array.isArray(row.required_skills) ? row.required_skills : [];
  const prefSkills: string[] = Array.isArray(row.preferred_skills) ? row.preferred_skills : [];
  const allSkills = new Set([...reqSkills, ...prefSkills].map((s) => s.toLowerCase()));
  const domainText = `${row.job_category ?? ''} ${row.domain ?? ''} ${row.specialization ?? ''}`.toLowerCase();

  // Stipend constraint
  if (intent.mandatoryConstraints.stipendRequired) {
    const stip = Number(row.stipend_amount ?? 0);
    const sal = Number(row.salary_min ?? 0);
    if (stip <= 0 && sal <= 0) return null;
  }

  // 1. Role & domain (30%)
  let roleScore = 0.75;
  const exactReasons: string[] = [];
  const targetCat = isExactCompanyMode ? '' : (intent.category || '').toLowerCase();
  const domainKeywords: Record<string, RegExp> = {
    'ios development': /\b(ios|swift|swiftui|uikit|xcode|apple developer|mobile)\b/i,
    'android development': /\b(android|kotlin|jetpack compose|mobile)\b/i,
    'mobile application development': /\b(mobile|ios|android|flutter|react native)\b/i,
    'ui/ux design': /\b(ui\/ux|ux\/ui|ux|ui designer|product design|figma)\b/i,
    'animation & vfx': /\b(animat|vfx|3d|blender|maya|motion)\b/i,
    'frontend development': /\b(frontend|front-end|react|ui engineer|web)\b/i,
    'backend development': /\b(backend|back-end|api|distributed|java|golang|python)\b/i,
    'web development': /\b(web|frontend|full[- ]?stack|react|next\.js)\b/i,
    'data science & analytics': /\b(data analy|bi analyst|data scien|analytics|sql|python)\b/i,
    'artificial intelligence & machine learning': /\b(ai\b|ml\b|machine learning|deep learning|data scientist|llm)\b/i,
    'core engineering': /\b(mechanical|mechatronic|robotics|cad|solidworks|autocad|hardware)\b/i,
  };

  if (isExactCompanyMode) {
    roleScore = 0.95;
    exactReasons.push(`${row.company_name} active verified role`);
  } else if (targetCat && domainKeywords[targetCat]) {
    const rgx = domainKeywords[targetCat];
    if (rgx.test(titleLow) || String(row.job_category || '').toLowerCase() === targetCat) {
      roleScore = 1.0;
      exactReasons.push(`${row.job_category || title} alignment`);
    } else if (rgx.test(domainText)) {
      roleScore = 0.8;
      exactReasons.push(`${row.domain || targetCat} domain`);
    } else {
      return null;
    }
  } else if (targetCat === 'software development') {
    if (/\b(software|developer|engineer|java|python|sde|full[- ]?stack|backend|frontend|forward deployed|technical services)\b/i.test(`${titleLow} ${domainText}`)) {
      roleScore = 0.85;
      exactReasons.push('Software Engineering alignment');
    } else {
      return null;
    }
  } else if (intent.requiredSkills.length > 0) {
    const hitsSkill = intent.requiredSkills.some((sk) => {
      const low = sk.toLowerCase();
      return allSkills.has(low) || hasSkillKeywordMatch(titleLow, low) || hasSkillKeywordMatch(descLow, low);
    });
    if (!hitsSkill) return null;
    roleScore = 0.88;
  } else if (intent.normalizedQuery && targetCat !== 'internships' && targetCat !== 'graduate & fresher opportunities') {
    const words = intent.normalizedQuery.toLowerCase().split(/\s+/).filter((w) => w.length >= 3);
    const hits = words.filter((w) => titleLow.includes(w) || String(row.company_name || '').toLowerCase().includes(w));
    if (hits.length === 0 && Number(row.fts_rank ?? 0) <= 0 && Number(row.semantic_similarity ?? 0) < 0.65) {
      return null;
    }
    roleScore = Math.max(0.65, Number(row.semantic_similarity ?? 0));
  }

  // 2. Skills (25%)
  let skillsScore = 0.8;
  const matchedSkills: string[] = [];
  if (!isExactCompanyMode && intent.requiredSkills.length > 0) {
    for (const sk of intent.requiredSkills) {
      const low = sk.toLowerCase();
      const isAiAlias = low === 'ai' || low === 'machine learning';
      const hasSk =
        allSkills.has(low) ||
        hasSkillKeywordMatch(titleLow, low) ||
        hasSkillKeywordMatch(descLow, low) ||
        (isAiAlias &&
          (allSkills.has('ai') ||
            allSkills.has('machine learning') ||
            allSkills.has('llm') ||
            /\b(?:ai|ml|machine learning|llm|deep learning)\b/i.test(`${titleLow} ${descLow}`)));
      if (hasSk) {
        matchedSkills.push(sk);
      } else {
        return null;
      }
    }
    skillsScore = matchedSkills.length / intent.requiredSkills.length;
    if (matchedSkills.length > 0) exactReasons.push(`${matchedSkills.join(', ')} skills`);
  }

  // 3. Experience (15%)
  let expScore = 0.8;
  const oppExp = row.experience_level ? String(row.experience_level) : null;
  const minYears = row.min_experience_years != null ? Number(row.min_experience_years) : null;
  if (!isExactCompanyMode && intent.mandatoryConstraints.maxExperienceYears !== undefined) {
    if (minYears !== null && minYears > 1.5) return null;
    if (oppExp === 'Senior' || oppExp === 'Mid-level') return null;
    if (oppExp === 'Intern' || oppExp === 'Fresher / Entry-level' || minYears === 0) {
      expScore = 1.0;
      exactReasons.push(`${oppExp || '0+ yrs'} level`);
    } else if (/\bsenior|staff|lead|manager|architect\b/i.test(title)) {
      return null;
    } else {
      expScore = 0.35;
    }
  }

  // 4. Location (15%)
  let locScore = 0.85;
  const cFilter = intent.explicitFilters.country || (!isExactCompanyMode ? intent.mandatoryConstraints.country : undefined);
  const cityFilter = intent.explicitFilters.city || (!isExactCompanyMode ? intent.mandatoryConstraints.city : undefined);
  const stateFilter = intent.explicitFilters.state;
  const rCountry = String(row.country || '').toLowerCase();
  const rState = String(row.state || '').toLowerCase();
  const rCity = String(row.city || '').toLowerCase();
  const rLoc = String(row.location_raw || '').toLowerCase();

  if (cityFilter) {
    const cf = cityFilter.toLowerCase();
    const alt = cf === 'bengaluru' ? 'bangalore' : cf;
    if (rCity.includes(cf) || rCity.includes(alt) || rLoc.includes(cf) || rLoc.includes(alt)) {
      locScore = 1.0;
      exactReasons.push(`${row.city || cityFilter}`);
    } else {
      return null;
    }
  } else if (stateFilter) {
    const sf = stateFilter.toLowerCase();
    const alt = sf.includes('karnataka') ? 'bengaluru' : sf;
    if (rState.includes(sf) || rLoc.includes(sf) || rCity.includes(alt)) {
      locScore = 1.0;
      exactReasons.push(`${row.state || stateFilter}`);
    } else {
      return null;
    }
  } else if (cFilter) {
    const cLow = cFilter.toLowerCase();
    if (rCountry === cLow || rLoc.includes(cLow)) {
      locScore = 1.0;
      exactReasons.push(`${row.country || cFilter}`);
    } else {
      return null;
    }
  }

  // 5. Opportunity Type (10%)
  let typeScore = 0.85;
  if (!isExactCompanyMode && intent.opportunityType === 'Internship') {
    const ot = String(row.opportunity_type || '').toLowerCase();
    if (ot === 'internship' || /\b(?:intern|internship|co-op|trainee)\b/i.test(title)) {
      typeScore = 1.0;
      exactReasons.push('Internship');
    } else {
      return null;
    }
  }

  // 6. Work mode (5%)
  let modeScore = 0.85;
  const reqWm = intent.explicitFilters.workMode || (!isExactCompanyMode ? intent.mandatoryConstraints.workMode : undefined);
  if (reqWm) {
    const wm = String(row.work_mode || '').toLowerCase();
    const reqLow = reqWm.toLowerCase().replace('on-site', 'onsite');
    if (!wm || wm !== reqLow) return null;
    modeScore = 1.0;
    exactReasons.push(`${row.work_mode} mode`);
  }

  const totalScore = Math.max(
    1,
    Math.min(
      100,
      Math.round(
        (roleScore * weights.roleAndDomain +
          skillsScore * weights.skills +
          expScore * weights.experience +
          locScore * weights.location +
          typeScore * weights.opportunityType +
          modeScore * weights.workMode) *
          100,
      ),
    ),
  );

  const topSkills = reqSkills.filter((sk) => !exactReasons.some((r) => r.toLowerCase().includes(sk.toLowerCase()))).slice(0, 2);
  const whyParts = [...exactReasons.slice(0, 3), ...(topSkills.length ? [`${topSkills.join(', ')} skills`] : [])];

  return {
    opportunity: {
      id: row.id,
      companyId: row.company_id,
      companyName: row.company_name,
      companySlug: row.company_slug,
      companyLogoUrl: row.company_logo_url,
      companyIndustry: row.company_industry,
      companyCareersUrl: row.company_careers_url,
      careerSourceId: row.career_source_id,
      atsJobId: row.ats_job_id,
      title: row.title,
      description: row.description,
      jobCategory: row.job_category,
      domain: row.domain,
      specialization: row.specialization,
      requiredSkills: reqSkills,
      preferredSkills: prefSkills,
      experienceLevel: row.experience_level,
      minExperienceYears: row.min_experience_years,
      maxExperienceYears: row.max_experience_years,
      experienceRaw: row.experience_raw,
      opportunityType: row.opportunity_type,
      employmentType: row.employment_type,
      locationRaw: row.location_raw,
      country: row.country,
      state: row.state,
      city: row.city,
      workMode: row.work_mode,
      salaryMin: row.salary_min,
      salaryMax: row.salary_max,
      stipendAmount: row.stipend_amount,
      currency: row.currency,
      compensationRaw: row.compensation_raw,
      applicationDeadline: row.application_deadline,
      postingDate: row.posting_date,
      originalSourceUrl: row.original_source_url,
      officialApplicationUrl: row.official_application_url,
      sourceType: row.source_type,
      sourceOrigin: row.source_origin,
      verificationStatus: row.verification_status,
      lastDiscoveredAt: row.last_discovered_at,
      lastVerifiedAt: row.last_verified_at,
    },
    relevanceScore: totalScore,
    matchQuality: totalScore >= 85 ? 'exact' : totalScore >= 65 ? 'strong' : 'partial',
    factorScores: {
      roleAndDomain: Number(roleScore.toFixed(2)),
      skills: Number(skillsScore.toFixed(2)),
      experience: Number(expScore.toFixed(2)),
      location: Number(locScore.toFixed(2)),
      opportunityType: Number(typeScore.toFixed(2)),
      workMode: Number(modeScore.toFixed(2)),
    },
    exactMatches: exactReasons,
    partialMatches: [],
    missingOrUnverifiedNotes: [],
    whyMatches:
      whyParts.length > 0
        ? `Matches ${whyParts.join(', ')}.`
        : `Verified ${row.domain || row.company_name} opening.`,
    verificationNotice: `Verified from ${String(row.source_type || 'official source').replace(/_/g, ' ')}.`,
  };
}

function buildKeywordSearchQuery(rawQuery: string, intent: ReturnType<typeof extractIntent>): string {
  const STOP_WORDS = new Set([
    'find', 'show', 'give', 'list', 'looking', 'search', 'want', 'need', 'for', 'with',
    'requiring', 'required', 'require', 'using', 'jobs', 'job', 'roles', 'role',
    'opportunities', 'opportunity', 'positions', 'position', 'openings', 'opening',
    'companies', 'company', 'candidates', 'candidate', 'who', 'have', 'has', 'that',
    'the', 'and', 'or', 'in', 'on', 'at', 'to', 'of', 'from', 'as', 'by', 'is', 'are',
    'a', 'an', 'me', 'my', 'students', 'stipend', 'salary', 'visa', 'sponsorship',
    'experience', 'no', 'without', 'zero', 'fresher', 'freshers', 'hiring',
  ]);
  const tokens = rawQuery
    .toLowerCase()
    .replace(/[^a-z0-9+.#/\s-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  const enriched = new Set<string>(tokens);
  for (const sk of intent.requiredSkills) {
    enriched.add(sk.toLowerCase());
  }
  if (intent.jobRole) {
    for (const part of intent.jobRole.toLowerCase().split(/[\s/]+/)) {
      if (part.length >= 2 && !STOP_WORDS.has(part)) enriched.add(part);
    }
  }
  return Array.from(enriched).slice(0, 8).join(' OR ');
}

function expandCompanyCategories(category: string | null): string[] {
  if (!category) return [];
  const map: Record<string, string[]> = {
    'Frontend Development': ['Frontend Development', 'Web Development', 'Software Development', 'UI/UX Design'],
    'Backend Development': ['Backend Development', 'Software Development', 'Cloud & DevOps'],
    'Web Development': ['Web Development', 'Frontend Development', 'Software Development'],
    'Mobile Application Development': ['Mobile Application Development', 'iOS Development', 'Android Development', 'Software Development'],
    'iOS Development': ['iOS Development', 'Mobile Application Development', 'Software Development'],
    'Android Development': ['Android Development', 'Mobile Application Development', 'Software Development'],
    'Data Science & Analytics': ['Data Science & Analytics', 'Data Science', 'Artificial Intelligence & Machine Learning', 'Software Development'],
    'Artificial Intelligence & Machine Learning': ['Artificial Intelligence & Machine Learning', 'Artificial Intelligence', 'Machine Learning', 'Data Science'],
    'Core Engineering': ['Core Engineering', 'Engineering', 'Software Development'],
    'UI/UX Design': ['UI/UX Design', 'Graphic Design', 'Product Management'],
    'Internships': ['Internships', 'Graduate & Fresher Opportunities', 'Software Development'],
  };
  return map[category] || [category];
}

function scoreCompanyAttributes(
  c: Record<string, unknown>,
  intent: ReturnType<typeof extractIntent>,
  hasVerifiedOpp: boolean,
): { include: boolean; score: number; reason: string; exactName: boolean } {
  const name = String(c.name || '');
  const nameLow = name.toLowerCase();
  const qLow = intent.normalizedQuery.toLowerCase();
  const exactName = Boolean(qLow) && nameLow === qLow;
  const prefixOrContainsName = Boolean(qLow) && (nameLow.startsWith(qLow) || nameLow.includes(qLow));
  const cats: string[] = Array.isArray(c.categories) ? c.categories : [];
  const catsLow = cats.map((x) => x.toLowerCase());
  const techs: string[] = Array.isArray(c.technologies) ? c.technologies : [];
  const techsLow = techs.map((x) => x.toLowerCase());
  const locations: string[] = Array.isArray(c.locations) ? c.locations : [];
  const countries: string[] = Array.isArray(c.countries) ? c.countries : [];
  const workModes: string[] = Array.isArray(c.work_modes) ? c.work_modes : [];
  const textLow = `${name} ${c.famous_for ?? ''} ${c.description ?? ''} ${c.industry ?? ''} ${cats.join(' ')} ${techs.join(' ')}`.toLowerCase();

  // Explicit filter guards
  if (intent.explicitFilters.industry && String(c.industry || '') !== intent.explicitFilters.industry) {
    return { include: false, score: 0, reason: '', exactName: false };
  }
  if (intent.explicitFilters.state) {
    const sf = intent.explicitFilters.state.toLowerCase();
    const alt = sf.includes('karnataka') ? 'bengaluru' : sf;
    if (!locations.some((l) => l.toLowerCase().includes(sf) || l.toLowerCase().includes(alt))) {
      return { include: false, score: 0, reason: '', exactName: false };
    }
  }
  if (intent.explicitFilters.workMode) {
    const wmReq = intent.explicitFilters.workMode.toLowerCase().replace('on-site', 'onsite');
    if (!workModes.some((w) => w.toLowerCase().replace('on-site', 'onsite') === wmReq)) {
      return { include: false, score: 0, reason: '', exactName: false };
    }
  }

  // Geo enforcement when city or country was explicitly requested and no matching verified opening overrides
  const reqCountry = intent.country && intent.country !== 'Global' ? intent.country : null;
  if (reqCountry && !exactName && !hasVerifiedOpp) {
    const hasGeo =
      countries.some((x) => x.toLowerCase() === reqCountry.toLowerCase()) ||
      locations.some((l) => l.toLowerCase().includes(reqCountry.toLowerCase()) || l.toLowerCase() === 'global');
    if (!hasGeo) return { include: false, score: 0, reason: '', exactName: false };
  }
  if (intent.city && !exactName && !hasVerifiedOpp) {
    const cf = intent.city.toLowerCase();
    const alt = cf === 'bengaluru' ? 'bangalore' : cf;
    const countryLow = (reqCountry || '').toLowerCase();
    const hasCityOrRegionalPresence = locations.some((l) => {
      const ll = l.toLowerCase();
      return ll.includes(cf) || ll.includes(alt) || (countryLow && ll.includes(countryLow));
    });
    if (!hasCityOrRegionalPresence) return { include: false, score: 0, reason: '', exactName: false };
  }

  let score = 0;
  const reasons: string[] = [];

  if (exactName) {
    score += 96;
    reasons.push(`Exact company match for ${name}`);
  } else if (prefixOrContainsName) {
    score += 82;
    reasons.push(`Matches "${intent.normalizedQuery}"`);
  }

  const targetCat = (intent.category || '').toLowerCase();
  const expanded = expandCompanyCategories(intent.category).map((x) => x.toLowerCase());
  if (targetCat && catsLow.some((x) => x === targetCat || x.includes(targetCat))) {
    score += 42;
    reasons.push(`${intent.category}`);
  } else if (expanded.some((ex) => catsLow.includes(ex))) {
    score += 24;
    reasons.push(`${c.industry}`);
  }

  if (intent.requiredSkills.length > 0) {
    const matchedTech = intent.requiredSkills.filter((sk) => {
      const low = sk.toLowerCase();
      if (low === 'ai' || low === 'machine learning') {
        return /\b(?:ai|ml|machine learning|llm|artificial intelligence)\b/i.test(textLow);
      }
      return techsLow.includes(low) || new RegExp(`\\b${low.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(textLow);
    });
    if (matchedTech.length > 0) {
      score += Math.min(28, matchedTech.length * 14);
      reasons.push(`Focus: ${matchedTech.join(', ')}`);
    }
  }

  if (intent.companyType === 'Startup' && /startup/i.test(`${c.industry ?? ''} ${c.company_type ?? ''}`)) {
    score += 14;
    reasons.push('Startup / Product');
  }

  if (reqCountry && (countries.some((x) => x.toLowerCase() === reqCountry.toLowerCase()) || locations.some((l) => l.toLowerCase().includes(reqCountry.toLowerCase())))) {
    score += 12;
    reasons.push(reqCountry);
  }

  if (intent.workMode && workModes.some((w) => w.toLowerCase().replace('on-site', 'onsite') === intent.workMode!.toLowerCase().replace('on-site', 'onsite'))) {
    score += 8;
  }

  const rrfSignal = Math.min(14, Math.round(Number(c.rrf_score ?? 0) * 280));
  score += rrfSignal;

  // Prevent completely unrelated semantic drift when query specifies niche skills/role & company has no matching job
  const nicheSkillOrRole = Boolean(intent.category && !['software development', 'internships', 'graduate & fresher opportunities'].includes(intent.category.toLowerCase())) || intent.requiredSkills.length > 0;
  if (nicheSkillOrRole && !hasVerifiedOpp && !exactName && !prefixOrContainsName && score < 25) {
    return { include: false, score: 0, reason: '', exactName: false };
  }
  if (!hasVerifiedOpp && !exactName && score < 16) {
    return { include: false, score: 0, reason: '', exactName: false };
  }

  if (c.featured) score += 2;

  return {
    include: true,
    score: Math.min(100, Math.max(hasVerifiedOpp ? 45 : 15, score)),
    reason: reasons.slice(0, 3).join(' · ') || `${c.industry} official career portal`,
    exactName,
  };
}

let cachedEmbeddingSession: { run: (text: string, opts: Record<string, unknown>) => Promise<unknown> } | null = null;
async function tryGenerateEmbedding(text: string): Promise<{ vector: number[] | null; latencyMs: number }> {
  const start = performance.now();
  try {
    // deno-lint-ignore no-explicit-any
    const g = globalThis as any;
    if (!g.Supabase?.ai?.Session) return { vector: null, latencyMs: 0 };
    if (!cachedEmbeddingSession) cachedEmbeddingSession = new g.Supabase.ai.Session('gte-small');
    const out = await cachedEmbeddingSession!.run(text, { mean_pool: true, normalize: true });
    const values = Array.isArray(out)
      ? out.map(Number)
      : out && typeof out === 'object' && 'length' in (out as Record<string, unknown>)
        ? Array.from(out as ArrayLike<number>, Number)
        : [];
    if (values.length === 384 && values.every(Number.isFinite)) {
      return { vector: values, latencyMs: Math.round(performance.now() - start) };
    }
  } catch {
    // Clean fallback to FTS + Trigram when inference session is unavailable
  }
  return { vector: null, latencyMs: Math.round(performance.now() - start) };
}

function mapCompanyDto(c: Record<string, unknown>) {
  const cleanSlug = c.slug ? String(c.slug).replace(/-(comp-\d+)$/i, '') : undefined;
  return {
    id: String(c.id),
    name: String(c.name),
    slug: cleanSlug,
    logoUrl: c.logo_url ? String(c.logo_url) : undefined,
    description: String(c.description || ''),
    famousFor: c.famous_for ? String(c.famous_for) : undefined,
    industry: String(c.industry || 'Global Technology'),
    companyType: c.company_type ? String(c.company_type) : undefined,
    categories: Array.isArray(c.categories) ? c.categories : [],
    technologies: Array.isArray(c.technologies) ? c.technologies : [],
    jobRoles: Array.isArray(c.job_roles) ? c.job_roles : [],
    careersUrl: String(c.careers_url || ''),
    locations: Array.isArray(c.locations) ? c.locations : [],
    countries: Array.isArray(c.countries) ? c.countries : [],
    workModes: Array.isArray(c.work_modes) ? c.work_modes : [],
    opportunityTypes: Array.isArray(c.opportunity_types) ? c.opportunity_types : [],
    experienceLevels: Array.isArray(c.experience_levels) ? c.experience_levels : [],
    lastVerified: String(c.last_verified_at || '2026-12-13'),
    featured: Boolean(c.featured),
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const startedAt = performance.now();
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

  if (!supabaseUrl || (!serviceRoleKey && !anonKey)) {
    return jsonResponse({ error: 'Supabase configuration is unavailable' }, 500);
  }

  const supabasePublic = createClient(supabaseUrl, anonKey || serviceRoleKey, {
    auth: { persistSession: false },
  });
  const supabaseAdmin = serviceRoleKey
    ? createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } })
    : null;

  const rateCheck = await checkRateLimit(supabaseAdmin, req);
  if (!rateCheck.allowed) {
    return jsonResponse(
      { error: `Rate limit reached. Please retry in ${rateCheck.retryAfterSec ?? 30}s.` },
      429,
    );
  }

  let body: {
    action?: string;
    companyId?: string;
    query?: string;
    filters?: Record<string, unknown>;
    weights?: Partial<MatchingWeights>;
    limit?: number;
  } = {};
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON request payload' }, 400);
  }

  // Fast endpoint for single Company Details page verified openings lookup
  if (body.action === 'company_opportunities' && typeof body.companyId === 'string' && body.companyId.trim()) {
    const cid = body.companyId.trim();
    const { data, error } = await supabasePublic
      .from('opportunities')
      .select('id, company_id, company_name, career_source_id, ats_job_id, title, description, job_category, domain, specialization, required_skills, preferred_skills, experience_level, min_experience_years, max_experience_years, experience_raw, opportunity_type, employment_type, location_raw, country, state, city, work_mode, salary_min, salary_max, stipend_amount, currency, compensation_raw, application_deadline, posting_date, original_source_url, official_application_url, source_type, verification_status, last_discovered_at, last_verified_at')
      .eq('company_id', cid)
      .eq('verification_status', 'VERIFIED')
      .eq('is_active', true)
      .order('last_verified_at', { ascending: false })
      .limit(30);

    if (error) {
      return jsonResponse({ error: error.message }, 502);
    }

    const nowMs = Date.now();
    const active = (Array.isArray(data) ? data : []).filter(
      (r: Record<string, unknown>) => !r.application_deadline || Date.parse(String(r.application_deadline)) > nowMs,
    );
    return jsonResponse({
      companyId: cid,
      opportunities: active.map((r: Record<string, unknown>) => ({
        id: r.id,
        companyId: r.company_id,
        companyName: r.company_name,
        atsJobId: r.ats_job_id,
        title: r.title,
        description: r.description,
        jobCategory: r.job_category,
        domain: r.domain,
        specialization: r.specialization,
        requiredSkills: Array.isArray(r.required_skills) ? r.required_skills : [],
        preferredSkills: Array.isArray(r.preferred_skills) ? r.preferred_skills : [],
        experienceLevel: r.experience_level,
        minExperienceYears: r.min_experience_years,
        maxExperienceYears: r.max_experience_years,
        experienceRaw: r.experience_raw,
        opportunityType: r.opportunity_type,
        employmentType: r.employment_type,
        locationRaw: r.location_raw,
        country: r.country,
        state: r.state,
        city: r.city,
        workMode: r.work_mode,
        salaryMin: r.salary_min,
        salaryMax: r.salary_max,
        stipendAmount: r.stipend_amount,
        currency: r.currency,
        compensationRaw: r.compensation_raw,
        applicationDeadline: r.application_deadline,
        postingDate: r.posting_date,
        originalSourceUrl: r.original_source_url,
        officialApplicationUrl: r.official_application_url,
        sourceType: r.source_type,
        verificationStatus: r.verification_status,
        lastDiscoveredAt: r.last_discovered_at,
        lastVerifiedAt: r.last_verified_at,
      })),
    });
  }

  const rawQuery = typeof body.query === 'string' ? body.query.trim() : '';
  if (rawQuery.length > 300) {
    return jsonResponse({ error: 'Search query must be 300 characters or fewer.' }, 400);
  }

  const intent = extractIntent(rawQuery, body.filters || {});
  const weights = normalizeWeights(body.weights);
  const limit = Math.max(1, Math.min(Number(body.limit ?? 24), 48));

  if (intent.conflicts.length > 0) {
    return jsonResponse({
      query: rawQuery,
      intent,
      weightsUsed: weights,
      results: [],
      totalCompanies: 0,
      totalMatchingOpportunities: 0,
      hasZeroResults: true,
      conflictNotices: intent.conflicts,
      meta: {
        searchMode: 'unified_hybrid',
        embeddingGenerated: false,
        totalLatencyMs: Math.round(performance.now() - startedAt),
      },
    });
  }

  // Check if query matches a specific company entity in public.companies
  let matchedCompanyEntity: Record<string, unknown> | null = null;
  if (intent.normalizedQuery && intent.normalizedQuery.split(' ').length <= 4) {
    const cleanPattern = intent.normalizedQuery.replace(/[%_,]/g, '');
    const { data: exactCompRows } = await supabasePublic
      .from('companies')
      .select('id, name, slug, logo_url, description, famous_for, industry, company_type, categories, technologies, job_roles, careers_url, locations, countries, work_modes, opportunity_types, experience_levels, last_verified_at, featured')
      .ilike('name', `%${cleanPattern}%`)
      .limit(10);

    if (Array.isArray(exactCompRows) && exactCompRows.length > 0) {
      const qLow = intent.normalizedQuery.toLowerCase();
      matchedCompanyEntity =
        exactCompRows.find((r) => String(r.name || '').toLowerCase() === qLow) ||
        (exactCompRows.length <= 3 && !intent.opportunityType && !intent.country ? exactCompRows[0] : null);
    }
  }

  const matchedEntityId = matchedCompanyEntity ? String(matchedCompanyEntity.id) : null;
  const ftsKeywordQuery = buildKeywordSearchQuery(rawQuery, intent);
  const { vector } = intent.semanticQuery ? await tryGenerateEmbedding(intent.semanticQuery) : { vector: null };
  const vectorStr = vector ? `[${vector.join(',')}]` : null;

  const [oppRpc, compRpcTier1] = await Promise.all([
    supabasePublic.rpc('search_verified_opportunities', {
      query_text: matchedCompanyEntity ? String(matchedCompanyEntity.name) : ftsKeywordQuery || intent.normalizedQuery || '',
      query_embedding: matchedCompanyEntity ? null : vectorStr,
      filter_country: intent.explicitFilters.country || (!matchedCompanyEntity && intent.country && intent.country !== 'Global' ? intent.country : null),
      filter_city: intent.explicitFilters.city || (!matchedCompanyEntity ? intent.city || null : null),
      filter_work_mode: intent.explicitFilters.workMode || (!matchedCompanyEntity ? intent.workMode || null : null),
      filter_opportunity_type: intent.explicitFilters.opportunityType || (!matchedCompanyEntity ? intent.opportunityType || null : null),
      filter_experience_level: null,
      filter_domain: null,
      filter_skills: null,
      stipend_required: Boolean(intent.mandatoryConstraints.stipendRequired),
      match_count: 100,
    }),
    supabasePublic.rpc('hybrid_search_companies', {
      query_text: ftsKeywordQuery || intent.normalizedQuery || '',
      query_embedding: vectorStr,
      filter_country: intent.explicitFilters.country || (intent.country && intent.country !== 'Global' ? intent.country : null),
      filter_industry: intent.industry || null,
      filter_category: matchedCompanyEntity ? null : intent.category || null,
      filter_work_mode: intent.explicitFilters.workMode === 'Onsite' ? 'On-site' : intent.explicitFilters.workMode || null,
      filter_opportunity_type: null,
      filter_experience_level: null,
      filter_technologies: null,
      filter_company_type: intent.companyType || null,
      match_count: 25,
    }),
  ]);

  if (oppRpc.error) {
    return jsonResponse({ error: `Search RPC failed: ${oppRpc.error.message}` }, 502);
  }

  // Score and deduplicate verified opportunities grouped cleanly by company_id
  const rawOpps = Array.isArray(oppRpc.data) ? oppRpc.data : [];
  const oppsByCompany = new Map<string, Array<NonNullable<ReturnType<typeof scoreAndFilterOpportunity>>>>();
  const seenOppKeys = new Set<string>();

  for (const row of rawOpps) {
    const scored = scoreAndFilterOpportunity(row as Record<string, unknown>, intent, weights, matchedEntityId);
    if (!scored) continue;
    const dedupKey = `${scored.opportunity.companyId}::${String(scored.opportunity.officialApplicationUrl)}::${String(scored.opportunity.title).trim().toLowerCase()}`;
    if (seenOppKeys.has(dedupKey)) continue;
    seenOppKeys.add(dedupKey);
    const cid = String(scored.opportunity.companyId);
    const arr = oppsByCompany.get(cid) ?? [];
    arr.push(scored);
    oppsByCompany.set(cid, arr);
  }

  // Collect candidate companies cleanly (deduped by company ID)
  const candidateCompanyMap = new Map<string, Record<string, unknown>>();
  if (matchedCompanyEntity) {
    candidateCompanyMap.set(String(matchedCompanyEntity.id), { ...matchedCompanyEntity, rrf_score: 0.9 });
  }
  for (const c of Array.isArray(compRpcTier1.data) ? compRpcTier1.data : []) {
    const cr = c as Record<string, unknown>;
    candidateCompanyMap.set(String(cr.id), cr);
  }

  if (candidateCompanyMap.size < 10) {
    const compRpcTier2 = await supabasePublic.rpc('hybrid_search_companies', {
      query_text: ftsKeywordQuery || intent.normalizedQuery || '',
      query_embedding: vectorStr,
      filter_country: intent.explicitFilters.country || (intent.country && intent.country !== 'Global' ? intent.country : null),
      filter_industry: intent.industry || null,
      filter_category: null,
      filter_work_mode: null,
      filter_opportunity_type: null,
      filter_experience_level: null,
      filter_technologies: null,
      filter_company_type: null,
      match_count: 20,
    });
    for (const c of Array.isArray(compRpcTier2.data) ? compRpcTier2.data : []) {
      const cr = c as Record<string, unknown>;
      if (!candidateCompanyMap.has(String(cr.id))) candidateCompanyMap.set(String(cr.id), cr);
    }
  }

  // Also ensure any company having verified matching opportunities is hydrated from public.companies
  const missingCompanyIds = Array.from(oppsByCompany.keys()).filter((cid) => !candidateCompanyMap.has(cid));
  if (missingCompanyIds.length > 0) {
    const { data: hydratedRows } = await supabasePublic
      .from('companies')
      .select('id, name, slug, logo_url, description, famous_for, industry, company_type, categories, technologies, job_roles, careers_url, locations, countries, work_modes, opportunity_types, experience_levels, last_verified_at, featured')
      .in('id', missingCompanyIds);
    for (const hr of Array.isArray(hydratedRows) ? hydratedRows : []) {
      const cr = hr as Record<string, unknown>;
      candidateCompanyMap.set(String(cr.id), { ...cr, rrf_score: 0.25 });
    }
  }

  // Also fill category/tech overlaps when RRF returned few domain matches (e.g. React in India or UI/UX in Bangalore)
  if (candidateCompanyMap.size < 10 && (intent.category || intent.country || intent.requiredSkills.length > 0)) {
    const expandedCats = expandCompanyCategories(intent.category);
    let q = supabasePublic
      .from('companies')
      .select('id, name, slug, logo_url, description, famous_for, industry, company_type, categories, technologies, job_roles, careers_url, locations, countries, work_modes, opportunity_types, experience_levels, last_verified_at, featured')
      .limit(18);
    if (expandedCats.length > 0) q = q.overlaps('categories', expandedCats);
    if (intent.country && intent.country !== 'Global') q = q.contains('countries', [intent.country]);
    const { data: catRows } = await q.order('featured', { ascending: false });
    for (const cr of Array.isArray(catRows) ? catRows : []) {
      const obj = cr as Record<string, unknown>;
      if (!candidateCompanyMap.has(String(obj.id))) candidateCompanyMap.set(String(obj.id), { ...obj, rrf_score: 0.2 });
    }
  }

  const unifiedResults = [];
  for (const [cid, cRow] of candidateCompanyMap.entries()) {
    const compOpps = (oppsByCompany.get(cid) ?? []).sort((a, b) => b.relevanceScore - a.relevanceScore);
    const { include, score, reason, exactName } = scoreCompanyAttributes(cRow, intent, compOpps.length > 0);
    if (!include) continue;

    unifiedResults.push({
      company: mapCompanyDto(cRow),
      companyRelevanceScore: score,
      companyMatchReason: reason,
      matchingOpportunities: compOpps,
      hasMatchingOpportunities: compOpps.length > 0,
      vacancyStatusLabel:
        compOpps.length > 0
          ? `${compOpps.length} verified active ${compOpps.length === 1 ? 'opening' : 'openings'}`
          : NO_VERIFIED_OPENING_LABEL,
      _exactName: exactName,
      _bestOppScore: compOpps[0]?.relevanceScore ?? 0,
    });
  }

  unifiedResults.sort((a, b) => {
    if (a._exactName !== b._exactName) return a._exactName ? -1 : 1;
    // Company relevance score + bonus strictly bounded by whether & how well single top job fits (NEVER job count)
    const aRank = a.companyRelevanceScore + (a._bestOppScore > 0 ? 20 + Math.round(a._bestOppScore * 0.12) : 0);
    const bRank = b.companyRelevanceScore + (b._bestOppScore > 0 ? 20 + Math.round(b._bestOppScore * 0.12) : 0);
    if (bRank !== aRank) return bRank - aRank;
    return a.company.name.localeCompare(b.company.name);
  });

  const finalResults = unifiedResults.slice(0, limit).map(({ _exactName: _e, _bestOppScore: _b, ...clean }) => clean);
  const totalMatchingOpportunities = finalResults.reduce((acc, r) => acc + r.matchingOpportunities.length, 0);
  const totalLatencyMs = Math.round(performance.now() - startedAt);
  const searchMode = vector ? 'unified_hybrid' : 'unified_fts';

  if (supabaseAdmin && rawQuery) {
    try {
      await supabaseAdmin.from('search_queries').insert({
        query_hash: (await sha256Hex(rawQuery.toLowerCase())).slice(0, 32),
        normalized_query: intent.normalizedQuery.slice(0, 180),
        parsed_intent: intent.inferredIntent,
        mandatory_constraints: intent.mandatoryConstraints,
        preferred_constraints: intent.preferredConstraints,
        matched_opportunities_count: totalMatchingOpportunities,
        matched_companies_count: finalResults.length,
        search_mode: 'hybrid_opportunities',
        latency_ms: totalLatencyMs,
      });
    } catch {
      // Never fail user search on telemetry insert
    }
  }

  return jsonResponse({
    query: rawQuery,
    intent,
    weightsUsed: weights,
    results: finalResults,
    totalCompanies: finalResults.length,
    totalMatchingOpportunities,
    hasZeroResults: finalResults.length === 0,
    conflictNotices: [],
    meta: {
      searchMode,
      embeddingGenerated: Boolean(vector),
      totalLatencyMs,
    },
  });
});
