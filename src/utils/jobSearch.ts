import type { Job } from '../types/job';

/**
 * Searches jobs by matching all whitespace-separated query tokens against
 * job title (role), company name, skills, location, category, and eligibility.
 */
export function searchJobs(jobs: Job[], rawQuery: string): Job[] {
  const normalizedQuery = rawQuery.trim().toLowerCase();
  if (!normalizedQuery) return jobs;

  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);

  return jobs.filter((job) => {
    const searchableCorpus = [
      job.role,
      job.company,
      job.category,
      job.location,
      job.workMode,
      job.jobType,
      job.eligibility,
      ...job.skills,
    ]
      .join(' ')
      .toLowerCase();

    return tokens.every((token) => searchableCorpus.includes(token));
  });
}
