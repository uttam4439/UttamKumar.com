/**
 * Supabase Edge Function: ai-hybrid-search
 *
 * Production AI-powered Hybrid Search API for Opportunity Finder:
 * 1. Validates API key & enforces privacy-preserving hashed-IP rate limiting
 * 2. Extracts structured intent (explicit filters vs AI-inferred intent vs unverified requests)
 * 3. Checks database coverage for requested tech tags before applying hard filters
 * 4. Generates 384-dim normalized query embedding via Supabase native `gte-small`
 * 5. Executes `hybrid_search_companies` RPC combining pgvector + Postgres FTS + pg_trgm via RRF
 * 6. Attaches strictly factual "Why it matched" explanations grounded in verified fields only
 * 7. Logs anonymized query latency & usage metrics in `ai_search_logs`
 */
import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const EMBEDDING_MODEL = 'Supabase/gte-small';
const MAX_QUERY_LENGTH = 240;
const DEFAULT_LIMIT = 24;
const MAX_LIMIT = 50;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 45;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, cache-control, pragma, expires',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const NO_CACHE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate',
  Pragma: 'no-cache',
  Expires: '0',
};

const memoryRateMap = new Map<string, { windowStart: number; count: number }>();

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, ...NO_CACHE_HEADERS, 'Content-Type': 'application/json' },
  });
}

function getAllowedPublicKeys(): Set<string> {
  const keys = new Set<string>();
  const legacyAnon = Deno.env.get('SUPABASE_ANON_KEY')?.trim();
  if (legacyAnon) keys.add(legacyAnon);
  const pubRaw = Deno.env.get('SUPABASE_PUBLISHABLE_KEYS');
  if (pubRaw) {
    try {
      const parsed = JSON.parse(pubRaw) as Record<string, string>;
      for (const val of Object.values(parsed)) {
        if (typeof val === 'string' && val.trim()) keys.add(val.trim());
      }
    } catch {
      // ignore
    }
  }
  return keys;
}

function getAdminClient() {
  const url = Deno.env.get('SUPABASE_URL')?.trim();
  let secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')?.trim();
  if (!secret) {
    const secretRaw = Deno.env.get('SUPABASE_SECRET_KEYS');
    if (secretRaw) {
      try {
        const parsed = JSON.parse(secretRaw) as Record<string, string>;
        secret = parsed.default || Object.values(parsed)[0];
      } catch {
        // ignore
      }
    }
  }
  if (!url || !secret) return null;
  return createClient(url, secret, { auth: { persistSession: false } });
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function enforceRateLimit(
  adminClient: ReturnType<typeof createClient> | null,
  req: Request,
): Promise<{ allowed: boolean; retryAfterSec?: number }> {
  const rawIp =
    req.headers.get('cf-connecting-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'unknown';
  const ipHash = (await sha256Hex(`ai-search:${rawIp}`)).slice(0, 32);
  const bucketKey = `ai-search:${ipHash}`;
  const now = Date.now();

  if (adminClient) {
    try {
      const { data: existing } = await adminClient
        .from('career_guard_rate_limits')
        .select('window_start, request_count')
        .eq('key', bucketKey)
        .maybeSingle();

      if (!existing) {
        await adminClient.from('career_guard_rate_limits').upsert({
          key: bucketKey,
          window_start: new Date(now).toISOString(),
          request_count: 1,
        });
        return { allowed: true };
      }

      const windowStartMs = new Date(existing.window_start).getTime();
      if (now - windowStartMs >= RATE_LIMIT_WINDOW_MS) {
        await adminClient
          .from('career_guard_rate_limits')
          .update({ window_start: new Date(now).toISOString(), request_count: 1 })
          .eq('key', bucketKey);
        return { allowed: true };
      }

      if (existing.request_count >= RATE_LIMIT_MAX_REQUESTS) {
        const retryAfterSec = Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (now - windowStartMs)) / 1000));
        return { allowed: false, retryAfterSec };
      }

      await adminClient
        .from('career_guard_rate_limits')
        .update({ request_count: existing.request_count + 1 })
        .eq('key', bucketKey);
      return { allowed: true };
    } catch {
      // fall through to in-memory limiter
    }
  }

  const mem = memoryRateMap.get(bucketKey);
  if (!mem || now - mem.windowStart >= RATE_LIMIT_WINDOW_MS) {
    memoryRateMap.set(bucketKey, { windowStart: now, count: 1 });
    return { allowed: true };
  }
  if (mem.count >= RATE_LIMIT_MAX_REQUESTS) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (now - mem.windowStart)) / 1000)),
    };
  }
  mem.count++;
  return { allowed: true };
}

// ---------- Natural Language Intent Parser (kept in sync with src/utils/searchIntentParser.ts) ----------

const COUNTRY_RULES: Array<{ pattern: RegExp; country: string }> = [
  { pattern: /\b(india|indian|bharat|bengaluru|bangalore|mumbai|hyderabad|chennai|pune|noida|gurugram|gurgaon|delhi|ncr|kolkata|ahmedabad|kochi|jaipur)\b/i, country: 'India' },
  { pattern: /\b(united states|usa|u\.s\.a\.|u\.s\.|america|san francisco|new york|seattle|austin|california|silicon valley)\b/i, country: 'United States' },
  { pattern: /\b(united kingdom|uk|u\.k\.|britain|england|london)\b/i, country: 'United Kingdom' },
  { pattern: /\b(canada|canadian|toronto|vancouver|montreal)\b/i, country: 'Canada' },
  { pattern: /\b(germany|german|berlin|munich|deutschland)\b/i, country: 'Germany' },
  { pattern: /\b(singapore)\b/i, country: 'Singapore' },
  { pattern: /\b(australia|australian|sydney|melbourne)\b/i, country: 'Australia' },
  { pattern: /\b(uae|united arab emirates|dubai|abu dhabi)\b/i, country: 'United Arab Emirates' },
  { pattern: /\b(japan|japanese|tokyo)\b/i, country: 'Japan' },
  { pattern: /\b(france|french|paris)\b/i, country: 'France' },
  { pattern: /\b(netherlands|dutch|amsterdam)\b/i, country: 'Netherlands' },
  { pattern: /\b(ireland|irish|dublin)\b/i, country: 'Ireland' },
  { pattern: /\b(switzerland|swiss|zurich)\b/i, country: 'Switzerland' },
  { pattern: /\b(global|worldwide|international)\b/i, country: 'Global' },
];

const CATEGORY_ROLE_RULES: Array<{ pattern: RegExp; category: string; jobRole: string }> = [
  { pattern: /\b(ios|swiftui|apple developer|iphone)\b/i, category: 'iOS Development', jobRole: 'iOS Developer' },
  { pattern: /\b(android|jetpack compose)\b/i, category: 'Android Development', jobRole: 'Android Developer' },
  { pattern: /\b(mobile app|mobile application|mobile dev|mobile engineer)\b/i, category: 'Mobile Application Development', jobRole: 'Mobile App Developer' },
  { pattern: /\b(animation|vfx|3d artist|cgi|visual effects|motion design)\b/i, category: 'Animation & VFX', jobRole: 'Animator & VFX Artist' },
  { pattern: /\b(game design|game dev|game studio|game art)\b/i, category: 'Game Design & Art', jobRole: 'Game Designer & Developer' },
  { pattern: /\b(ui\/ux|ux design|ui design|product design|user experience|user interface|ux research)\b/i, category: 'UI/UX Design', jobRole: 'UI/UX Designer' },
  { pattern: /\b(graphic design|visual design|branding|brand design)\b/i, category: 'Graphic Design', jobRole: 'Graphic Designer' },
  { pattern: /\b(front-?end|frontend)\b/i, category: 'Frontend Development', jobRole: 'Frontend Developer' },
  { pattern: /\b(back-?end|backend|distributed systems|microservices|server-side)\b/i, category: 'Backend Development', jobRole: 'Backend Developer' },
  { pattern: /\b(web dev|web developer|web development|full-?stack|fullstack)\b/i, category: 'Web Development', jobRole: 'Web / Full-Stack Developer' },
  { pattern: /\b(cyber ?security|infosec|penetration testing|appsec|soc analyst|security engineer)\b/i, category: 'Cybersecurity', jobRole: 'Cybersecurity Engineer' },
  { pattern: /\b(devops|sre|site reliability|cloud computing|cloud engineer|cloud infrastructure|platform engineer)\b/i, category: 'Cloud & DevOps', jobRole: 'Cloud & DevOps Engineer' },
  { pattern: /\b(artificial intelligence|machine learning|deep learning|generative ai|genai|llm|computer vision|nlp|ml engineer|\bai\b|\bml\b)\b/i, category: 'Artificial Intelligence & Machine Learning', jobRole: 'AI / ML Engineer' },
  { pattern: /\b(data scien|data analy|analytics|big data|business intelligence)\b/i, category: 'Data Science & Analytics', jobRole: 'Data Scientist & Analyst' },
  { pattern: /\b(quality assurance|qa engineer|sdet|software testing|test automation|automation testing)\b/i, category: 'Quality Assurance & Testing', jobRole: 'QA & Test Engineer' },
  { pattern: /\b(product manag|product owner|\bpm\b)\b/i, category: 'Product Management', jobRole: 'Product Manager' },
  { pattern: /\b(digital marketing|seo|growth marketing|performance marketing)\b/i, category: 'Digital Marketing', jobRole: 'Digital Marketer' },
  { pattern: /\b(human resources|talent acquisition|recruiter|\bhr\b)\b/i, category: 'Human Resources', jobRole: 'Human Resources' },
  { pattern: /\b(software dev(?:elopment|eloper)?s?|software engineer(?:ing)?|software compan(?:y|ies)|software opportunit(?:y|ies)|software roles?|software jobs?|sde|programming|coding)\b/i, category: 'Software Development', jobRole: 'Software Engineer' },
];

const TECH_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'iOS', regex: /\biOS\b/i },
  { label: 'Android', regex: /\bAndroid\b/i },
  { label: 'Swift', regex: /\bSwift\b/i },
  { label: 'Kotlin', regex: /\bKotlin\b/i },
  { label: 'Java', regex: /\bJava\b/i },
  { label: 'React', regex: /\bReact(?:\.?js| Native)?\b/i },
  { label: 'Next.js', regex: /\bNext\.?js\b/i },
  { label: 'TypeScript', regex: /\bTypeScript\b/i },
  { label: 'JavaScript', regex: /\bJavaScript\b/i },
  { label: 'Node.js', regex: /\bNode\.?js\b/i },
  { label: 'Python', regex: /\bPython\b/i },
  { label: 'Golang', regex: /\bGolang\b/i },
  { label: 'Rust', regex: /\bRust\b/i },
  { label: 'C++', regex: /(?:^|\s)C\+\+(?:\s|$|,)/i },
  { label: 'AWS', regex: /\bAWS\b/i },
  { label: 'Azure', regex: /\bAzure\b/i },
  { label: 'GCP', regex: /\b(?:GCP|Google Cloud)\b/i },
  { label: 'Docker', regex: /\bDocker\b/i },
  { label: 'Kubernetes', regex: /\b(?:Kubernetes|K8s)\b/i },
  { label: 'Figma', regex: /\bFigma\b/i },
  { label: 'LLM', regex: /\bLLMs?\b/i },
  { label: 'AI', regex: /\b(?:AI|GenAI|Artificial Intelligence)\b/i },
  { label: 'Machine Learning', regex: /\bMachine Learning\b/i },
  { label: 'Cloud', regex: /\bCloud\b/i },
  { label: 'DevOps', regex: /\bDevOps\b/i },
  { label: 'Cybersecurity', regex: /\bCybersecurity\b/i },
  { label: 'SaaS', regex: /\bSaaS\b/i },
  { label: 'Fintech', regex: /\bFintech\b/i },
];

const UNAVAILABLE_ATTRIBUTE_RULES: Array<{ pattern: RegExp; disclosure: string }> = [
  {
    pattern: /\b(salary|salaries|ctc|lpa|package|stipend|pay|compensation|hourly rate)\b/i,
    disclosure: 'Compensation, salary packages, and stipends are not verified or stored in the Opportunity Finder directory.',
  },
  {
    pattern: /\b(openings?|vacanc(?:y|ies)|currently hiring|actively hiring|hiring now|open roles?|open positions?|job count|headcount)\b/i,
    disclosure: 'Live vacancy counts and real-time active hiring status are not tracked here — verify current openings directly on each company\'s official careers page.',
  },
  {
    pattern: /\b(visa|h1b|h-1b|relocation sponsorship|work permit|sponsorship)\b/i,
    disclosure: 'Visa sponsorship policies are not verified in this directory and must be checked on the employer\'s careers portal.',
  },
  {
    pattern: /\b(cgpa|gpa|percentage|cutoff|eligibility criteria|backlog)\b/i,
    disclosure: 'Specific academic cutoffs or eligibility thresholds are not maintained per company in this directory.',
  },
  {
    pattern: /\b(interview questions|coding round|dsa questions|syllabus|acceptance rate)\b/i,
    disclosure: 'Company-specific interview questions and selection processes are not stored in the verified directory.',
  },
];

const NATURAL_LANGUAGE_CUE_REGEX =
  /\b(find|show|looking for|companies|compan|startups?|jobs?|roles?|opportunities|with|offering|suitable for|working with|where|which|best|top|in\s+[a-z]+|for\s+freshers?|for\s+students?)\b/i;

function cleanExplicitFilter(value?: string | null): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed === 'All') return undefined;
  return trimmed;
}

interface ParsedIntent {
  rawQuery: string;
  normalizedQuery: string;
  semanticQuery: string;
  isLikelyCompanyName: boolean;
  industry: string | null;
  companyType: string | null;
  category: string | null;
  technologies: string[];
  jobRole: string | null;
  country: string | null;
  state: string | null;
  opportunityType: string | null;
  experienceLevel: string | null;
  workMode: string | null;
  explicitFilters: {
    country?: string;
    state?: string;
    industry?: string;
    category?: string;
    workMode?: string;
  };
  inferredIntent: {
    industry?: string;
    companyType?: string;
    category?: string;
    jobRole?: string;
    country?: string;
    opportunityType?: string;
    experienceLevel?: string;
    workMode?: string;
    technologies?: string[];
  };
  unverifiedRequests: string[];
}

function parseIntent(
  rawQuery: string,
  uiFilters: { country?: string; state?: string; industry?: string; category?: string; workMode?: string },
): ParsedIntent {
  const normalizedQuery = rawQuery.trim().replace(/\s+/g, ' ');
  const explicitFilters: ParsedIntent['explicitFilters'] = {
    country: cleanExplicitFilter(uiFilters.country),
    state: cleanExplicitFilter(uiFilters.state),
    industry: cleanExplicitFilter(uiFilters.industry),
    category: cleanExplicitFilter(uiFilters.category),
    workMode: cleanExplicitFilter(uiFilters.workMode),
  };

  let inferredCountry: string | undefined;
  for (const rule of COUNTRY_RULES) {
    if (rule.pattern.test(normalizedQuery)) {
      inferredCountry = rule.country;
      break;
    }
  }

  let inferredWorkMode: string | undefined;
  if (/\b(remote|work from home|wfh|distributed team)\b/i.test(normalizedQuery)) {
    inferredWorkMode = 'Remote';
  } else if (/\bhybrid\b/i.test(normalizedQuery)) {
    inferredWorkMode = 'Hybrid';
  } else if (/\b(on-?site|onsite|in-?office|in office)\b/i.test(normalizedQuery)) {
    inferredWorkMode = 'On-site';
  }

  let inferredOpportunityType: string | undefined;
  let inferredExperienceLevel: string | undefined;
  if (/\b(internships?|interns?|summer intern|winter intern)\b/i.test(normalizedQuery)) {
    inferredOpportunityType = 'Internship';
    inferredExperienceLevel = 'Intern';
  }
  if (/\b(freshers?|fresh graduates?|new grads?|entry[- ]level|campus hiring|graduate|graduates|0-1 years?)\b/i.test(normalizedQuery)) {
    if (!inferredOpportunityType) inferredOpportunityType = 'Graduate / Fresher';
    inferredExperienceLevel = 'Fresher / Entry-level';
  }

  let inferredCompanyType: string | undefined;
  let inferredIndustry: string | undefined;
  if (/\b(startups?|early[- ]stage|unicorn|product startup)\b/i.test(normalizedQuery)) {
    inferredCompanyType = 'Startup';
  } else if (/\b(it services|service[- ]based|consulting)\b/i.test(normalizedQuery)) {
    inferredIndustry = 'IT Services & Consulting';
  } else if (/\b(fintech|banking|bank|insurance|financial services)\b/i.test(normalizedQuery)) {
    if (!/\bsoftware|tech\b/i.test(normalizedQuery)) {
      inferredIndustry = 'Finance & Other Industries';
    }
  }

  let inferredCategory: string | undefined;
  let inferredJobRole: string | undefined;
  for (const rule of CATEGORY_ROLE_RULES) {
    if (rule.pattern.test(normalizedQuery)) {
      inferredCategory = rule.category;
      inferredJobRole = rule.jobRole;
      break;
    }
  }

  if (!inferredCategory && inferredOpportunityType === 'Internship') {
    inferredCategory = 'Internships';
  } else if (!inferredCategory && inferredExperienceLevel === 'Fresher / Entry-level') {
    inferredCategory = 'Graduate & Fresher Opportunities';
  }

  const detectedTechnologies = Array.from(
    new Set(TECH_PATTERNS.filter((t) => t.regex.test(normalizedQuery)).map((t) => t.label)),
  );

  const unverifiedRequests: string[] = [];
  for (const rule of UNAVAILABLE_ATTRIBUTE_RULES) {
    if (rule.pattern.test(normalizedQuery)) {
      unverifiedRequests.push(rule.disclosure);
    }
  }

  const wordCount = normalizedQuery ? normalizedQuery.split(' ').length : 0;
  const hasAnyStructuredIntent = Boolean(
    inferredCountry ||
      inferredWorkMode ||
      inferredOpportunityType ||
      inferredExperienceLevel ||
      inferredCompanyType ||
      inferredIndustry ||
      inferredCategory ||
      detectedTechnologies.length > 0,
  );
  const isLikelyCompanyName =
    Boolean(normalizedQuery) &&
    wordCount <= 4 &&
    !hasAnyStructuredIntent &&
    !NATURAL_LANGUAGE_CUE_REGEX.test(normalizedQuery);

  const inferredIntent: ParsedIntent['inferredIntent'] = {};
  if (inferredIndustry) inferredIntent.industry = inferredIndustry;
  if (inferredCompanyType) inferredIntent.companyType = inferredCompanyType;
  if (inferredCategory) inferredIntent.category = inferredCategory;
  if (inferredJobRole) inferredIntent.jobRole = inferredJobRole;
  if (inferredCountry) inferredIntent.country = inferredCountry;
  if (inferredOpportunityType) inferredIntent.opportunityType = inferredOpportunityType;
  if (inferredExperienceLevel) inferredIntent.experienceLevel = inferredExperienceLevel;
  if (inferredWorkMode) inferredIntent.workMode = inferredWorkMode;
  if (detectedTechnologies.length > 0) inferredIntent.technologies = detectedTechnologies;

  const semanticParts = [normalizedQuery];
  if (inferredJobRole && !normalizedQuery.toLowerCase().includes(inferredJobRole.toLowerCase())) {
    semanticParts.push(inferredJobRole);
  }
  if (inferredCategory && !normalizedQuery.toLowerCase().includes(inferredCategory.toLowerCase())) {
    semanticParts.push(inferredCategory);
  }

  return {
    rawQuery,
    normalizedQuery,
    semanticQuery: semanticParts.filter(Boolean).join(' '),
    isLikelyCompanyName,
    industry: explicitFilters.industry ?? inferredIndustry ?? null,
    companyType: inferredCompanyType ?? null,
    category: explicitFilters.category ?? inferredCategory ?? null,
    technologies: detectedTechnologies,
    jobRole: inferredJobRole ?? null,
    country: explicitFilters.country ?? inferredCountry ?? null,
    state: explicitFilters.state ?? null,
    opportunityType: inferredOpportunityType ?? null,
    experienceLevel: inferredExperienceLevel ?? null,
    workMode: explicitFilters.workMode ?? inferredWorkMode ?? null,
    explicitFilters,
    inferredIntent,
    unverifiedRequests,
  };
}

interface HybridRpcRow {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  description: string;
  famous_for: string | null;
  industry: string;
  company_type: string | null;
  categories: string[];
  technologies: string[];
  job_roles: string[];
  careers_url: string;
  locations: string[];
  countries: string[];
  work_modes: string[];
  opportunity_types: string[];
  experience_levels: string[];
  featured: boolean;
  last_verified_at: string;
  rrf_score: number;
  fts_rank: number | null;
  semantic_rank: number | null;
  exact_rank: number | null;
  semantic_similarity: number;
  fts_score: number;
  trigram_similarity: number;
  matched_exact: boolean;
  matched_fts: boolean;
  matched_semantic: boolean;
}

function toVectorString(embedding: unknown): string {
  let values: number[] = [];
  if (Array.isArray(embedding)) {
    values = embedding.map(Number);
  } else if (embedding && typeof embedding === 'object' && 'length' in (embedding as ArrayLike<number>)) {
    values = Array.from(embedding as ArrayLike<number>, Number);
  }
  if (values.length !== 384 || values.some((n) => !Number.isFinite(n))) {
    throw new Error(`Invalid query embedding vector (length=${values.length})`);
  }
  return `[${values.map((n) => Number(n.toFixed(7))).join(',')}]`;
}

function buildMatchReasons(row: HybridRpcRow, intent: ParsedIntent): {
  primaryReason: string;
  reasons: string[];
  matchSignals: string[];
} {
  const reasons: string[] = [];
  const signals: string[] = [];
  const qLower = intent.normalizedQuery.toLowerCase();
  const nameLower = row.name.toLowerCase();

  if (row.matched_exact) {
    if (nameLower === qLower) {
      reasons.push(`Exact company name match for "${row.name}"`);
      signals.push('Exact match');
    } else if (nameLower.startsWith(qLower) || nameLower.includes(qLower)) {
      reasons.push(`Company name matches "${intent.normalizedQuery}"`);
      signals.push('Name match');
    } else if (row.trigram_similarity >= 0.24 && intent.isLikelyCompanyName) {
      reasons.push(`Close spelling match for "${intent.normalizedQuery}"`);
      signals.push('Fuzzy spelling');
    }
  }

  if (intent.category) {
    const matchedCat = row.categories.find(
      (cat) => cat.toLowerCase() === intent.category!.toLowerCase() || cat.toLowerCase().includes(intent.category!.toLowerCase()),
    );
    if (matchedCat) {
      reasons.push(`Verified ${matchedCat} category`);
      signals.push(matchedCat);
    }
  }

  if (intent.country) {
    const hasCountry =
      row.countries.some((c) => c.toLowerCase() === intent.country!.toLowerCase()) ||
      row.locations.some((l) => l.toLowerCase().includes(intent.country!.toLowerCase()));
    if (hasCountry) {
      reasons.push(`Presence in ${intent.country}`);
      signals.push(intent.country);
    }
  }

  if (intent.workMode && row.work_modes.some((wm) => wm.toLowerCase() === intent.workMode!.toLowerCase())) {
    reasons.push(`Supports ${intent.workMode} work arrangement`);
    signals.push(intent.workMode);
  }

  if (intent.opportunityType && row.opportunity_types.some((ot) => ot.toLowerCase().includes(intent.opportunityType!.toLowerCase()))) {
    reasons.push(`Tagged for ${intent.opportunityType} opportunities`);
    signals.push(intent.opportunityType);
  } else if (
    intent.experienceLevel &&
    row.experience_levels.some((el) => el.toLowerCase().includes(intent.experienceLevel!.toLowerCase()))
  ) {
    reasons.push(`Includes ${intent.experienceLevel} programs`);
    signals.push(intent.experienceLevel);
  }

  if (intent.technologies.length > 0 && row.technologies.length > 0) {
    const matchedTechs = row.technologies.filter((t) =>
      intent.technologies.some((reqT) => reqT.toLowerCase() === t.toLowerCase()),
    );
    if (matchedTechs.length > 0) {
      reasons.push(`Explicit focus includes ${matchedTechs.join(', ')}`);
      signals.push(...matchedTechs);
    }
  }

  if (intent.companyType === 'Startup' && (row.industry === 'Indian Product & Startup' || /startup/i.test(row.company_type || ''))) {
    reasons.push(`Verified ${row.industry} company`);
    signals.push('Startup / Product');
  }

  if (row.matched_fts && reasons.length < 3) {
    reasons.push('Keyword match across verified industry & focus records');
    signals.push('Full-text');
  }

  if (row.matched_semantic && reasons.length < 3) {
    reasons.push('Semantic relevance to company domain & career tracks');
    signals.push('Semantic vector');
  }

  if (reasons.length === 0) {
    reasons.push(`Matches selected ${row.industry} criteria`);
  }

  return {
    primaryReason: reasons.slice(0, 2).join(' · '),
    reasons,
    matchSignals: Array.from(new Set(signals)),
  };
}

Deno.serve(async (req: Request) => {
  const startedAt = Date.now();

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const allowedKeys = getAllowedPublicKeys();
  const providedKey = req.headers.get('apikey')?.trim() || '';
  const bearer = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim() || '';
  if (allowedKeys.size > 0 && !allowedKeys.has(providedKey) && !allowedKeys.has(bearer)) {
    return jsonResponse({ error: 'Unauthorized client key' }, 401);
  }

  const adminClient = getAdminClient();
  const rateCheck = await enforceRateLimit(adminClient, req);
  if (!rateCheck.allowed) {
    return jsonResponse(
      {
        error: `Search rate limit reached. Please retry in ${rateCheck.retryAfterSec ?? 60} seconds.`,
        retryAfterSec: rateCheck.retryAfterSec ?? 60,
      },
      429,
    );
  }

  let body: {
    query?: unknown;
    filters?: {
      country?: string;
      state?: string;
      industry?: string;
      category?: string;
      workMode?: string;
    };
    limit?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body' }, 400);
  }

  const rawQuery = typeof body.query === 'string' ? body.query.trim() : '';
  if (rawQuery.length > MAX_QUERY_LENGTH) {
    return jsonResponse({ error: `Search query exceeds maximum length of ${MAX_QUERY_LENGTH} characters.` }, 400);
  }

  const uiFilters = body.filters && typeof body.filters === 'object' ? body.filters : {};
  const intent = parseIntent(rawQuery, uiFilters);

  const hasExplicitFilter = Boolean(
    intent.explicitFilters.country ||
      intent.explicitFilters.state ||
      intent.explicitFilters.industry ||
      intent.explicitFilters.category ||
      intent.explicitFilters.workMode,
  );

  if (!intent.normalizedQuery && !hasExplicitFilter) {
    return jsonResponse({ error: 'Please enter a natural-language search query or select a filter.' }, 400);
  }

  const limit = Number.isFinite(Number(body.limit))
    ? Math.max(1, Math.min(Number(body.limit), MAX_LIMIT))
    : DEFAULT_LIMIT;

  const supabaseUrl = Deno.env.get('SUPABASE_URL')?.trim();
  const publicApiKey = providedKey || bearer || Deno.env.get('SUPABASE_ANON_KEY')?.trim();
  if (!supabaseUrl || !publicApiKey) {
    return jsonResponse({ error: 'Supabase configuration unavailable' }, 500);
  }
  const queryClient = createClient(supabaseUrl, publicApiKey, { auth: { persistSession: false } });

  // Verify whether detected technologies exist on ANY record in Postgres before applying a hard filter.
  // Never hide valid startups/companies simply because per-company stack tags (e.g. Java, React) aren't stored.
  let appliedTechnologies: string[] | null = null;
  if (intent.technologies.length > 0 && !intent.isLikelyCompanyName) {
    const { data: techCheck } = await queryClient
      .from('companies')
      .select('id')
      .overlaps('technologies', intent.technologies)
      .limit(1);

    if (techCheck && techCheck.length > 0) {
      // Only enforce hard filter on technologies that actually exist in our verified column
      const verifiedTechs: string[] = [];
      for (const t of intent.technologies) {
        const { data: singleCheck } = await queryClient
          .from('companies')
          .select('id')
          .contains('technologies', [t])
          .limit(1);
        if (singleCheck && singleCheck.length > 0) {
          verifiedTechs.push(t);
        }
      }
      if (verifiedTechs.length > 0) {
        appliedTechnologies = verifiedTechs;
      }
      const unverifiedTechs = intent.technologies.filter((t) => !verifiedTechs.includes(t));
      if (unverifiedTechs.length > 0) {
        intent.unverifiedRequests.push(
          `Specific technology stack tags (${unverifiedTechs.join(', ')}) are not verified per company in this directory. Results reflect verified roles and sectors — please confirm tech stack on each official careers portal.`,
        );
      }
    } else {
      intent.unverifiedRequests.push(
        `Specific technology stack tags (${intent.technologies.join(', ')}) are not verified per company in this directory. Showing matching verified companies by role & sector — verify exact stack requirements on each company's careers page.`,
      );
    }
  }

  // Generate 384-dim query embedding with native Supabase gte-small when query text is non-empty
  let queryEmbeddingStr: string | null = null;
  let embeddingLatencyMs: number | null = null;
  let embeddingGenerated = false;

  if (intent.semanticQuery) {
    const embStart = Date.now();
    try {
      // @ts-expect-error Supabase.ai is provided by Supabase Edge Runtime
      const session = new Supabase.ai.Session('gte-small');
      let lastErr: unknown = null;
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          const embOutput = await session.run(intent.semanticQuery, { mean_pool: true, normalize: true });
          queryEmbeddingStr = toVectorString(embOutput);
          embeddingGenerated = true;
          break;
        } catch (err) {
          lastErr = err;
          if (attempt < 2) await new Promise((r) => setTimeout(r, 150));
        }
      }
      if (!queryEmbeddingStr && lastErr) {
        console.warn('Query embedding failed cleanly; falling back to FTS+Trigram+Filters:', lastErr);
      }
    } catch (err) {
      console.warn('Supabase.ai unavailable; falling back cleanly to FTS+Trigram:', err);
    } finally {
      embeddingLatencyMs = Date.now() - embStart;
    }
  }

  const rpcStart = Date.now();
  const stateFilter = intent.state?.trim().toLowerCase() || null;
  const rpcFetchLimit = stateFilter ? MAX_LIMIT : limit;

  const { data: rpcRows, error: rpcError } = await queryClient.rpc('hybrid_search_companies', {
    query_text: intent.normalizedQuery,
    query_embedding: queryEmbeddingStr,
    filter_country: intent.country,
    filter_industry: intent.industry,
    filter_category: intent.category,
    filter_work_mode: intent.workMode,
    filter_opportunity_type: intent.opportunityType,
    filter_experience_level: intent.experienceLevel,
    filter_technologies: appliedTechnologies,
    filter_company_type: intent.companyType,
    match_count: rpcFetchLimit,
    full_text_weight: intent.isLikelyCompanyName ? 1.1 : 1.0,
    semantic_weight: intent.isLikelyCompanyName ? 0.85 : 1.05,
    exact_weight: intent.isLikelyCompanyName ? 2.0 : 1.5,
    rrf_k: 50,
  });

  const rpcLatencyMs = Date.now() - rpcStart;

  if (rpcError) {
    console.error('hybrid_search_companies RPC error:', rpcError);
    if (adminClient) {
      await adminClient.from('ai_search_logs').insert({
        query_hash: (await sha256Hex(intent.normalizedQuery)).slice(0, 32),
        query_length: intent.normalizedQuery.length,
        parsed_intent: intent.inferredIntent,
        unverified_requests: intent.unverifiedRequests,
        result_count: 0,
        embedding_generated: embeddingGenerated,
        embedding_latency_ms: embeddingLatencyMs,
        rpc_latency_ms: rpcLatencyMs,
        total_latency_ms: Date.now() - startedAt,
        status: 'failed',
      });
    }
    return jsonResponse({ error: `Search execution failed: ${rpcError.message}` }, 500);
  }

  let rows = (Array.isArray(rpcRows) ? rpcRows : []) as HybridRpcRow[];

  // Respect explicit UI state filter when set without overriding country/category
  if (stateFilter) {
    rows = rows.filter((row) =>
      row.locations.some((loc) => loc.toLowerCase().includes(stateFilter)),
    );
  }

  // When a strict inferred category yields 0 results because the query included broader terms,
  // re-run ONCE without the strict inferred category only if no explicit UI category was chosen
  let fallbackUsed = false;
  if (rows.length === 0 && !intent.explicitFilters.category && intent.category && (intent.country || intent.companyType || intent.workMode)) {
    fallbackUsed = true;
    const { data: broaderRows } = await queryClient.rpc('hybrid_search_companies', {
      query_text: intent.normalizedQuery,
      query_embedding: queryEmbeddingStr,
      filter_country: intent.country,
      filter_industry: intent.industry,
      filter_category: null,
      filter_work_mode: intent.workMode,
      filter_opportunity_type: intent.opportunityType,
      filter_experience_level: intent.experienceLevel,
      filter_technologies: null,
      filter_company_type: intent.companyType,
      match_count: rpcFetchLimit,
    });
    if (Array.isArray(broaderRows)) {
      rows = broaderRows as HybridRpcRow[];
      if (stateFilter) {
        rows = rows.filter((row) => row.locations.some((loc) => loc.toLowerCase().includes(stateFilter)));
      }
    }
  }

  const sliced = rows.slice(0, limit);
  const formattedResults = sliced.map((row) => {
    const matchInfo = buildMatchReasons(row, intent);
    return {
      company: {
        id: row.id,
        name: row.name,
        slug: row.slug,
        logoUrl: row.logo_url || `/logos/${row.id}.png`,
        description: row.description,
        famousFor: row.famous_for || row.description,
        industry: row.industry,
        companyType: row.company_type || row.industry,
        categories: row.categories || [],
        technologies: row.technologies || [],
        jobRoles: row.job_roles || [],
        careersUrl: row.careers_url,
        locations: row.locations || [],
        countries: row.countries || [],
        workModes: row.work_modes || ['Hybrid'],
        opportunityTypes: row.opportunity_types || [],
        experienceLevels: row.experience_levels || [],
        featured: Boolean(row.featured),
        lastVerified: row.last_verified_at,
        isHiringChecked: true,
        isSample: false,
      },
      match: {
        rrfScore: Number(row.rrf_score.toFixed(5)),
        primaryReason: matchInfo.primaryReason,
        reasons: matchInfo.reasons,
        signals: matchInfo.matchSignals,
        matchedExact: row.matched_exact,
        matchedFts: row.matched_fts,
        matchedSemantic: row.matched_semantic,
      },
    };
  });

  const totalLatencyMs = Date.now() - startedAt;

  if (adminClient) {
    try {
      await adminClient.from('ai_search_logs').insert({
        query_hash: (await sha256Hex(intent.normalizedQuery)).slice(0, 32),
        query_length: intent.normalizedQuery.length,
        parsed_intent: {
          explicitFilters: intent.explicitFilters,
          inferredIntent: intent.inferredIntent,
          appliedTechnologies,
        },
        unverified_requests: intent.unverifiedRequests,
        result_count: formattedResults.length,
        embedding_generated: embeddingGenerated,
        embedding_latency_ms: embeddingLatencyMs,
        rpc_latency_ms: rpcLatencyMs,
        total_latency_ms: totalLatencyMs,
        status: 'completed',
      });
    } catch {
      // telemetry failure must never fail user search
    }
  }

  return jsonResponse({
    query: intent.normalizedQuery,
    intent,
    meta: {
      embeddingModel: EMBEDDING_MODEL,
      searchMode: embeddingGenerated ? 'hybrid_rrf_vector_fts' : 'hybrid_fts_trigram',
      totalReturned: formattedResults.length,
      embeddingLatencyMs,
      rpcLatencyMs,
      totalLatencyMs,
      fallbackUsed,
      appliedTechnologies,
    },
    results: formattedResults,
  });
});
