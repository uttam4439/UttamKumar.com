import type { DuplicateJobIssue, Job, JobStatus } from '../types/job';

/**
 * Validates that an external URL uses HTTP or HTTPS and has a valid host.
 * Prevents unsafe schemes like javascript:, data:, or vbscript:.
 */
export function isValidHttpUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;

  try {
    const parsed = new URL(trimmed);
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Returns today's date as YYYY-MM-DD in local time for consistent deadline comparisons.
 */
export function toIsoDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Resolves the effective status of a job, automatically marking it as expired
 * when its applicationDeadline has passed.
 */
export function getEffectiveJobStatus(job: Job, referenceDate: Date = new Date()): JobStatus {
  if (job.status === 'expired') {
    return 'expired';
  }

  if (job.applicationDeadline) {
    const todayIso = toIsoDateString(referenceDate);
    if (/^\d{4}-\d{2}-\d{2}$/.test(job.applicationDeadline) && job.applicationDeadline < todayIso) {
      return 'expired';
    }
  }

  if (job.status === 'unverified') {
    return 'unverified';
  }

  return 'active';
}

export function isJobActive(job: Job, referenceDate: Date = new Date()): boolean {
  return getEffectiveJobStatus(job, referenceDate) === 'active';
}

export function findJobById(jobs: Job[], id: string | undefined): Job | undefined {
  if (!id) return undefined;
  const normalizedId = id.trim().toLowerCase();
  return jobs.find((job) => job.id.trim().toLowerCase() === normalizedId);
}

/**
 * Detects duplicate job IDs, duplicate application URLs, or duplicate (company + role + location) signatures.
 */
export function detectDuplicateJobs(jobs: Job[]): DuplicateJobIssue[] {
  const issues: DuplicateJobIssue[] = [];
  const byId = new Map<string, string[]>();
  const byUrl = new Map<string, string[]>();
  const bySignature = new Map<string, string[]>();

  for (const job of jobs) {
    const normId = job.id.trim().toLowerCase();
    byId.set(normId, [...(byId.get(normId) ?? []), job.id]);

    const normUrl = job.applicationUrl.trim().toLowerCase().replace(/\/+$/, '');
    if (normUrl) {
      byUrl.set(normUrl, [...(byUrl.get(normUrl) ?? []), job.id]);
    }

    const sig = `${job.company.trim().toLowerCase()}|${job.role.trim().toLowerCase()}|${job.location.trim().toLowerCase()}`;
    bySignature.set(sig, [...(bySignature.get(sig) ?? []), job.id]);
  }

  for (const [id, jobIds] of byId.entries()) {
    if (jobIds.length > 1) {
      issues.push({ type: 'id', jobIds, detail: `Duplicate job ID "${id}"` });
    }
  }

  for (const [url, jobIds] of byUrl.entries()) {
    if (jobIds.length > 1) {
      issues.push({ type: 'applicationUrl', jobIds, detail: `Duplicate application URL "${url}"` });
    }
  }

  for (const [sig, jobIds] of bySignature.entries()) {
    if (jobIds.length > 1) {
      issues.push({ type: 'roleSignature', jobIds, detail: `Duplicate role signature "${sig}"` });
    }
  }

  return issues;
}

export function formatDisplayDate(isoDate: string | null | undefined): string {
  if (!isoDate) return 'Not specified';
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/.exec(isoDate.trim());
  if (!match) return isoDate;

  const [, year, month, day] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  if (Number.isNaN(date.getTime())) return isoDate;

  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}
