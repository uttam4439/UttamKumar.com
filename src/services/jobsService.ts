import { ALL_JOBS } from '../data/jobsRepository';
import type { ExperienceLevel, Job, JobStatus, JobType, WorkMode } from '../types/job';
import { findJobById } from '../utils/jobValidation';
import { getSupabaseStatus, postgrestFetch } from './supabaseClient';

interface SupabaseJobRow {
  id: string;
  company_id: string | null;
  company_name: string;
  company_logo: string | null;
  role: string;
  category: string;
  job_type: string;
  experience: string;
  location: string;
  work_mode: string;
  eligibility: string;
  skills: string[];
  description: string;
  responsibilities: string[];
  requirements: string[];
  application_url: string;
  source_url: string;
  status: string;
  is_sample: boolean;
  posted_date: string;
  application_deadline: string | null;
  last_verified_at: string;
}

function mapRowToJob(row: SupabaseJobRow): Job {
  return {
    id: row.id,
    company: row.company_name,
    companyLogo: row.company_logo ?? undefined,
    role: row.role,
    category: row.category,
    jobType: row.job_type as JobType,
    experience: row.experience as ExperienceLevel,
    location: row.location,
    workMode: row.work_mode as WorkMode,
    eligibility: row.eligibility,
    skills: row.skills || [],
    description: row.description,
    responsibilities: row.responsibilities || [],
    requirements: row.requirements || [],
    applicationUrl: row.application_url,
    sourceUrl: row.source_url,
    status: row.status as JobStatus,
    isSample: row.is_sample,
    postedDate: row.posted_date,
    applicationDeadline: row.application_deadline,
    lastVerified: row.last_verified_at,
  };
}

export interface FetchJobsResult {
  jobs: Job[];
  source: 'supabase' | 'fallback';
  error?: Error;
}

/**
 * Fetches all active job drops from Supabase with resilient fallback to jobs.json.
 */
export async function fetchJobs(): Promise<FetchJobsResult> {
  const status = getSupabaseStatus();

  if (!status.isConfigured) {
    return {
      jobs: ALL_JOBS,
      source: 'fallback',
    };
  }

  const { data, error } = await postgrestFetch<SupabaseJobRow[]>(
    '/jobs?select=*&order=posted_date.desc'
  );

  if (error || !data || data.length === 0) {
    return {
      jobs: ALL_JOBS,
      source: 'fallback',
      error: error ?? undefined,
    };
  }

  return {
    jobs: data.map(mapRowToJob),
    source: 'supabase',
  };
}

/**
 * Fetches a single job drop by ID with static fallback.
 */
export async function fetchJobById(id: string): Promise<{ job: Job | undefined; source: 'supabase' | 'fallback' }> {
  const status = getSupabaseStatus();

  if (!status.isConfigured) {
    return {
      job: findJobById(ALL_JOBS, id),
      source: 'fallback',
    };
  }

  const { data, error } = await postgrestFetch<SupabaseJobRow[]>(
    `/jobs?id=eq.${encodeURIComponent(id)}&limit=1`
  );

  if (error || !data || data.length === 0) {
    return {
      job: findJobById(ALL_JOBS, id),
      source: 'fallback',
    };
  }

  return {
    job: mapRowToJob(data[0]),
    source: 'supabase',
  };
}

/**
 * Fetches jobs for a given company name or ID.
 */
export async function fetchJobsByCompany(companyName: string): Promise<Job[]> {
  const { jobs } = await fetchJobs();
  const target = companyName.toLowerCase();
  return jobs.filter((j) => {
    const jobComp = j.company.toLowerCase();
    return jobComp.includes(target) || target.includes(jobComp);
  });
}
