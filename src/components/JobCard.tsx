import { Link } from 'react-router-dom';
import { Briefcase, CheckCheck, MapPin } from 'lucide-react';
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
      className={`of-card-interactive group relative flex h-full flex-col justify-between p-5 sm:p-6 ${
        isExpired ? 'opacity-75' : ''
      }`}
    >
      <div>
        {/* Top Header Row */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <CompanyBadge company={job.company} logoUrl={job.companyLogo} />
            <div className="min-w-0">
              <span className="text-xs font-semibold text-[#567254]">
                {job.company}
              </span>
              <h3 className="mt-0.5 font-display text-base font-bold leading-snug text-[#354B3B] transition-colors group-hover:text-[#27392A]">
                <Link
                  to={job.detailPath || `/jobs/${encodeURIComponent(job.id)}`}
                  className="hover:underline underline-offset-4"
                >
                  {job.role}
                </Link>
              </h3>
            </div>
          </div>

          <JobStatusBadge status={effectiveStatus} isSample={job.isSample} />
        </div>

        {/* Metadata Pills */}
        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          <span className="of-chip">
            <MapPin className="h-3 w-3 text-[#567254]" aria-hidden="true" />
            {job.location}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-[#DDE2CB] bg-[#EEF0DF] px-2.5 py-1 text-[#585E53]">
            <Briefcase className="h-3 w-3 text-[#74796F]" aria-hidden="true" />
            {job.jobType} · {job.workMode}
          </span>
          <span className="inline-flex items-center rounded-full border border-[#D4D9C4] bg-[#E5E8CE] px-2.5 py-1 font-semibold text-[#354B3B]">
            {job.experience}
          </span>
        </div>

        {/* Skills Pills */}
        {job.skills.length > 0 && (
          <div className="mt-3.5 flex flex-wrap gap-1.5">
            {job.skills.slice(0, 4).map((skill) => (
              <span
                key={skill}
                className="rounded-full border border-[#E4E7D4] bg-[#F8F8F0] px-2.5 py-0.5 text-[11px] font-medium text-[#354B3B]"
              >
                {skill}
              </span>
            ))}
            {job.skills.length > 4 && (
              <span className="px-1.5 py-0.5 text-[11px] text-[#585E53]">
                +{job.skills.length - 4} more
              </span>
            )}
          </div>
        )}
      </div>

      {/* Card Footer */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E7D4] pt-4">
        <div className="flex flex-col text-[11px] text-[#585E53]">
          <span className="flex items-center gap-1 font-semibold text-[#354B3B]">
            <CheckCheck className="h-3.5 w-3.5 text-[#567254]" aria-hidden="true" />
            Official Source Verified
          </span>
          <span>Posted on {formatDisplayDate(job.postedDate)}</span>
        </div>

        <Link
          to={job.detailPath || `/jobs/${encodeURIComponent(job.id)}`}
          className="btn-sage-primary inline-flex items-center px-3.5 py-1.5 text-xs"
        >
          View Details
        </Link>
      </div>
    </article>
  );
}
