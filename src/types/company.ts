export type WorkMode = 'Remote' | 'Hybrid' | 'On-site';

// The 20 primary career categories defined for Opportunity Finder
export const CAREER_CATEGORIES = [
  'Software Development',
  'Mobile Application Development',
  'Web Development',
  'Backend Development',
  'Frontend Development',
  'UI/UX Design',
  'Data Science',
  'Artificial Intelligence',
  'Machine Learning',
  'Cybersecurity',
  'Cloud Computing',
  'DevOps',
  'Quality Assurance',
  'Product Management',
  'Business & Management',
  'Finance',
  'Marketing',
  'Human Resources',
  'Engineering',
  'Internships',
] as const;

export const ALL_KNOWN_CATEGORIES = [
  ...CAREER_CATEGORIES,
  'iOS Development',
  'Android Development',
  'Animation & VFX',
  'Graphic Design',
  'Artificial Intelligence & Machine Learning',
  'Data Science & Analytics',
  'Cloud & DevOps',
  'Quality Assurance & Testing',
  'Digital Marketing',
  'Graduate & Fresher Opportunities',
] as const;

export type CanonicalCareerCategory = (typeof CAREER_CATEGORIES)[number];
export type CareerCategory = (typeof ALL_KNOWN_CATEGORIES)[number];

export interface Company {
  id: string;
  slug?: string;
  name: string;
  logoUrl?: string;
  description: string;
  famousFor?: string; // Core specialty / What the company is famous for
  industry: string; // Category from CSV: "IT Services & Consulting" | "Indian Product & Startup" | "Global Technology" | "Finance & Other Industries"
  categories: CareerCategory[];
  careersUrl: string; // Official careers page URL
  locations: string[]; // Hiring regions / locations
  workModes: WorkMode[]; // Remote / Hybrid / On-site
  lastVerified: string; // YYYY-MM-DD
  isHiringChecked?: boolean; // Whether active openings were verified
  featured?: boolean;
  isSample?: boolean;
}

export interface CompanyFilterState {
  query: string;
  category: string; // 'All' or specific category
  country?: string; // 'All' or specific country
  state?: string; // 'All' or specific state
  location?: string; // 'All' or legacy region/city
  workMode: string; // 'All' or specific mode
  industry: string; // 'All' or specific industry
}

export type CompanySortOption = 'latest' | 'name' | 'featured';
