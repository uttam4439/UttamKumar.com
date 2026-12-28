import { Link } from 'react-router-dom';
import { ArrowUpRight, Briefcase, CheckCheck, MapPin } from 'lucide-react';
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
      className={`editorial-hover-card group relative flex h-full flex-col justify-between rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-5 sm:p-6 shadow-xs hover:border-[#789575] ${
        isExpired ? 'opacity-75' : ''
      }`}
    >
      <div>
        {/* Top Header Row */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <CompanyBadge company={job.company} logoUrl={job.companyLogo} />
            <div className="min-w-0">
              <span className="font-mono text-[10px] font-bold tracking-widest text-[#567254] uppercase">
                {job.company}
              </span>
              <h3 className="mt-0.5 font-display text-base font-bold leading-snug text-[#344B38] transition-colors group-hover:text-[#27392A]">
                <Link
                  to={job.detailPath || `/jobs/${encodeURIComponent(job.id)}`}
                  className="hover:underline"
                >
                  {job.role}
                </Link>
              </h3>
            </div>
          </div>

          <JobStatusBadge status={effectiveStatus} isSample={job.isSample} />
        </div>

        {/* Metadata Pills */}
        <div className="mt-4 flex flex-wrap gap-2 font-mono text-xs">
          <span className="inline-flex items-center gap-1 rounded-sm border border-[#C9D0B6] bg-[#EEF1DF] px-2.5 py-1 text-[#292D29]">
            <MapPin className="h-3 w-3 text-[#567254]" aria-hidden="true" />
            {job.location}
          </span>
          <span className="inline-flex items-center gap-1 rounded-sm border border-[#DDE2CB] bg-[#EEF1DF] px-2.5 py-1 text-[#585E53]">
            <Briefcase className="h-3 w-3 text-[#777D72]" aria-hidden="true" />
            {job.jobType} • {job.workMode}
          </span>
          <span className="inline-flex items-center rounded-sm border border-[#C9D0B6] bg-[#E5E8CE] px-2.5 py-1 font-bold text-[#344B38]">
            {job.experience}
          </span>
        </div>

        {/* Skills Pills */}
        {job.skills.length > 0 && (
          <div className="mt-3.5 flex flex-wrap gap-1.5 font-mono">
            {job.skills.slice(0, 4).map((skill) => (
              <span
                key={skill}
                className="rounded-sm border border-[#DDE2CB] bg-[#F7F7EF] px-2 py-0.5 text-[10px] text-[#344B38]"
              >
                {skill}
              </span>
            ))}
            {job.skills.length > 4 && (
              <span className="rounded-sm px-1.5 py-0.5 text-[10px] text-[#585E53]">
                +{job.skills.length - 4} more
              </span>
            )}
          </div>
        )}
      </div>

      {/* Card Footer */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#DDE2CB] pt-4">
        <div className="flex flex-col font-mono text-[10px] text-[#585E53]">
          <span className="flex items-center gap-1 font-semibold text-[#344B38]">
            <CheckCheck className="h-3 w-3 text-[#567254]" aria-hidden="true" />
            Official Source Verified
          </span>
          <span>Posted on {formatDisplayDate(job.postedDate)}</span>
        </div>

        <Link
          to={job.detailPath || `/jobs/${encodeURIComponent(job.id)}`}
          className="btn-sage-primary group/btn inline-flex items-center gap-1 rounded-sm px-3.5 py-1.5 font-mono text-xs font-bold"
        >
          <span>View Details</span>
          <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
