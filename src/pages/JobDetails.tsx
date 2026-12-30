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
import { usePageSeo } from '../hooks/usePageSeo';

export function JobDetails() {
  const { id } = useParams<{ id: string }>();
  const job = findJobById(ALL_JOBS, id);

  usePageSeo({
    title: job
      ? `${job.role} at ${job.company} | Opportunity Finder`
      : 'Opportunity Not Found | Opportunity Finder',
    description: job
      ? `Sample role reference for ${job.role} at ${job.company} (${job.location} · ${job.workMode}). Check ${job.company}'s official career portal for live openings.`
      : 'The requested opportunity could not be found.',
    canonicalPath: job ? `/jobs/${job.id}` : '/jobs',
    robots: job && !job.isSample ? 'index, follow' : 'noindex, follow',
  });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [job]);

  if (!job) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6 text-[#292D29]">
        <span className="editorial-tag text-[#567254] normal-case tracking-normal font-semibold">
          Listing Status • Not Found
        </span>
        <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#344B38]">
          Opportunity Not Found
        </h1>
        <p className="mt-2 text-xs text-[#585E53] sm:text-sm">
          The requested opportunity ID could not be located in our verified directory.
        </p>
        <Link
          to="/jobs"
          className="btn-sage-primary mt-6 inline-flex items-center gap-2 rounded-sm px-5 py-2.5 font-mono text-xs font-bold"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Back to Opportunities</span>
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
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 text-[#292D29]">
      {/* Back button */}
      <Link
        to="/jobs"
        className="group inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#585E53] transition-colors hover:text-[#344B38]"
      >
        <ArrowLeft className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:-translate-x-1" aria-hidden="true" />
        <span>Back to Opportunities</span>
      </Link>

      <article className="mt-6 rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-7 md:p-9 shadow-sm">
        {/* Header Section */}
        <div className="flex flex-col gap-6 border-b border-[#DDE2CB] pb-8 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3.5 sm:gap-4 min-w-0">
            <CompanyBadge company={job.company} logoUrl={job.companyLogo} size="lg" />
            <div className="min-w-0">
              <span className="editorial-tag text-[#567254] block truncate normal-case tracking-normal font-semibold">
                {job.company}
              </span>
              <h1 className="mt-1 font-display text-xl sm:text-2xl md:text-3xl font-bold tracking-tight text-[#344B38] break-words">
                {job.role}
              </h1>
              <div className="mt-3">
                <JobStatusBadge status={effectiveStatus} isSample={job.isSample} />
              </div>
            </div>
          </div>

          {/* Primary CTA */}
          <div className="flex flex-col items-stretch gap-2.5 sm:items-end shrink-0">
            {hasValidApplyUrl && !isExpired ? (
              <a
                href={job.applicationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-sage-primary inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-medium text-center"
              >
                <span>Apply on Company Website</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-85" aria-hidden="true" />
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="inline-flex cursor-not-allowed items-center justify-center gap-2 rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-5 sm:px-6 py-3 font-mono text-xs font-bold text-[#777D72] text-center"
              >
                {isExpired ? 'Applications Closed (Expired)' : 'Official Link Unavailable'}
              </button>
            )}

            {hasValidSourceUrl && (
              <a
                href={job.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1 font-mono text-[11px] text-[#585E53] hover:text-[#344B38] underline transition-colors"
              >
                <span>Visit company careers page</span>
                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>

        {/* Warning Banners */}
        {isExpired && (
          <div className="mt-6 flex items-start gap-3 rounded-sm border border-[#E2A29C] bg-[#FCEAE8] p-4 text-xs font-mono text-[#99342C]">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#99342C]" aria-hidden="true" />
            <p>
              Notice: This listing is marked as expired. Direct applications are currently closed on the employer portal.
            </p>
          </div>
        )}

        {isUnverified && (
          <div className="mt-6 flex items-start gap-3 rounded-sm border border-[#D6B265] bg-[#FBF5E6] p-4 text-xs font-mono text-[#8A5A14]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#8A5A14]" aria-hidden="true" />
            <p>
              Verification in Progress: Please verify this position on the employer official careers portal before applying.
            </p>
          </div>
        )}

        {/* Meta Grid */}
        <div className="mt-8 grid grid-cols-1 gap-3 rounded-sm border border-[#DDE2CB] bg-[#EEF1DF] p-4 sm:p-5 sm:grid-cols-2 lg:grid-cols-3 font-mono text-xs">
          <div className="flex items-start gap-3">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#567254]" />
            <div>
              <span className="editorial-tag text-[#585E53] block normal-case tracking-normal font-semibold">Location &amp; Work Mode</span>
              <span className="mt-0.5 font-bold text-[#344B38] block">{job.location} ({job.workMode})</span>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Briefcase className="mt-0.5 h-4 w-4 shrink-0 text-[#567254]" />
            <div>
              <span className="editorial-tag text-[#585E53] block normal-case tracking-normal font-semibold">Job Type &amp; Experience</span>
              <span className="mt-0.5 font-bold text-[#344B38] block">{job.jobType} • {job.experience}</span>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-[#567254]" />
            <div>
              <span className="editorial-tag text-[#585E53] block normal-case tracking-normal font-semibold">Eligibility</span>
              <span className="mt-0.5 font-bold text-[#344B38] block">{job.eligibility}</span>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#777D72]" />
            <div>
              <span className="editorial-tag text-[#585E53] block normal-case tracking-normal font-semibold">Date Posted</span>
              <span className="mt-0.5 font-bold text-[#344B38] block">{formatDisplayDate(job.postedDate)}</span>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#777D72]" />
            <div>
              <span className="editorial-tag text-[#585E53] block normal-case tracking-normal font-semibold">Application Deadline</span>
              <span className="mt-0.5 font-bold text-[#344B38] block">
                {job.applicationDeadline ? formatDisplayDate(job.applicationDeadline) : 'Rolling / Ongoing'}
              </span>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <CheckCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#567254]" />
            <div>
              <span className="editorial-tag text-[#585E53] block normal-case tracking-normal font-semibold">Last Checked</span>
              <span className="mt-0.5 font-bold text-[#344B38] block">{formatDisplayDate(job.lastVerified)}</span>
            </div>
          </div>
        </div>

        {/* Job Description */}
        <section className="mt-8">
          <h2 className="editorial-tag text-[#567254] mb-2 normal-case tracking-normal font-semibold">
            Role Overview
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed text-[#292D29]">
            {job.description}
          </p>
        </section>

        {/* Responsibilities */}
        {job.responsibilities.length > 0 && (
          <section className="mt-8">
            <h2 className="editorial-tag text-[#567254] mb-3 normal-case tracking-normal font-semibold">
              Key Responsibilities
            </h2>
            <ul className="space-y-2 text-xs sm:text-sm leading-relaxed text-[#292D29]">
              {job.responsibilities.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <span className="text-[#567254] font-bold shrink-0">—</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Requirements */}
        {job.requirements.length > 0 && (
          <section className="mt-8">
            <h2 className="editorial-tag text-[#567254] mb-3 normal-case tracking-normal font-semibold">
              Requirements &amp; Criteria
            </h2>
            <ul className="space-y-2 text-xs sm:text-sm leading-relaxed text-[#292D29]">
              {job.requirements.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <span className="text-[#567254] font-bold shrink-0">—</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Required Skills */}
        {job.skills.length > 0 && (
          <section className="mt-8">
            <h2 className="editorial-tag text-[#567254] mb-3 normal-case tracking-normal font-semibold">
              Required Skills
            </h2>
            <div className="flex flex-wrap gap-2 font-mono text-xs">
              {job.skills.map((skill) => (
                <span
                  key={skill}
                  className="rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-3 py-1 font-bold text-[#344B38]"
                >
                  {skill}
                </span>
              ))}
            </div>
          </section>
        )}

        {/* Official Application Portal Verification Box */}
        <section className="mt-10 rounded-sm border border-[#A9B99B] bg-[#E5E8CE] p-5 sm:p-6">
          <div className="flex items-start gap-3.5">
            <ShieldCheck className="mt-0.5 h-5 w-5 text-[#344B38] shrink-0" />
            <div className="flex-1 min-w-0">
              <h3 className="editorial-tag text-[#344B38] normal-case tracking-normal font-semibold">
                Direct Official Application Guarantee
              </h3>
              <p className="mt-1 text-xs text-[#292D29] leading-relaxed">
                Opportunity Finder does not collect resumes, forms, or fees. When you click apply,
                you are sent directly to the employer official applicant tracking portal.
              </p>

              {hasValidApplyUrl && (
                <p className="mt-2 truncate font-mono text-[11px] text-[#585E53]">
                  Destination: <span className="text-[#344B38] font-medium">{job.applicationUrl}</span>
                </p>
              )}

              {hasValidApplyUrl && !isExpired && (
                <div className="mt-4">
                  <a
                    href={job.applicationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-sage-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-medium"
                  >
                    <span>Apply on Company Website</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-85" aria-hidden="true" />
                  </a>
                </div>
              )}
            </div>
          </div>
        </section>
      </article>

      {/* Related Opportunities */}
      {relatedJobs.length > 0 && (
        <section className="mt-12 sm:mt-14">
          <div className="flex items-center justify-between border-b border-[#C9D0B6] pb-4">
            <h2 className="text-xs font-semibold text-[#344B38]">
              More Opportunities in {job.category}
            </h2>
            <Link
              to={`/jobs?category=${encodeURIComponent(job.category)}`}
              className="text-xs font-medium text-[#344B38] underline decoration-[#A9B99B] underline-offset-4 hover:decoration-[#344B38]"
            >
              View category
            </Link>
          </div>
          <div className="mt-6">
            <JobList jobs={relatedJobs} />
          </div>
        </section>
      )}
    </div>
  );
}
