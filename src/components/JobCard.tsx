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
      className={`group relative flex h-full flex-col justify-between rounded-sm border border-[#2B2E27] bg-[#181A16] p-6 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-[#85877D]/60 hover:shadow-xl ${
        isExpired ? 'opacity-70' : ''
      }`}
    >
      <div>
        {/* Top Header Row */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <CompanyBadge company={job.company} logoUrl={job.companyLogo} />
            <div className="min-w-0">
              <span className="font-mono text-[10px] font-bold tracking-widest text-[#85877D] uppercase">
                {job.company}
              </span>
              <h3 className="mt-0.5 font-display text-base font-bold leading-snug text-[#F1F0E9] transition-colors group-hover:text-[#C7FF43]">
                <Link to={`/jobs/${encodeURIComponent(job.id)}`}>
                  {job.role}
                </Link>
              </h3>
            </div>
          </div>

          <JobStatusBadge status={effectiveStatus} isSample={job.isSample} />
        </div>

        {/* Metadata Pills */}
        <div className="mt-4 flex flex-wrap gap-2 font-mono text-xs">
          <span className="inline-flex items-center gap-1 rounded-sm border border-[#2B2E27] bg-[#111310] px-2.5 py-1 text-[#B1B3A9]">
            <MapPin className="h-3 w-3 text-[#C7FF43]" aria-hidden="true" />
            {job.location}
          </span>
          <span className="inline-flex items-center gap-1 rounded-sm border border-[#2B2E27] bg-[#111310] px-2.5 py-1 text-[#85877D]">
            <Briefcase className="h-3 w-3 text-[#85877D]" aria-hidden="true" />
            {job.jobType} • {job.workMode}
          </span>
          <span className="inline-flex items-center rounded-sm border border-[#2B2E27] bg-[#111310] px-2.5 py-1 font-bold text-[#F1F0E9]">
            {job.experience}
          </span>
        </div>

        {/* Skills Pills */}
        {job.skills.length > 0 && (
          <div className="mt-3.5 flex flex-wrap gap-1.5 font-mono">
            {job.skills.slice(0, 4).map((skill) => (
              <span
                key={skill}
                className="rounded-sm border border-[#2B2E27] bg-[#20231D] px-2 py-0.5 text-[10px] text-[#B1B3A9]"
              >
                {skill}
              </span>
            ))}
            {job.skills.length > 4 && (
              <span className="rounded-sm px-1.5 py-0.5 text-[10px] text-[#85877D]">
                +{job.skills.length - 4} more
              </span>
            )}
          </div>
        )}
      </div>

      {/* Card Footer */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#2B2E27] pt-4">
        <div className="flex flex-col font-mono text-[10px] text-[#85877D]">
          <span className="flex items-center gap-1 text-[#C7FF43]">
            <CheckCheck className="h-3 w-3" aria-hidden="true" />
            OFFICIAL VERIFIED
          </span>
          <span>POSTED: {formatDisplayDate(job.postedDate)}</span>
        </div>

        <Link
          to={`/jobs/${encodeURIComponent(job.id)}`}
          className="group/btn inline-flex items-center gap-1 rounded-sm bg-[#111310] border border-[#2B2E27] px-3.5 py-1.5 font-mono text-xs font-bold uppercase tracking-wider text-[#F1F0E9] transition-all hover:bg-[#C7FF43] hover:text-[#111310] hover:border-[#C7FF43]"
        >
          <span>VIEW DETAILS</span>
          <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
