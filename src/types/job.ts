export type JobType = 'Internship' | 'Full-time' | 'Part-time' | 'Contract';

export type WorkMode = 'Remote' | 'Hybrid' | 'On-site';

export type ExperienceLevel =
  | 'Fresher'
  | '0-1 years'
  | '1-3 years'
  | '3-5 years'
  | '5+ years';

export type JobStatus = 'active' | 'expired' | 'unverified';

export interface Job {
  id: string;
  detailPath?: string;
  company: string;
  companyLogo?: string;
  role: string;
  category: string;
  jobType: JobType;
  experience: ExperienceLevel;
  location: string;
  workMode: WorkMode;
  eligibility: string;
  skills: string[];
  description: string;
  responsibilities: string[];
  requirements: string[];
  postedDate: string; // YYYY-MM-DD
  applicationDeadline: string | null; // YYYY-MM-DD or null
  lastVerified: string; // YYYY-MM-DD
  status: JobStatus;
  applicationUrl: string;
  sourceUrl: string;
  isSample?: boolean;
}

export interface JobFilterState {
  query: string;
  jobType: string;
  experience: string;
  country?: string;
  state?: string;
  location?: string;
  workMode: string;
  category: string;
  includeExpired: boolean;
}

export type JobSortOption = 'latest' | 'company';

export interface DuplicateJobIssue {
  type: 'id' | 'applicationUrl' | 'roleSignature';
  jobIds: string[];
  detail: string;
}
