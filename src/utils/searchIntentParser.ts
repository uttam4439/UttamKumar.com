/**
 * Natural Language Query Understanding for Opportunity Finder Discovery Search.
 *
 * Extracts structured career intent, separates mandatory constraints vs preferred
 * preferences, detects contradictory filters, and provides a pluggable AI
 * interpretation interface with deterministic zero-cost taxonomy fallback.
 */

export interface SalaryOrStipendExpectation {
  requested: boolean;
  type: 'salary' | 'stipend' | null;
  minAmount: number | null;
  currency: string | null;
  raw: string | null;
}

export interface MandatoryConstraints {
  domainOrRole?: string;
  requiredSkills?: string[];
  country?: string;
  city?: string;
  state?: string;
  workMode?: string;
  opportunityType?: string;
  experienceLevel?: string;
  maxExperienceYears?: number;
  stipendRequired?: boolean;
}

export interface PreferredConstraints {
  preferredSkills?: string[];
  companyType?: string;
  industry?: string;
  country?: string;
  workMode?: string;
}

export interface StructuredSearchIntent {
  rawQuery: string;
  normalizedQuery: string;
  semanticQuery: string;
  isLikelyCompanyName: boolean;
  primaryDomain: string | null;
  jobTitle: string | null;
  specialization: string | null;
  requiredSkills: string[];
  preferredSkills: string[];
  requestedExperienceYears: number | null;
  industry: string | null;
  companyType: string | null;
  category: string | null;
  technologies: string[];
  jobRole: string | null;
  country: string | null;
  state: string | null;
  city: string | null;
  preferredCountry: string | null;
  preferredCity: string | null;
  opportunityType: string | null;
  experienceLevel: string | null;
  workMode: string | null;
  salaryOrStipendExpectation: SalaryOrStipendExpectation;
  additionalRequirements: string[];
  mandatoryConstraints: MandatoryConstraints;
  preferredConstraints: PreferredConstraints;
  conflicts: string[];
  explicitFilters: {
    country?: string;
    state?: string;
    city?: string;
    industry?: string;
    category?: string;
    workMode?: string;
    opportunityType?: string;
    experienceLevel?: string;
  };
  inferredIntent: {
    industry?: string;
    companyType?: string;
    category?: string;
    domain?: string;
    specialization?: string;
    jobRole?: string;
    country?: string;
    city?: string;
    opportunityType?: string;
    experienceLevel?: string;
    workMode?: string;
    technologies?: string[];
  };
  unverifiedRequests: string[];
  interpreterSource: 'deterministic' | 'pluggable_ai_merged';
}

export interface UiExplicitFilters {
  country?: string;
  state?: string;
  city?: string;
  industry?: string;
  category?: string;
  workMode?: string;
  opportunityType?: string;
  experienceLevel?: string;
  stipendRequired?: boolean;
}

export interface PluggableAiIntentRefinement {
  primaryDomain?: string | null;
  jobTitle?: string | null;
  specialization?: string | null;
  requiredSkills?: string[];
  preferredSkills?: string[];
  additionalRequirements?: string[];
}

export type PluggableAiInterpreter = (
  query: string,
  baseIntent: StructuredSearchIntent,
) => Promise<PluggableAiIntentRefinement | null>;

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
  { pattern: /\bahmedabad\b/i, city: 'Ahmedabad', country: 'India', state: 'Gujarat' },
  { pattern: /\bjaipur\b/i, city: 'Jaipur', country: 'India', state: 'Rajasthan' },
  { pattern: /\bkochi\b/i, city: 'Kochi', country: 'India', state: 'Kerala' },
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
  { pattern: /\btokyo\b/i, city: 'Tokyo', country: 'Japan' },
  { pattern: /\bdubai\b/i, city: 'Dubai', country: 'United Arab Emirates' },
];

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
  { pattern: /\b(game design|game dev|game studio|game art)\b/i, category: 'Game Design & Art', jobRole: 'Game Designer & Developer', domain: 'Gaming & Interactive', specialization: 'Game Development & Art' },
  { pattern: /\b(ui\/ux|ux\/ui|ux design|ui design|product design|user experience|user interface|ux research)\b/i, category: 'UI/UX Design', jobRole: 'UI/UX Designer', domain: 'Design & Product', specialization: 'UI/UX & Product Design' },
  { pattern: /\b(graphic design|visual design|branding|brand design)\b/i, category: 'Graphic Design', jobRole: 'Graphic Designer', domain: 'Design & Creative', specialization: 'Visual & Brand Design' },
  { pattern: /\b(front-?end|frontend)\b/i, category: 'Frontend Development', jobRole: 'Frontend Developer', domain: 'Web Engineering', specialization: 'Frontend Engineering' },
  { pattern: /\b(back-?end|backend|distributed systems|microservices|server-side)\b/i, category: 'Backend Development', jobRole: 'Backend Developer', domain: 'Software Engineering', specialization: 'Backend Engineering' },
  { pattern: /\b(web dev|web developer|web development|full-?stack|fullstack)\b/i, category: 'Web Development', jobRole: 'Web / Full-Stack Developer', domain: 'Web Engineering', specialization: 'Full-Stack Web' },
  { pattern: /\b(mechanical|mechatronics|cad engineer|robotics|solidworks|thermal|manufacturing engineer)\b/i, category: 'Core Engineering', jobRole: 'Mechanical Engineer', domain: 'Mechanical & Hardware Engineering', specialization: 'Mechanical Engineering & CAD' },
  { pattern: /\b(cyber ?security|infosec|penetration testing|appsec|soc analyst|security engineer)\b/i, category: 'Cybersecurity', jobRole: 'Cybersecurity Engineer', domain: 'Security Engineering', specialization: 'Application & Cloud Security' },
  { pattern: /\b(devops|sre|site reliability|cloud computing|cloud engineer|cloud infrastructure|platform engineer)\b/i, category: 'Cloud & DevOps', jobRole: 'Cloud & DevOps Engineer', domain: 'Cloud & Infrastructure', specialization: 'DevOps & Cloud' },
  { pattern: /\b(artificial intelligence|machine learning|deep learning|generative ai|genai|llm|computer vision|nlp|ml engineer|\bai\b|\bml\b)\b/i, category: 'Artificial Intelligence & Machine Learning', jobRole: 'AI / ML Engineer', domain: 'AI & Data Science', specialization: 'Applied ML & AI' },
  { pattern: /\b(data analy(?:st|tics)|business intelligence|bi analyst)\b/i, category: 'Data Science & Analytics', jobRole: 'Data Analyst', domain: 'Data & Analytics', specialization: 'Data & BI Analytics' },
  { pattern: /\b(data scien|big data|analytics)\b/i, category: 'Data Science & Analytics', jobRole: 'Data Scientist & Analyst', domain: 'Data & Analytics', specialization: 'Data Science & Analytics' },
  { pattern: /\b(quality assurance|qa engineer|sdet|software testing|test automation|automation testing)\b/i, category: 'Quality Assurance & Testing', jobRole: 'QA & Test Engineer', domain: 'Quality Engineering', specialization: 'QA & Test Automation' },
  { pattern: /\b(product manag|product owner|\bpm\b)\b/i, category: 'Product Management', jobRole: 'Product Manager', domain: 'Product', specialization: 'Product Management' },
  { pattern: /\b(digital marketing|seo|growth marketing|performance marketing)\b/i, category: 'Digital Marketing', jobRole: 'Digital Marketer', domain: 'Marketing & Growth', specialization: 'Digital Marketing' },
  { pattern: /\b(human resources|talent acquisition|recruiter|\bhr\b)\b/i, category: 'Human Resources', jobRole: 'Human Resources', domain: 'People & Talent', specialization: 'Talent Acquisition' },
  { pattern: /\b(java developer|java engineer|java jobs?)\b/i, category: 'Software Development', jobRole: 'Java Developer', domain: 'Software Engineering', specialization: 'Java Backend & Systems' },
  { pattern: /\b(software dev(?:elopment|eloper)?s?|software engineer(?:ing)?|software compan(?:y|ies)|software opportunit(?:y|ies)|software roles?|software jobs?|sde|programming|coding)\b/i, category: 'Software Development', jobRole: 'Software Engineer', domain: 'Software Engineering', specialization: 'Software Engineering' },
];

const TECH_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'iOS', regex: /\biOS\b/i },
  { label: 'Swift', regex: /\bSwift\b/i },
  { label: 'SwiftUI', regex: /\bSwiftUI\b/i },
  { label: 'UIKit', regex: /\bUIKit\b/i },
  { label: 'Android', regex: /\bAndroid\b/i },
  { label: 'Kotlin', regex: /\bKotlin\b/i },
  { label: 'Flutter', regex: /\bFlutter\b/i },
  { label: 'Java', regex: /\bJava\b(?!script)/i },
  { label: 'Spring Boot', regex: /\bSpring\s*Boot\b/i },
  { label: 'React', regex: /\bReact(?:\.?js| Native)?\b/i },
  { label: 'Next.js', regex: /\bNext\.?js\b/i },
  { label: 'TypeScript', regex: /\bTypeScript\b/i },
  { label: 'JavaScript', regex: /\bJavaScript\b/i },
  { label: 'Node.js', regex: /\bNode\.?js\b/i },
  { label: 'Python', regex: /\bPython\b/i },
  { label: 'SQL', regex: /\b(?:SQL|PostgreSQL|MySQL)\b/i },
  { label: 'Golang', regex: /\bGolang\b/i },
  { label: 'Rust', regex: /\bRust\b/i },
  { label: 'C++', regex: /(?:^|\s)C\+\+(?:\s|$|,)/i },
  { label: 'AWS', regex: /\bAWS\b/i },
  { label: 'Azure', regex: /\bAzure\b/i },
  { label: 'GCP', regex: /\b(?:GCP|Google Cloud)\b/i },
  { label: 'Docker', regex: /\bDocker\b/i },
  { label: 'Kubernetes', regex: /\b(?:Kubernetes|K8s)\b/i },
  { label: 'PyTorch', regex: /\bPyTorch\b/i },
  { label: 'TensorFlow', regex: /\bTensorFlow\b/i },
  { label: 'Figma', regex: /\bFigma\b/i },
  { label: 'CAD', regex: /\b(?:AutoCAD|SolidWorks|CAD)\b/i },
  { label: 'LLM', regex: /\bLLMs?\b/i },
  { label: 'AI', regex: /\b(?:AI|GenAI|Artificial Intelligence)\b/i },
  { label: 'Machine Learning', regex: /\b(?:Machine Learning|ML)\b/i },
  { label: 'Cloud', regex: /\bCloud\b/i },
  { label: 'DevOps', regex: /\bDevOps\b/i },
  { label: 'Cybersecurity', regex: /\bCybersecurity\b/i },
  { label: 'SaaS', regex: /\bSaaS\b/i },
  { label: 'Fintech', regex: /\bFintech\b/i },
];

const UNAVAILABLE_ATTRIBUTE_RULES: Array<{ pattern: RegExp; disclosure: string }> = [
  {
    pattern: /\b(salary|salaries|ctc|lpa|package|stipend|pay|compensation|hourly rate)\b/i,
    disclosure: 'Salary or stipend figures are only shown when explicitly stated on verified official listings and are never estimated.',
  },
  {
    pattern: /\b(openings?|vacanc(?:y|ies)|currently hiring|actively hiring|hiring now|open roles?|open positions?|job count|headcount)\b/i,
    disclosure: 'Live vacancy counts depend on synced official ATS feeds — confirm current availability on the official company application page.',
  },
  {
    pattern: /\b(visa|h1b|h-1b|relocation sponsorship|work permit|sponsorship)\b/i,
    disclosure: 'Visa sponsorship availability is not guaranteed across employers unless explicitly stated inside an official verified posting.',
  },
  {
    pattern: /\b(cgpa|gpa|percentage|cutoff|eligibility criteria|backlog)\b/i,
    disclosure: 'Academic cutoff thresholds are rarely published uniformly and must be checked inside each official job description.',
  },
  {
    pattern: /\b(interview questions|coding round|dsa questions|syllabus|acceptance rate)\b/i,
    disclosure: 'Company-specific interview questions are not stored in Opportunity Finder.',
  },
];

const NATURAL_LANGUAGE_CUE_REGEX =
  /\b(find|show|looking for|companies|compan|startups?|jobs?|roles?|opportunities|with|offering|suitable for|working with|requiring|where|which|best|top|in\s+[a-z]+|for\s+freshers?|for\s+students?|without\s+experience)\b/i;

function cleanExplicitFilter(value?: string): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed === 'All') return undefined;
  return trimmed;
}

function parseCompensationExpectation(rawQuery: string, stipendFlag?: boolean): SalaryOrStipendExpectation {
  const isStipend = Boolean(stipendFlag || /\bstipend\b/i.test(rawQuery));
  const isSalary = /\b(salary|ctc|lpa|package|compensation|pay(?:ing)?)\b/i.test(rawQuery);
  if (!isStipend && !isSalary) {
    return { requested: false, type: null, minAmount: null, currency: null, raw: null };
  }
  const amountMatch = rawQuery.match(/(₹|INR|\$|USD|€|EUR|£|GBP)?\s*([\d,]+(?:\.\d+)?)\s*(k|lpa)?/i);
  let minAmount: number | null = null;
  let currency: string | null = null;
  if (amountMatch && amountMatch[2]) {
    const rawNum = Number(amountMatch[2].replace(/,/g, ''));
    if (!Number.isNaN(rawNum) && rawNum > 0) {
      const unit = (amountMatch[3] || '').toLowerCase();
      minAmount = unit === 'k' ? rawNum * 1000 : unit === 'lpa' ? rawNum * 100000 : rawNum;
    }
    const sym = (amountMatch[1] || '').toUpperCase();
    currency = sym === '₹' || sym === 'INR' || unitIsLpa(amountMatch[3]) ? 'INR' : sym === '$' || sym === 'USD' ? 'USD' : null;
  }
  return {
    requested: true,
    type: isStipend ? 'stipend' : 'salary',
    minAmount,
    currency,
    raw: amountMatch?.[0]?.trim() || (isStipend ? 'stipend' : 'salary'),
  };
}

function unitIsLpa(unit?: string): boolean {
  return Boolean(unit && unit.toLowerCase() === 'lpa');
}

function detectQueryConflicts(
  rawQuery: string,
  inferredWorkMode: string | undefined,
  inferredOppType: string | undefined,
  inferredExpLevel: string | undefined,
  requestedYears: number | null,
  matchedCities: string[],
  matchedCountries: string[],
): string[] {
  const conflicts: string[] = [];
  const lower = rawQuery.toLowerCase();

  const hasRemote = /\b(remote|work from home|wfh)\b/.test(lower);
  const hasOnsite = /\b(on-?site|onsite|in-?office|in person)\b/.test(lower);
  if (hasRemote && hasOnsite) {
    conflicts.push('Query requires both Remote and Onsite work modes simultaneously.');
  }

  if (/\bunpaid\b/.test(lower) && /\bwith\s+(?:a\s+)?stipend\b|\bpaid\b/.test(lower)) {
    conflicts.push('Query asks for both unpaid and paid/stipend terms simultaneously.');
  }

  if (/\b(?:fresher|freshers|no experience|without experience|entry[- ]level)\b/.test(lower) && /\b(?:senior|principal|staff|lead|director)\b/.test(lower)) {
    conflicts.push('Query mixes contradictory experience levels (fresher/no-experience and senior/lead).');
  }

  if (
    (inferredOppType === 'Internship' || inferredExpLevel === 'Fresher / Entry-level') &&
    requestedYears !== null &&
    requestedYears >= 5
  ) {
    conflicts.push(`Query combines ${inferredOppType || inferredExpLevel} with ${requestedYears}+ years of experience.`);
  }

  if (matchedCities.length >= 2) {
    conflicts.push(`Query specifies multiple incompatible onsite cities (${matchedCities.join(' & ')}).`);
  } else if (matchedCountries.length >= 2 && !matchedCountries.includes('Global') && inferredWorkMode !== 'Remote') {
    const distinctSpecific = matchedCountries.filter((c) => c !== 'Global');
    if (distinctSpecific.length >= 2) {
      conflicts.push(`Query specifies conflicting countries (${distinctSpecific.join(' & ')}).`);
    }
  }

  return conflicts;
}

/**
 * Parses a natural-language search query together with any explicit UI filter
 * selections into structured search intent, mandatory/preferred constraints,
 * conflict detection, and honest verification disclosures.
 */
export function parseNaturalLanguageSearchIntent(
  rawQuery: string,
  uiFilters: UiExplicitFilters = {},
): StructuredSearchIntent {
  const normalizedQuery = rawQuery.trim().replace(/\s+/g, ' ');
  const explicitFilters: StructuredSearchIntent['explicitFilters'] = {
    country: cleanExplicitFilter(uiFilters.country),
    state: cleanExplicitFilter(uiFilters.state),
    city: cleanExplicitFilter(uiFilters.city),
    industry: cleanExplicitFilter(uiFilters.industry),
    category: cleanExplicitFilter(uiFilters.category),
    workMode: cleanExplicitFilter(uiFilters.workMode),
    opportunityType: cleanExplicitFilter(uiFilters.opportunityType),
    experienceLevel: cleanExplicitFilter(uiFilters.experienceLevel),
  };

  // Detect cities and countries
  const matchedCities: string[] = [];
  let inferredCity: string | undefined;
  let inferredState: string | undefined;
  let cityCountry: string | undefined;
  for (const rule of CITY_RULES) {
    if (rule.pattern.test(normalizedQuery)) {
      matchedCities.push(rule.city);
      if (!inferredCity) {
        inferredCity = rule.city;
        cityCountry = rule.country;
        inferredState = rule.state;
      }
    }
  }

  const matchedCountries: string[] = [];
  let inferredCountry: string | undefined;
  for (const rule of COUNTRY_RULES) {
    if (rule.pattern.test(normalizedQuery)) {
      matchedCountries.push(rule.country);
      if (!inferredCountry) {
        inferredCountry = rule.country;
      }
    }
  }
  if (!inferredCountry && cityCountry) {
    inferredCountry = cityCountry;
  }

  let inferredWorkMode: string | undefined;
  if (/\b(remote|work from home|wfh|distributed team)\b/i.test(normalizedQuery)) {
    inferredWorkMode = 'Remote';
  } else if (/\bhybrid\b/i.test(normalizedQuery)) {
    inferredWorkMode = 'Hybrid';
  } else if (/\b(on-?site|onsite|in-?office|in office)\b/i.test(normalizedQuery)) {
    inferredWorkMode = 'Onsite';
  }

  let inferredOpportunityType: string | undefined;
  let inferredExperienceLevel: string | undefined;
  let requestedExperienceYears: number | null = null;

  const expMatch = normalizedQuery.match(/\b(\d{1,2})\+?\s*years?\s+(?:of\s+)?experience\b/i);
  const explicitYearsParsed = expMatch ? Number(expMatch[1]) : null;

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
    requestedExperienceYears = explicitYearsParsed;
    if (requestedExperienceYears >= 5) inferredExperienceLevel = 'Senior';
    else if (requestedExperienceYears >= 2) inferredExperienceLevel = 'Mid-level';
    else inferredExperienceLevel = 'Fresher / Entry-level';
  } else if (/\bsenior\b/i.test(normalizedQuery)) {
    inferredExperienceLevel = 'Senior';
  }

  if (!inferredOpportunityType && /\b(part[- ]?time)\b/i.test(normalizedQuery)) {
    inferredOpportunityType = 'Part-time';
  } else if (!inferredOpportunityType && /\b(freelance|contract)\b/i.test(normalizedQuery)) {
    inferredOpportunityType = 'Contract / Freelance';
  } else if (!inferredOpportunityType && /\b(jobs?|roles?|full[- ]?time)\b/i.test(normalizedQuery)) {
    // Only infer Full-time if explicitly stated or contextual software job query (kept flexible unless 'full-time' is explicit)
    if (/\bfull[- ]?time\b/i.test(normalizedQuery)) inferredOpportunityType = 'Full-time Job';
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
  let inferredDomain: string | undefined;
  let inferredSpecialization: string | undefined;
  for (const rule of CATEGORY_ROLE_RULES) {
    if (rule.pattern.test(normalizedQuery)) {
      inferredCategory = rule.category;
      inferredJobRole = rule.jobRole;
      inferredDomain = rule.domain;
      inferredSpecialization = rule.specialization;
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

  // Separate mandatory skills ("requiring X", "with X", "for X") vs preferred
  const requiredSkills: string[] = [];
  const preferredSkills: string[] = [];
  const preferredTechCue = normalizedQuery.match(/(?:preferably|ideally|plus|bonus|optional)\s+([^,.]+)/i)?.[1]?.toLowerCase() ?? '';
  for (const tech of detectedTechnologies) {
    if (preferredTechCue && preferredTechCue.includes(tech.toLowerCase())) {
      preferredSkills.push(tech);
    } else {
      requiredSkills.push(tech);
    }
  }

  const salaryOrStipendExpectation = parseCompensationExpectation(normalizedQuery, uiFilters.stipendRequired);

  const additionalRequirements: string[] = [];
  if (/\b(visa|sponsorship|h1b|relocation)\b/i.test(normalizedQuery)) {
    additionalRequirements.push('Visa sponsorship');
  }
  if (/\b(immediate joining|immediately available)\b/i.test(normalizedQuery)) {
    additionalRequirements.push('Immediate joining');
  }

  // If the user explicitly asks for "AI/ML companies", allow either AI or Machine Learning
  if (requiredSkills.includes('AI') && requiredSkills.includes('Machine Learning') && /\bAI\s*\/\s*ML\b/i.test(normalizedQuery)) {
    const mlIdx = requiredSkills.indexOf('Machine Learning');
    if (mlIdx >= 0) {
      requiredSkills.splice(mlIdx, 1);
      if (!preferredSkills.includes('Machine Learning')) preferredSkills.push('Machine Learning');
    }
  }

  const conflicts = detectQueryConflicts(
    normalizedQuery,
    inferredWorkMode,
    inferredOpportunityType,
    inferredExperienceLevel,
    requestedExperienceYears,
    matchedCities,
    matchedCountries,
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
      inferredCity ||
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

  const resolvedCountry = explicitFilters.country ?? inferredCountry ?? null;
  const resolvedCity = explicitFilters.city ?? inferredCity ?? null;
  const resolvedState = explicitFilters.state ?? inferredState ?? null;
  const resolvedIndustry = explicitFilters.industry ?? inferredIndustry ?? null;
  const resolvedCategory = explicitFilters.category ?? inferredCategory ?? null;
  const resolvedWorkMode = explicitFilters.workMode ?? inferredWorkMode ?? null;
  const resolvedOppType = explicitFilters.opportunityType ?? inferredOpportunityType ?? null;
  const resolvedExpLevel = explicitFilters.experienceLevel ?? inferredExperienceLevel ?? null;

  const mandatoryConstraints: MandatoryConstraints = {};
  if (inferredJobRole || resolvedCategory) mandatoryConstraints.domainOrRole = inferredJobRole || resolvedCategory || undefined;
  if (requiredSkills.length > 0) mandatoryConstraints.requiredSkills = requiredSkills;
  if (explicitFilters.country || (inferredCountry && inferredCountry !== 'Global')) {
    mandatoryConstraints.country = resolvedCountry || undefined;
  }
  if (resolvedCity) mandatoryConstraints.city = resolvedCity;
  if (resolvedWorkMode) mandatoryConstraints.workMode = resolvedWorkMode;
  if (resolvedOppType === 'Internship' || resolvedOppType === 'Part-time') {
    mandatoryConstraints.opportunityType = resolvedOppType;
  }
  if (resolvedExpLevel === 'Fresher / Entry-level' || resolvedExpLevel === 'Intern') {
    mandatoryConstraints.experienceLevel = resolvedExpLevel;
    mandatoryConstraints.maxExperienceYears = 1;
  }
  if (salaryOrStipendExpectation.requested && salaryOrStipendExpectation.type === 'stipend') {
    mandatoryConstraints.stipendRequired = true;
  }

  const preferredConstraints: PreferredConstraints = {};
  if (preferredSkills.length > 0) preferredConstraints.preferredSkills = preferredSkills;
  if (inferredCompanyType) preferredConstraints.companyType = inferredCompanyType;
  if (resolvedIndustry) preferredConstraints.industry = resolvedIndustry;

  const inferredIntent: StructuredSearchIntent['inferredIntent'] = {};
  if (inferredIndustry) inferredIntent.industry = inferredIndustry;
  if (inferredCompanyType) inferredIntent.companyType = inferredCompanyType;
  if (inferredCategory) inferredIntent.category = inferredCategory;
  if (inferredDomain) inferredIntent.domain = inferredDomain;
  if (inferredSpecialization) inferredIntent.specialization = inferredSpecialization;
  if (inferredJobRole) inferredIntent.jobRole = inferredJobRole;
  if (inferredCountry) inferredIntent.country = inferredCountry;
  if (inferredCity) inferredIntent.city = inferredCity;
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
    primaryDomain: inferredDomain ?? resolvedCategory ?? resolvedIndustry ?? null,
    jobTitle: inferredJobRole ?? null,
    specialization: inferredSpecialization ?? null,
    requiredSkills,
    preferredSkills,
    requestedExperienceYears,
    industry: resolvedIndustry,
    companyType: inferredCompanyType ?? null,
    category: resolvedCategory,
    technologies: detectedTechnologies,
    jobRole: inferredJobRole ?? null,
    country: resolvedCountry,
    state: resolvedState,
    city: resolvedCity,
    preferredCountry: resolvedCountry,
    preferredCity: resolvedCity,
    opportunityType: resolvedOppType,
    experienceLevel: resolvedExpLevel,
    workMode: resolvedWorkMode,
    salaryOrStipendExpectation,
    additionalRequirements,
    mandatoryConstraints,
    preferredConstraints,
    conflicts,
    explicitFilters,
    inferredIntent,
    unverifiedRequests,
    interpreterSource: 'deterministic',
  };
}

/**
 * Pluggable AI interpretation entry point: always runs deterministic taxonomy
 * rules as guaranteed baseline, and cleanly merges optional AI refinement when configured.
 */
export async function interpretQueryWithPluggableAi(
  rawQuery: string,
  uiFilters: UiExplicitFilters = {},
  aiInterpreter?: PluggableAiInterpreter,
): Promise<StructuredSearchIntent> {
  const base = parseNaturalLanguageSearchIntent(rawQuery, uiFilters);
  if (!aiInterpreter || !rawQuery.trim()) {
    return base;
  }

  try {
    const refinement = await aiInterpreter(rawQuery, base);
    if (!refinement) return base;

    const mergedReq = Array.from(
      new Set([...base.requiredSkills, ...(refinement.requiredSkills ?? [])]),
    ).slice(0, 12);
    const mergedPref = Array.from(
      new Set([...base.preferredSkills, ...(refinement.preferredSkills ?? [])]),
    ).slice(0, 10);

    return {
      ...base,
      primaryDomain: base.primaryDomain ?? refinement.primaryDomain ?? null,
      jobTitle: base.jobTitle ?? refinement.jobTitle ?? null,
      specialization: base.specialization ?? refinement.specialization ?? null,
      requiredSkills: mergedReq,
      preferredSkills: mergedPref,
      additionalRequirements: Array.from(
        new Set([...base.additionalRequirements, ...(refinement.additionalRequirements ?? [])]),
      ),
      interpreterSource: 'pluggable_ai_merged',
    };
  } catch {
    return base;
  }
}
