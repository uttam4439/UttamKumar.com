/**
 * Natural Language Query Understanding for Opportunity Finder AI Hybrid Search.
 *
 * Extracts structured intent from natural-language user queries while cleanly
 * separating explicit user filters, AI-inferred intent, and requests for
 * attributes not currently verified in the Opportunity Finder database (such as
 * salaries, live open vacancies, or unverified tech-stack tags).
 */

export interface StructuredSearchIntent {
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

export interface UiExplicitFilters {
  country?: string;
  state?: string;
  industry?: string;
  category?: string;
  workMode?: string;
}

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

const CATEGORY_ROLE_RULES: Array<{
  pattern: RegExp;
  category: string;
  jobRole: string;
}> = [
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

function cleanExplicitFilter(value?: string): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed === 'All') return undefined;
  return trimmed;
}

/**
 * Parses a natural-language search query together with any explicit UI filter
 * selections into structured search parameters and honest verification notes.
 */
export function parseNaturalLanguageSearchIntent(
  rawQuery: string,
  uiFilters: UiExplicitFilters = {},
): StructuredSearchIntent {
  const normalizedQuery = rawQuery.trim().replace(/\s+/g, ' ');
  const explicitFilters: StructuredSearchIntent['explicitFilters'] = {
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
    if (!inferredCountry || inferredCountry === 'India') {
      // Directory labels Indian Startups cleanly, while Startup type filter captures global matches containing 'startup'
    }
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

  // Fallback category hints when internship or fresher is primary intent without role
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

  const inferredIntent: StructuredSearchIntent['inferredIntent'] = {};
  if (inferredIndustry) inferredIntent.industry = inferredIndustry;
  if (inferredCompanyType) inferredIntent.companyType = inferredCompanyType;
  if (inferredCategory) inferredIntent.category = inferredCategory;
  if (inferredJobRole) inferredIntent.jobRole = inferredJobRole;
  if (inferredCountry) inferredIntent.country = inferredCountry;
  if (inferredOpportunityType) inferredIntent.opportunityType = inferredOpportunityType;
  if (inferredExperienceLevel) inferredIntent.experienceLevel = inferredExperienceLevel;
  if (inferredWorkMode) inferredIntent.workMode = inferredWorkMode;
  if (detectedTechnologies.length > 0) inferredIntent.technologies = detectedTechnologies;

  // Merge explicit UI filters on top of inferred intent cleanly
  const resolvedCountry = explicitFilters.country ?? inferredCountry ?? null;
  const resolvedIndustry = explicitFilters.industry ?? inferredIndustry ?? null;
  const resolvedCategory = explicitFilters.category ?? inferredCategory ?? null;
  const resolvedWorkMode = explicitFilters.workMode ?? inferredWorkMode ?? null;

  // Build focused semantic query combining normalized words with inferred concepts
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
    industry: resolvedIndustry,
    companyType: inferredCompanyType ?? null,
    category: resolvedCategory,
    technologies: detectedTechnologies,
    jobRole: inferredJobRole ?? null,
    country: resolvedCountry,
    state: explicitFilters.state ?? null,
    opportunityType: inferredOpportunityType ?? null,
    experienceLevel: inferredExperienceLevel ?? null,
    workMode: resolvedWorkMode,
    explicitFilters,
    inferredIntent,
    unverifiedRequests,
  };
}
