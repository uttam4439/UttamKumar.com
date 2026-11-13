import { Link } from 'react-router-dom';
import { ArrowRight, Briefcase, Calendar, CheckCheck, MapPin } from 'lucide-react';
import type { Job } from '../types/job';
import { formatDisplayDate, getEffectiveJobStatus } from '../utils/jobValidation';
import { CompanyBadge } from './CompanyBadge';
import { JobStatusBadge } from './JobStatusBadge';

interface JobCardProps {
  job: Job;
}

export function JobCard({ job }: JobCardProps) {
  const effectiveStatus = getEffectiveJobStatus(job);
  const isExpired = effectiveStatus === 'expired';

  return (
    <article
      className={`group flex h-full flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 transition-all duration-150 hover:border-[var(--accent)]/50 hover:shadow-sm ${
        isExpired ? 'opacity-80' : ''
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <CompanyBadge company={job.company} logoUrl={job.companyLogo} />
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-[var(--text-secondary)]">
                {job.company}
              </p>
              <h3 className="mt-0.5 text-base font-semibold leading-snug text-[var(--text-primary)]">
                <Link
                  to={`/jobs/${encodeURIComponent(job.id)}`}
                  className="hover:text-[var(--accent-text)] transition-colors"
                >
                  {job.role}
                </Link>
              </h3>
            </div>
          </div>

          <JobStatusBadge status={effectiveStatus} isSample={job.isSample} />
        </div>

        <div className="mt-4 flex flex-wrap gap-2 text-xs text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-subtle)] px-2.5 py-1">
            <MapPin className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
            {job.location}
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-subtle)] px-2.5 py-1">
            <Briefcase className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
            {job.jobType} • {job.workMode}
          </span>
          <span className="inline-flex items-center rounded-md bg-[var(--bg-subtle)] px-2.5 py-1">
            Exp: {job.experience}
          </span>
        </div>

        {job.skills.length > 0 && (
          <div className="mt-3.5 flex flex-wrap gap-1.5">
            {job.skills.slice(0, 4).map((skill) => (
              <span
                key={skill}
                className="rounded-md border border-[var(--border-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]"
              >
                {skill}
              </span>
            ))}
            {job.skills.length > 4 && (
              <span className="rounded-md px-1.5 py-0.5 text-[11px] text-[var(--text-muted)]">
                +{job.skills.length - 4} more
              </span>
            )}
          </div>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
        <div className="flex flex-col gap-0.5 text-[11px] text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3 w-3" aria-hidden="true" />
            Posted: {formatDisplayDate(job.postedDate)}
          </span>
          <span className="inline-flex items-center gap-1">
            <CheckCheck className="h-3 w-3" aria-hidden="true" />
            Verified: {formatDisplayDate(job.lastVerified)}
          </span>
        </div>

        <Link
          to={`/jobs/${encodeURIComponent(job.id)}`}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--bg-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--accent)] hover:text-white"
        >
          View Details
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
