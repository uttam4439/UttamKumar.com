import { Compass, RotateCcw } from 'lucide-react';
import type { Job } from '../types/job';
import { JobCard } from './JobCard';

interface JobListProps {
  jobs: Job[];
  onResetFilters?: () => void;
  columns?: 2 | 3;
}

export function JobList({ jobs, onResetFilters, columns = 2 }: JobListProps) {
  if (jobs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-[#A9B99B] bg-[#F7F7EF] px-6 py-16 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-sm border border-[#A9B99B] bg-[#E5E8CE] text-[#344B38]">
          <Compass className="h-6 w-6" aria-hidden="true" />
        </div>

        <h3 className="mt-5 font-display text-lg font-bold text-[#344B38]">
          No Matching Opportunities Found
        </h3>
        <p className="mt-2 max-w-md text-xs leading-relaxed text-[#585E53]">
          No current listings match your search keywords or filter combinations. Try clearing some
          filters or search by a broader skill (e.g. Swift, React, Python).
        </p>

        {onResetFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="btn-sage-primary mt-6 inline-flex items-center gap-2 rounded-sm px-5 py-2.5 font-mono text-xs font-bold cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset All Filters</span>
          </button>
        )}
      </div>
    );
  }

  const gridClass =
    columns === 3
      ? 'grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3'
      : 'grid grid-cols-1 gap-4 md:grid-cols-2';

  return (
    <div className={gridClass}>
      {jobs.map((job) => (
        <JobCard key={job.id} job={job} />
      ))}
    </div>
  );
}
