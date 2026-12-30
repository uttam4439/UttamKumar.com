import { Compass, RotateCcw } from 'lucide-react';
import type { Job } from '../types/job';
import { JobCard } from './JobCard';
import { EmptyState } from './ui/FeedbackStates';

interface JobListProps {
  jobs: Job[];
  onResetFilters?: () => void;
  columns?: 2 | 3;
}

export function JobList({ jobs, onResetFilters, columns = 2 }: JobListProps) {
  if (jobs.length === 0) {
    return (
      <EmptyState
        icon={Compass}
        title="No Matching Opportunities Found"
        description="No current listings match your search keywords or filter combinations. Try clearing some filters or search by a broader skill (e.g. Swift, React, Python)."
        actions={
          onResetFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="btn-sage-primary inline-flex min-h-[42px] items-center gap-2 px-5 py-2 text-xs sm:text-sm"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset All Filters</span>
            </button>
          )
        }
      />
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
