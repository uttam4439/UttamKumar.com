import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Briefcase,
  Calendar,
  CheckCheck,
  Clock,
  ExternalLink,
  GraduationCap,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { CompanyBadge } from '../components/CompanyBadge';
import { JobList } from '../components/JobList';
import { JobStatusBadge } from '../components/JobStatusBadge';
import { ALL_JOBS } from '../data/jobsRepository';
import {
  findJobById,
  formatDisplayDate,
  getEffectiveJobStatus,
  isJobActive,
  isValidHttpUrl,
} from '../utils/jobValidation';

export function JobDetails() {
  const { id } = useParams<{ id: string }>();
  const job = findJobById(ALL_JOBS, id);

  useEffect(() => {
    if (job) {
      document.title = `${job.role} at ${job.company} — Opportunity Finder`;
    } else {
      document.title = 'Opportunity Not Found — Opportunity Finder';
    }
    window.scrollTo(0, 0);
  }, [job]);

  if (!job) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">Opportunity Not Found</h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          The requested listing ID could not be located or may have been removed.
        </p>
        <Link
          to="/jobs"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to All Opportunities
        </Link>
      </div>
    );
  }

  const effectiveStatus = getEffectiveJobStatus(job);
  const isExpired = effectiveStatus === 'expired';
  const isUnverified = effectiveStatus === 'unverified';
  const hasValidApplyUrl = isValidHttpUrl(job.applicationUrl);
  const hasValidSourceUrl = isValidHttpUrl(job.sourceUrl);

  const relatedJobs = ALL_JOBS.filter(
    (other) => other.id !== job.id && other.category === job.category && isJobActive(other)
  ).slice(0, 2);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        to="/jobs"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--accent-text)]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Opportunities
      </Link>

      <article className="mt-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8">
        {/* Header */}
        <div className="flex flex-col gap-5 border-b border-[var(--border-subtle)] pb-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <CompanyBadge company={job.company} logoUrl={job.companyLogo} size="md" />
            <div>
              <p className="text-sm font-medium text-[var(--text-secondary)]">{job.company}</p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
                {job.role}
              </h1>
              <div className="mt-2.5">
                <JobStatusBadge status={effectiveStatus} isSample={job.isSample} />
              </div>
            </div>
          </div>

          <div className="flex flex-col items-stretch gap-2 sm:items-end">
            {hasValidApplyUrl && !isExpired ? (
              <a
                href={job.applicationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[var(--accent-hover)]"
              >
                Apply on Official Website
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="inline-flex cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-5 py-3 text-sm font-semibold text-[var(--text-muted)]"
              >
                {isExpired ? 'Applications Closed (Expired)' : 'Official Link Unavailable'}
              </button>
            )}

            {hasValidSourceUrl && (
              <a
                href={job.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent-text)] hover:underline"
              >
                Visit company careers page
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>

        {/* Status Warnings */}
        {isExpired && (
          <div className="mt-6 flex items-start gap-3 rounded-xl border border-rose-500/30 bg-rose-500/8 p-4 text-sm text-rose-800 dark:text-rose-200">
            <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>
              This listing is marked as <strong>expired</strong> (either closed or past its
              application deadline). You can still inspect the role details or check the
              company&apos;s main careers page for newer openings.
            </p>
          </div>
        )}

        {isUnverified && (
          <div className="mt-6 flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>
              <strong>Verification Pending:</strong> This listing has not yet completed source
              verification. Always double-check the domain and job requisition ID on the official
              company portal before proceeding.
            </p>
          </div>
        )}

        {/* Metadata Grid */}
        <div className="mt-6 grid grid-cols-1 gap-3 rounded-xl bg-[var(--bg-subtle)] p-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="flex items-start gap-2.5">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Location &amp; Mode
              </p>
              <p className="text-sm font-medium text-[var(--text-primary)]">
                {job.location} ({job.workMode})
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Briefcase className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Job Type &amp; Experience
              </p>
              <p className="text-sm font-medium text-[var(--text-primary)]">
                {job.jobType} • {job.experience}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Eligibility
              </p>
              <p className="text-sm font-medium text-[var(--text-primary)]">{job.eligibility}</p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Posted Date
              </p>
              <p className="text-sm font-medium text-[var(--text-primary)]">
                {formatDisplayDate(job.postedDate)}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Application Deadline
              </p>
              <p className="text-sm font-medium text-[var(--text-primary)]">
                {job.applicationDeadline
                  ? formatDisplayDate(job.applicationDeadline)
                  : 'Rolling / Not specified'}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <CheckCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Last Verified
              </p>
              <p className="text-sm font-medium text-[var(--text-primary)]">
                {formatDisplayDate(job.lastVerified)}
              </p>
            </div>
          </div>
        </div>

        {/* Description */}
        <section className="mt-8">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">Job Description</h2>
          <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
            {job.description}
          </p>
        </section>

        {/* Responsibilities */}
        {job.responsibilities.length > 0 && (
          <section className="mt-7">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              Key Responsibilities
            </h2>
            <ul className="mt-2.5 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--text-secondary)]">
              {job.responsibilities.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        )}

        {/* Requirements */}
        {job.requirements.length > 0 && (
          <section className="mt-7">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              Requirements &amp; Qualifications
            </h2>
            <ul className="mt-2.5 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--text-secondary)]">
              {job.requirements.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        )}

        {/* Skills */}
        {job.skills.length > 0 && (
          <section className="mt-7">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">Required Skills</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {job.skills.map((skill) => (
                <span
                  key={skill}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)]"
                >
                  {skill}
                </span>
              ))}
            </div>
          </section>
        )}

        {/* Official Application Redirect Info */}
        <section className="mt-8 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-5">
          <div className="flex items-start gap-3">
            <ShieldCheck
              className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-text)]"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Direct Official Application
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                Opportunity Finder does not collect resumes, applications, or fees. Clicking below
                opens the official external link in a new browser tab.
              </p>
              {hasValidApplyUrl && (
                <p className="mt-2 truncate text-xs text-[var(--text-muted)]">
                  Destination:{' '}
                  <span className="font-mono text-[var(--text-secondary)]">
                    {job.applicationUrl}
                  </span>
                </p>
              )}

              {hasValidApplyUrl && !isExpired && (
                <div className="mt-4">
                  <a
                    href={job.applicationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)]"
                  >
                    Apply on Official Website
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                </div>
              )}
            </div>
          </div>
        </section>
      </article>

      {relatedJobs.length > 0 && (
        <section className="mt-12">
          <h2 className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
            More in {job.category}
          </h2>
          <div className="mt-4">
            <JobList jobs={relatedJobs} />
          </div>
        </section>
      )}
    </div>
  );
}
